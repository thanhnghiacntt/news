import json, io
from django.test import TestCase, Client
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from datetime import timedelta
from docx import Document
from .models import User, Category, Story, Comment, Option
from .views import schedules


class NewsTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.a, cls.b, cls.r, cls.admin = [
            User.objects.create_user(str(i), f"x{i}@example.com", role=role)
            for i, role in enumerate(["editor", "editor", "reader", "admin"])
        ]
        cls.c = Category.objects.create(name="Tin")
        cls.y = Category.objects.create(name="Mới")

    def call(self, u, route, status=200, **b):
        client = Client()
        if u:
            client.force_login(u)
        resp = client.post(
            "/api/" + route, data=json.dumps(b), content_type="application/json"
        )
        self.assertEqual(resp.status_code, status, resp.content[:300])
        return resp.json()

    def create(self):
        z = self.call(
            self.a,
            "save",
            title="Tin cũ",
            body="<p>Test</p><script>alert(1)</script>",
            cats=[self.c.id, self.y.id],
            submit=True,
        )
        return z["id"]

    def pub(self):
        i = self.create()
        self.call(self.b, "move", id=i, version=1, state="approved")
        self.call(self.b, "move", id=i, version=2, state="published")
        return i

    def test_security(self):
        i = self.create()
        self.call(None, "detail", 403, id=i)
        self.call(self.r, "desk", 403)
        self.call(self.r, "save", 403)
        self.call(self.a, "move", 403, id=i, version=1, state="approved")
        self.call(None, "read", 404, id=i)
        self.assertEqual(self.call(None, "home")["posts"], [])
        self.call(self.r, "comment", 404, story=i, text="Hi")
        self.call(self.a, "option", 403, key="site", value={})
        self.call(self.a, "user", 403)
        self.assertNotIn("script", Story.objects.get(pk=i).work["body"])

    def test_version(self):
        i = self.pub()
        self.call(
            self.a,
            "save",
            id=i,
            version=3,
            title="Tin mới",
            cats=[self.c.id],
            submit=True,
        )
        self.assertEqual(self.call(None, "read", id=i)["post"]["title"], "Tin cũ")
        self.call(self.b, "move", 403, id=i, state="approved", version=2)
        self.call(self.b, "move", id=i, state="approved", version=4)
        self.call(
            self.b,
            "move",
            id=i,
            state="scheduled",
            version=5,
            due=(timezone.now() + timedelta(days=1)).isoformat(),
        )
        Story.objects.filter(pk=i).update(due=timezone.now() - timedelta(hours=1))
        schedules()
        self.assertEqual(self.call(None, "read", id=i)["post"]["title"], "Tin mới")
        self.call(self.admin, "move", id=i, state="withdrawn", version=7)
        self.call(None, "read", 404, id=i)

    def test_comments(self):
        i = self.pub()
        self.call(None, "comment", 403, story=i, text="Guest")
        self.call(self.r, "comment", story=i, text="Demo")
        j = Comment.objects.get().id
        self.assertFalse(self.call(None, "read", id=i)["comments"])
        self.call(self.r, "moderate", 403, id=j, state="approved")
        self.call(self.a, "moderate", id=j, state="approved")
        self.assertEqual(len(self.call(None, "read", id=i)["comments"]), 1)
        self.call(self.r, "comment", id=j, story=i, text="Edit")
        self.assertFalse(self.call(None, "read", id=i)["comments"])

    def test_scope(self):
        i = self.create()
        self.b.scope.add(self.c)
        self.call(self.b, "move", 403, id=i, version=1, state="approved")
        self.call(self.admin, "category", 403, id=self.c.id, delete=True)
        self.call(self.admin, "option", key="rights", value={"review": False})
        self.b.scope.clear()
        self.call(self.b, "move", 403, id=i, version=1, state="approved")

    def test_session(self):
        c = Client(enforce_csrf_checks=True)
        self.assertEqual(c.post("/api/home").status_code, 403)
        c.get("/")
        token = c.cookies["csrftoken"].value
        result = c.post(
            "/api/register",
            data=json.dumps(
                {
                    "name": "Test",
                    "email": "t@example.com",
                    "password": "My-Reader-Test-278",
                    "role": "admin",
                }
            ),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(result.status_code, 200)
        self.assertEqual(User.objects.get(email="t@example.com").role, "reader")

    def test_doc(self):
        c = Client()
        c.force_login(self.a)
        d = Document()
        d.add_heading("Bản tin", 1)
        d.add_paragraph("Nội dung")
        f = io.BytesIO()
        d.save(f)
        z = c.post("/api/docx", {"file": SimpleUploadedFile("test.docx", f.getvalue())})
        self.assertIn("Nội dung", z.json()["body"])
        self.assertEqual(
            c.post(
                "/api/upload", {"file": SimpleUploadedFile("bad.jpg", b"abc")}
            ).status_code,
            400,
        )
