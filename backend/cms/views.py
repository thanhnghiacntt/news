import io, json, re, uuid, zipfile, secrets
from datetime import timedelta
import nh3
from PIL import Image, ImageOps
from django.conf import settings
from django.contrib.auth import login, logout, authenticate, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator as tokens
from django.core import signing
from django.core.cache import cache
from django.core.exceptions import ValidationError, PermissionDenied, ObjectDoesNotExist
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.db import transaction, IntegrityError
from django.db.models import F, Count, Sum
from django.http import JsonResponse, FileResponse
from django.utils import timezone as tz
from django.utils.dateparse import parse_datetime
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_POST
from .models import User, Story, Category, Comment, Media, Event, Option, Notice, Visit


def check(ok, msg="Không có quyền thực hiện"):
    if not ok:
        raise PermissionDenied(msg)


def fail(t, status=400):
    return JsonResponse({"error": str(t)}, status=status)


def csrf_error(request, reason=""):
    return fail("Phiên đã đổi, hãy tải lại trang.", 403)


@ensure_csrf_cookie
@never_cache
def index(request):
    return FileResponse(
        open(settings.DIST / "index.html", "rb"),
        content_type="text/html; charset=utf-8",
    )


def opt(key, default=None):
    x = Option.objects.filter(pk=key).first()
    return x.value if x else (default if default is not None else {})


def log(u, action, p=None, before=None, after=None):
    Event.objects.create(
        actor=u, action=action, story=p, before=before or {}, after=after or {}
    )


def profile(u):
    return dict(
        id=u.id,
        name=u.first_name,
        email=u.email,
        role=u.role,
        active=u.is_active,
        scope=list(u.scope.values_list("id", flat=True)),
        avatar=u.avatar,
        last=u.last_login,
        created=u.date_joined,
    )


def admin(u):
    return u.is_authenticated and u.role == "admin"


def staff(u):
    return u.is_authenticated and u.role in ["admin", "editor"]


def scope(u):
    return set(u.scope.values_list("id", flat=True))


def allowed(u, p):
    s = scope(u)
    return admin(u) or not s or s.issuperset(p.work["cats"])


def permit(u, key):
    check(staff(u) and (admin(u) or opt("rights").get(key, True)))


def catdata(x):
    return dict(
        id=x.pk,
        name=x.name,
        parent=x.parent_id,
        enabled=x.enabled,
        order=x.order,
        meta=x.meta,
    )


def postdata(p, work=False, full=True):
    content = dict(p.work if work else p.live)
    if not full:
        content.pop("body", None)
    content.update(
        id=p.pk,
        author=p.author.first_name,
        uid=p.author_id,
        published=p.published,
        views=p.views,
        count=getattr(p, "n", 0),
    )
    if work:
        content.update(
            state=p.state,
            updated=p.modified,
            created=p.created,
            due=p.due,
            version=p.version,
            online=bool(p.live),
        )
    return content


def commentdata(c, u, manage=False):
    mine = u.pk == c.author_id
    v = dict(
        id=c.pk,
        uid=c.author_id,
        name=c.author.first_name,
        avatar=c.author.avatar,
        story=c.story_id,
        text=c.text,
        parent=c.parent_id,
        state=c.state,
        likes=c.likes.count(),
        created=c.created,
        reason=c.reason if mine or manage else "",
    )
    if manage:
        v.update(
            reports=c.reports.count(), by=c.moderator.first_name if c.moderator else ""
        )
    return v


def media_data(x):
    return dict(
        id=x.id,
        url=x.url,
        name=x.name,
        meta=x.meta,
        created=x.created,
        owner=x.owner.first_name,
    )


def event(e):
    return dict(
        id=e.pk,
        actor=e.actor.first_name if e.actor else "Hệ thống",
        time=e.created,
        action=e.action,
        story=e.story_id,
        before=e.before,
        after=e.after,
    )


def posts():
    from django.db.models import Q

    return Story.objects.select_related("author").annotate(
        n=Count("comment", filter=Q(comment__state="approved"))
    )


def public(u):
    cfg = opt("site")
    return dict(
        me=profile(u) if u.is_authenticated else None,
        site={
            k: cfg.get(k)
            for k in (
                "name",
                "banner",
                "about",
                "contact",
                "layout",
                "registration",
                "logo",
                "social",
                "color",
                "seo",
            )
        },
        cats=[catdata(c) for c in Category.objects.all() if c.enabled or admin(u)],
        menus=opt("menus"),
        posts=[
            postdata(p, False, False)
            for p in posts().exclude(live=None).order_by("-published")
        ],
        saved=(
            list(u.bookmarks.values_list("id", flat=True)) if u.is_authenticated else []
        ),
    )


def desk(u):
    check(staff(u))
    s = scope(u)
    a = [
        postdata(p, True, False)
        for p in posts()
        if admin(u) or p.author_id == u.pk or not s or s.issuperset(p.work["cats"])
    ]
    ids = [p["id"] for p in a]
    out = dict(
        items=a,
        rights=opt("rights"),
        selfReview=opt("site").get("selfReview", False),
        media=[
            media_data(m)
            for m in Media.objects.select_related("owner").order_by("-created")
        ],
        comments=[
            commentdata(c, u, True)
            for c in Comment.objects.select_related("author", "moderator")
            .filter(story_id__in=ids)
            .prefetch_related("likes", "reports")
        ],
        visits=list(
            Visit.objects.filter(story_id__in=ids)
            .values("date")
            .annotate(total=Sum("total"))
            .order_by("date")
        ),
        log=list(
            Event.objects.filter(story_id__in=ids).values(
                "created", "action", "actor__first_name", "id", "story_id"
            )[:80]
        ),
    )
    if admin(u):
        out.update(
            users=[profile(x) for x in User.objects.order_by("id")],
            config=opt("site"),
            draftMenus=opt("draftMenus", opt("menus")),
            log=list(
                Event.objects.values(
                    "created", "action", "actor__first_name", "id", "story_id"
                )[:500]
            ),
        )
    return out


def cleanhtml(html):
    def attr(tag, key, v):
        if key == "src" and not re.fullmatch(
            r"/(?:uploads/[a-f0-9]+\.webp|\d+\.jpg)", v
        ):
            return None
        return v

    return nh3.clean(
        str(html),
        tags=set(
            "p span br strong b em i u s del h1 h2 h3 h4 h5 h6 blockquote hr ul ol li a img table tr tbody thead td th pre code mark sub sup figure figcaption".split()
        ),
        attributes={
            "a": {"href", "title"},
            "img": {"src", "alt", "title", "width", "height"},
            "td": {"colspan", "rowspan"},
            "th": {"colspan", "rowspan"},
            "*": {"style"},
        },
        filter_style_properties={
            "color",
            "background-color",
            "font-family",
            "font-size",
            "text-align",
            "line-height",
            "width",
        },
        attribute_filter=attr,
        url_schemes={"https", "http", "mailto"},
    )


def imgurl(x):
    check(
        not x or re.fullmatch(r"/(?:uploads/[a-f0-9]+\.webp|\d+\.jpg)", x),
        "Đường dẫn ảnh không hợp lệ",
    )
    return x


def revision(u, b):
    permit(u, "write")
    p = (
        Story.objects.select_for_update().get(pk=b["id"])
        if b.get("id")
        else Story(author=u)
    )
    check(admin(u) or p.author_id == u.pk)
    if p.pk:
        check(
            p.version == b.get("version"),
            "Bài đã được cập nhật, hãy tải lại trước khi sửa",
        )
    old = p.work
    cats = list(dict.fromkeys(int(i) for i in b["cats"]))
    check(
        cats
        and Category.objects.filter(pk__in=cats, enabled=True).count() == len(cats),
        "Chọn danh mục đang hoạt động",
    )
    check(
        admin(u) or not scope(u) or scope(u).issuperset(cats),
        "Ngoài phạm vi chuyên mục",
    )
    w = {
        k: str(b.get(k) or "").strip()[:2000]
        for k in [
            "title",
            "sub",
            "intro",
            "tags",
            "caption",
            "slug",
            "metaTitle",
            "description",
            "keywords",
            "canonical",
            "video",
        ]
    }
    check(w["title"], "Thiếu tiêu đề")
    check(not w["video"] or w["video"].startswith("https://"), "Video cần dùng HTTPS")
    w.update(
        body=cleanhtml(b.get("body", "")),
        cats=cats,
        image=imgurl(b.get("image", "")),
        hot=bool(b.get("hot")),
        star=bool(b.get("star")),
        comments=bool(b.get("comments", True)),
    )
    p.work = w
    p.state = "pending" if b.get("submit") else "draft"
    p.due = None
    p.version += 1
    p.save()
    p.categories.set(set(cats) | set((p.live or {}).get("cats", [])))
    log(u, "Gửi kiểm duyệt" if b.get("submit") else "Lưu nháp", p, old, w)
    return {"id": p.pk, "version": p.version}


def publish(p):
    p.live = p.work
    p.published = tz.now()
    p.due = None
    p.state = "published"
    p.categories.set(p.work["cats"])


@transaction.atomic
def schedules():
    for p in Story.objects.select_for_update().filter(
        state="scheduled", due__lte=tz.now()
    ):
        publish(p)
        p.version += 1
        p.save()
        log(None, "Xuất bản theo lịch", p)


def transition(u, b):
    p = Story.objects.select_for_update().get(pk=b["id"])
    check(staff(u) and (allowed(u, p) or p.author_id == u.id))
    check(p.version == b.get("version"), "Trạng thái đã đổi, hãy tải lại")
    old = p.state
    new = b["state"]
    note = str(b.get("note", "")).strip()
    if new in ["approved", "revision", "rejected"]:
        permit(u, "review")
        check(allowed(u, p) and old == "pending")
        check(
            admin(u) or u.id != p.author_id or opt("site").get("selfReview"),
            "Không được tự duyệt",
        )
        check(new == "approved" or note, "Hãy nhập lý do")
    elif new in ["published", "scheduled"]:
        permit(u, "publish")
        check(allowed(u, p) and old in ["approved", "scheduled"])
        if new == "scheduled":
            date = parse_datetime(b["due"])
            check(
                date and tz.is_aware(date) and date > tz.now(),
                "Chọn thời điểm trong tương lai",
            )
            p.due = date
        else:
            publish(p)
    elif new == "pending":
        permit(u, "write")
        check(
            (admin(u) or p.author_id == u.pk)
            and old in ["draft", "revision", "rejected", "withdrawn"]
        )
    elif new == "trash":
        check(old != "trash", "Bài viết đã ở thùng rác")
        check(
            admin(u)
            or (
                p.author_id == u.pk
                and not p.live
                and old in ["draft", "revision", "rejected"]
            )
        )
        p.live = None
        p.due = None
    elif new == "draft":
        check(old == "trash" and (admin(u) or p.author_id == u.pk))
    elif new == "withdrawn":
        check(admin(u) and p.live)
        p.live = None
        p.due = None
    else:
        raise ValueError()
    p.state = new
    p.version += 1
    p.save()
    log(u, old + " → " + new + " " + note, p, {"state": old}, {"state": new})
    Notice.objects.create(
        user=p.author, text=p.work["title"] + " · " + new + " " + note
    )
    return {}


def purge(u, b):
    p = Story.objects.select_for_update().get(pk=b["id"])
    check(staff(u) and (admin(u) or p.author_id == u.pk))
    check(p.state == "trash", "Chỉ xóa vĩnh viễn bài trong thùng rác")
    check(p.version == b.get("version"), "Trạng thái đã đổi, hãy tải lại")
    title = p.work.get("title", "")
    p.delete()
    log(u, "Xóa vĩnh viễn: " + title)
    return {}


def store_image(u, file, name, limit):
    try:
        with Image.open(file, formats=["JPEG", "PNG", "WEBP"]) as im:
            if im.width * im.height > 24000000:
                raise ValueError()
            im = ImageOps.exif_transpose(im)
            im.thumbnail((2200, 2200))
            target = uuid.uuid4().hex + ".webp"
            im.save(settings.MEDIA_ROOT / target, "WEBP", quality=86)
            return Media.objects.create(
                owner=u,
                url="/uploads/" + target,
                name=name[:250],
                meta={
                    "width": im.width,
                    "height": im.height,
                    "size": (settings.MEDIA_ROOT / target).stat().st_size,
                },
            )
    except Exception:
        raise ValidationError("Không đọc được ảnh JPG, PNG hoặc WEBP")


def upload(u, file, word):
    permit(u, "media")
    limit = min(20, int(opt("site").get("max") or 10)) * 1048576
    check(file.size <= limit, "Tệp quá lớn")
    if not word:
        x = store_image(u, file, file.name, limit)
        log(u, "Thêm ảnh " + x.name)
        return media_data(x)
    from docx import Document
    from docx.oxml.ns import qn
    from django.utils.html import escape

    try:
        with zipfile.ZipFile(file) as z:
            if sum(x.file_size for x in z.infolist()) > 40000000:
                raise ValueError()
        file.seek(0)
        doc = Document(file)
        out = []
        images = {}
        for block in doc.iter_inner_content():
            if hasattr(block, "rows"):
                out.append(
                    "<table>"
                    + "".join(
                        "<tr>"
                        + "".join(
                            "<td><p>" + escape(c.text) + "</p></td>" for c in row.cells
                        )
                        + "</tr>"
                        for row in block.rows
                    )
                    + "</table>"
                )
                continue
            heading = re.match(r"Heading ([1-6])", block.style.name or "")
            tag = "h" + heading[1] if heading else "p"
            out.append("<" + tag + ">")
            for run in block.runs:
                text = str(escape(run.text)).replace("\n", "<br>")
                for key, t in [
                    (run.bold, "strong"),
                    (run.italic, "em"),
                    (run.underline, "u"),
                ]:
                    if key:
                        text = f"<{t}>{text}</{t}>"
                out.append(text)
                for blip in run._r.xpath(".//a:blip"):
                    rid = blip.get(qn("r:embed"))
                    if not rid or rid not in doc.part.related_parts:
                        continue
                    if rid not in images:
                        if len(images) >= 40:
                            raise ValueError()
                        part = doc.part.related_parts[rid]
                        images[rid] = store_image(
                            u, io.BytesIO(part.blob), str(part.partname), limit
                        ).url
                    out.append('<img src="' + images[rid] + '">')
            out.append("</" + tag + ">")
        return {"body": cleanhtml("".join(out))}
    except Exception:
        raise ValidationError("Tệp DOCX bị lỗi, quá lớn hoặc có định dạng chưa hỗ trợ")


def account(request, a, b):
    u = request.user
    email = b.get("email", "").strip().lower()
    pw = b.get("password", "")
    if a in ("login", "register", "forgot"):
        k = "auth:" + request.META.get("REMOTE_ADDR", "")
        cache.add(k, 0, 300)
        check(cache.incr(k) <= 30, "Thử lại sau 5 phút")
    if a == "login":
        x = authenticate(request, username=email, password=pw)
        check(
            x and x.verified,
            "Email hoặc mật khẩu không đúng, tài khoản chưa xác minh hoặc đã khóa",
        )
        login(request, x)
        return profile(x)
    if a == "logout":
        logout(request)
        return {}
    if a == "register":
        check(opt("site").get("registration", True), "Đã đóng đăng ký")
        validate_email(email)
        validate_password(pw)
        check(len(email) <= 150 and b["name"].strip(), "Kiểm tra tên và email")
        x = User.objects.create_user(
            username=email,
            email=email,
            password=pw,
            first_name=b["name"].strip()[:150],
            last_name=b.get("full", "")[:150],
            verified=not settings.VERIFY,
        )
        if settings.VERIFY:
            link = settings.SITE_URL + "/#verify/" + signing.dumps(x.id, salt="verify")
            send_mail("Xác minh email", link, settings.DEFAULT_FROM_EMAIL, [email])
        else:
            login(request, x)
        return {"verify": settings.VERIFY}
    if a == "verify":
        x = User.objects.get(pk=signing.loads(b["token"], salt="verify", max_age=86400))
        x.verified = True
        x.save(update_fields=["verified"])
        return {}
    if a == "forgot":
        x = User.objects.filter(email=email, is_active=True).first()
        if x:
            send_mail(
                "Đặt lại mật khẩu",
                settings.SITE_URL + f"/#reset/{x.pk}/" + tokens.make_token(x),
                settings.DEFAULT_FROM_EMAIL,
                [email],
            )
        return {}
    if a == "reset":
        x = User.objects.get(pk=b["id"])
        check(tokens.check_token(x, b["token"]), "Liên kết hết hạn")
        validate_password(pw, x)
        x.set_password(pw)
        x.save()
        return {}
    check(u.is_authenticated)
    if a == "password":
        check(u.check_password(b["current"]), "Sai mật khẩu hiện tại")
        validate_password(pw, u)
        u.set_password(pw)
        u.save()
        update_session_auth_hash(request, u)
    elif a == "profile":
        check(b["name"].strip())
        u.first_name = b["name"][:150]
        u.save(update_fields=["first_name"])
    elif a == "mine":
        return {
            "comments": [commentdata(c, u) for c in u.comment_set.all()],
            "notices": list(u.notice_set.order_by("-created").values()[:100]),
        }
    return {}


def talk(u, a, b):
    check(u.is_authenticated)
    if a == "comment":
        p = Story.objects.exclude(live=None).get(pk=b["story"])
        check(p.live.get("comments", True), "Đã đóng bình luận")
        parent = (
            Comment.objects.get(pk=b["parent"], story=p, state="approved")
            if b.get("parent")
            else None
        )
        c = (
            Comment.objects.get(pk=b["id"], story=p, author=u)
            if b.get("id")
            else Comment(story=p, author=u, parent=parent)
        )
        c.text = b["text"].strip()
        check(0 < len(c.text) <= 3000, "Nhập tối đa 3000 ký tự")
        cfg = opt("site")
        c.state = (
            "approved"
            if not c.pk
            and cfg.get("instant")
            and not any(
                w.strip().lower() in c.text.lower()
                for w in cfg.get("banned", "").split(",")
                if w.strip()
            )
            else "pending"
        )
        c.reason = ""
        c.moderator = None
        c.save()
        if c.state == "approved" and parent:
            Notice.objects.create(user=parent.author, text="Có trả lời · " + c.text)
        return {"state": c.state}
    c = Comment.objects.select_for_update().get(pk=b["id"])
    if a == "report" or a == "like":
        check(c.state == "approved" and c.story.live)
        if a == "report":
            c.reports.add(u)
        elif c.likes.filter(pk=u.id).exists():
            c.likes.remove(u)
        else:
            c.likes.add(u)
    elif a == "removeComment" and c.author_id == u.pk:
        c.delete()
    else:
        permit(u, "moderate")
        check(allowed(u, c.story))
        if a == "removeComment":
            c.delete()
            return {}
        check(b["state"] in ["approved", "hidden", "spam", "rejected"])
        old = c.state
        c.state = b["state"]
        c.moderator = u
        c.reason = b.get("note", "")
        check(c.state != "rejected" or c.reason.strip(), "Cần lý do")
        c.save()
        c.reports.clear()
        log(u, "Bình luận " + str(c.pk) + " · " + old + " → " + c.state, c.story)
        Notice.objects.create(
            user=c.author, text=c.text[:100] + " · " + c.state + " " + c.reason
        )
        if c.parent and c.state == "approved":
            Notice.objects.create(user=c.parent.author, text="Có trả lời · " + c.text)
    return {}


def configure(u, a, b):
    check(admin(u))
    i = b.get("id")
    if a == "user":
        x = User.objects.get(pk=i) if i else User()
        old = profile(x) if i else {}
        email = b["email"].strip().lower()
        validate_email(email)
        check(
            b["role"] in ["admin", "editor", "reader"]
            and len(email) <= 150
            and b["name"].strip()
        )
        check(
            x != u or (b["role"] == "admin" and b["active"]),
            "Không thể khóa hoặc hạ quyền chính mình",
        )
        x.first_name = b["name"][:150]
        x.username = x.email = email
        x.is_active = bool(b["active"])
        x.role = b["role"]
        if not i or b.get("password"):
            check(b.get("password"), "Cần đặt mật khẩu cho tài khoản mới")
            validate_password(b["password"], x)
            x.set_password(b["password"])
        x.save()
        x.scope.set(b.get("scope", []))
        log(u, "Tài khoản " + email, None, old, profile(x))
    elif a == "category":
        x = Category.objects.get(pk=i) if i else Category()
        old = catdata(x) if i else {}
        if b.get("delete"):
            check(
                not x.story_set.exists()
                and not x.category_set.exists()
                and not x.user_set.exists()
                and all(
                    m.get("url") != "#cat/" + str(i)
                    for k in ["menus", "draftMenus"]
                    for arr in opt(k).values()
                    for m in arr
                ),
                "Danh mục đang sử dụng",
            )
            x.delete()
            log(u, "Xóa danh mục", None, old)
            return {}
        parent = Category.objects.get(pk=b["parent"]) if b.get("parent") else None
        t = parent
        while t:
            check(t != x, "Không thể tạo vòng lặp")
            t = t.parent
        check(b["name"].strip(), "Cần tên danh mục")
        x.name = b["name"][:100]
        x.parent = parent
        x.meta = b.get("meta", {})
        x.enabled = b.get("enabled", True)
        x.order = int(b.get("order") or 0)
        x.save()
        log(u, "Danh mục " + x.name, None, old, catdata(x))
    elif a == "option":
        k = b["key"]
        v = b["value"]
        check(k in ["site", "menus", "draftMenus", "rights"] and isinstance(v, dict))
        if k in ["menus", "draftMenus"]:
            for arr in v.values():
                for m in arr:
                    check(
                        re.fullmatch(r"(?:#|https?://)[^\s]*", m["url"]),
                        "Liên kết cần bắt đầu với # hoặc https://",
                    )
                    seen = {m["id"]}
                    t = m.get("parent")
                    while t:
                        check(t not in seen, "Menu bị lặp")
                        seen.add(t)
                        t = next(x for x in arr if x["id"] == t).get("parent")
        if k == "site":
            check(1 <= int(v.get("max") or 10) <= 20, "Dung lượng từ 1 đến 20 MB")
        old = opt(k)
        Option.objects.update_or_create(key=k, defaults={"value": v})
        if k == "menus":
            Option.objects.update_or_create(key="draftMenus", defaults={"value": v})
        log(u, "Cấu hình " + k, None, old, v)
    return {}


def dispatch(request, a, b):
    u = request.user
    i = b.get("id")
    if a == "home":
        return public(u)
    if a == "desk":
        return desk(u)
    if a == "read":
        p = posts().exclude(live=None).get(pk=i)
        if b.get("visit"):
            Story.objects.filter(pk=i).update(views=F("views") + 1)
            v, _ = Visit.objects.get_or_create(story=p, date=tz.localdate())
            Visit.objects.filter(pk=v.pk).update(total=F("total") + 1)
        return {
            "post": postdata(p),
            "comments": [
                commentdata(c, u)
                for c in p.comment_set.select_related("author").prefetch_related(
                    "likes"
                )
                if c.state == "approved" or c.author_id == u.pk
            ],
        }
    if a in [
        "register",
        "login",
        "logout",
        "password",
        "reset",
        "forgot",
        "profile",
        "mine",
        "verify",
    ]:
        return account(request, a, b)
    check(u.is_authenticated, "Vui lòng đăng nhập")
    if a == "bookmark":
        p = Story.objects.exclude(live=None).get(pk=i)
        if p.saved.filter(pk=u.pk).exists():
            p.saved.remove(u)
        else:
            p.saved.add(u)
        return {}
    if a in ["comment", "removeComment", "moderate", "report", "like"]:
        return talk(u, a, b)
    check(staff(u))
    if a == "save":
        return revision(u, b)
    if a == "move":
        return transition(u, b)
    if a == "purge":
        return purge(u, b)
    if a == "detail":
        p = Story.objects.get(pk=i)
        check(allowed(u, p) or u.pk == p.author_id)
        return {
            "post": postdata(p, True),
            "history": [event(e) for e in p.event_set.select_related("actor")[:50]],
        }
    if a in ["upload", "docx"]:
        return upload(u, request.FILES["file"], a == "docx")
    if a == "media":
        permit(u, "media")
        x = Media.objects.get(pk=i)
        check(admin(u) or x.owner_id == u.pk)
        if b.get("delete"):
            check(
                not any(
                    x.url in json.dumps(o) for o in Story.objects.values("work", "live")
                )
                and not any(
                    x.url in json.dumps(o)
                    for o in Event.objects.filter(story__isnull=False).values(
                        "before", "after"
                    )
                ),
                "Ảnh đang sử dụng",
            )
            if x.url.startswith("/uploads/"):
                path = settings.MEDIA_ROOT / x.url.split("/")[-1]
                transaction.on_commit(lambda: path.unlink(missing_ok=True))
            x.delete()
        else:
            x.name = b["name"]
            x.meta = b["meta"]
            x.save()
        log(u, "Thư viện " + x.name)
        return {}
    if a == "event":
        e = Event.objects.get(pk=i)
        check(admin(u) or (e.story and allowed(u, e.story)))
        return event(e)
    if a in ["user", "category", "option"]:
        return configure(u, a, b)
    raise ValueError()


@never_cache
@require_POST
def api(request, action):
    try:
        b = (
            {}
            if request.content_type == "multipart/form-data"
            else json.loads(request.body or "{}")
        )
        if not isinstance(b, dict):
            return fail("Dữ liệu không hợp lệ")
        if (
            action in ["home", "desk", "read"]
            and Story.objects.filter(state="scheduled", due__lte=tz.now()).exists()
        ):
            schedules()
        if action in ("home", "desk", "detail", "mine", "event") or (
            action == "read" and not b.get("visit")
        ):
            return JsonResponse(dispatch(request, action, b))
        with transaction.atomic():
            return JsonResponse(dispatch(request, action, b))
    except PermissionDenied as e:
        return fail(e, 403)
    except ValidationError as e:
        return fail(" ".join(e.messages))
    except ObjectDoesNotExist:
        return fail("Không tìm thấy dữ liệu", 404)
    except IntegrityError:
        return fail("Dữ liệu trùng hoặc còn liên kết", 409)
    except (
        TypeError,
        ValueError,
        KeyError,
        StopIteration,
        signing.BadSignature,
        AttributeError,
        OverflowError,
    ):
        return fail("Dữ liệu hoặc liên kết không hợp lệ")
