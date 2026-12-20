import os, secrets, json
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.conf import settings
from django.db import transaction
from django.utils import timezone as tz
from django.contrib.auth.password_validation import validate_password
from cms.models import *


class Command(BaseCommand):
    @transaction.atomic
    def handle(self, **kw):
        if User.objects.exists():
            return
        email = os.getenv("ADMIN_EMAIL", "admin@example.com").strip().lower()
        pw = os.getenv("ADMIN_PASSWORD") or secrets.token_urlsafe(17)
        validate_password(pw)
        admin = User.objects.create_user(
            email, email, pw, role="admin", first_name="An Nhiên"
        )
        if not os.getenv("ADMIN_PASSWORD"):
            print("ADMIN:", email, " | Mat khau chi hien lan dau:", pw, flush=True)
        Option.objects.create(
            key="site", value={"name": "Nhịp Việt", "registration": True, "max": 10}
        )
        if os.getenv("SEED_DEMO", "1") != "1":
            return
        d = json.loads((settings.BASE_DIR / "sample.json").read_text(encoding="utf8"))
        cats = {}
        for i, c in enumerate(d["cat"]):
            cats[i] = Category.objects.create(
                name=c["n"], parent=cats.get(c["p"]), order=i
            )
        menus = [
            dict(id=x.pk, name=x.name, url="#cat/" + str(x.pk), parent=None)
            for x in cats.values()
            if not x.parent_id
        ]
        Option.objects.create(
            key="menus", value=dict(header=menus, mobile=menus, footer=[], extra=[])
        )
        users = [admin]
        for i, x in enumerate(d["users"][1:], 1):
            users.append(
                User.objects.create_user(
                    x["email"],
                    x["email"],
                    None,
                    first_name=x["n"],
                    role="editor" if i <= 3 else "reader",
                )
            )
        states = [
            "draft",
            "pending",
            "revision",
            "approved",
            "scheduled",
            "published",
            "rejected",
            "withdrawn",
            "trash",
        ]
        dt = tz.now()
        posts = []
        for i, x in enumerate(d["posts"]):
            img = "/" + x["img"]
            Media.objects.create(name=x["t"], owner=admin, url=img)
            w = dict(
                title=x["t"],
                intro=x["a"],
                cats=[cats[j].pk for j in x["c"]],
                image=img,
                body=x["body"],
                comments=True,
                star=x["star"],
                hot=x["hot"],
            )
            t = dt - timedelta(
                minutes=round((d["posts"][1]["time"] - x["time"]) / 60000) + 18
            )
            p = Story.objects.create(
                author=users[x["u"]],
                work=w,
                live=w if x["s"] == 5 else None,
                state=states[x["s"]],
                views=x["v"] if x["s"] == 5 else 0,
                published=t if x["s"] == 5 else None,
            )
            Story.objects.filter(pk=p.pk).update(created=t, modified=t)
            p.categories.set(w["cats"])
            posts.append(p)
            if p.live:
                n = min(30, (tz.localdate() - tz.localtime(t).date()).days + 1)
                Visit.objects.bulk_create(
                    [
                        Visit(
                            story=p,
                            date=tz.localdate() - timedelta(days=j),
                            total=p.views // n + (j < p.views % n),
                        )
                        for j in range(n)
                    ]
                )
        for i, c in enumerate(d["comments"]):
            p = posts[c["p"]]
            x = Comment.objects.create(
                story=p,
                author=users[c["u"]],
                text=c["t"],
                state="approved" if c["s"] else "pending",
            )
            Comment.objects.filter(pk=x.pk).update(
                created=max(p.published, dt - timedelta(hours=i))
            )
