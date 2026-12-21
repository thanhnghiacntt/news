from pathlib import Path
import os, secrets
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ROOT = BASE_DIR.parent
load_dotenv(ROOT / ".env")
env = os.getenv
DATA = Path(env("DATA_DIR", "data")).expanduser()
if not DATA.is_absolute():
    DATA = ROOT / DATA
DATA.mkdir(exist_ok=True, parents=True)
SECRET_KEY = env("SECRET_KEY")
if not SECRET_KEY:
    path = DATA / "secret"
    if not path.exists():
        with path.open("x") as stream:
            stream.write(secrets.token_urlsafe(64))
        path.chmod(0o600)
    SECRET_KEY = path.read_text().strip()
DEBUG = False
ALLOWED_HOSTS = env("ALLOWED_HOSTS", "127.0.0.1,localhost,[::1]").split(",")
INSTALLED_APPS = [
    "django.contrib." + i for i in ["auth", "contenttypes", "sessions"]
] + ["cms"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "server.urls"
WSGI_APPLICATION = "server.wsgi.application"
DB = env("DB_ENGINE", "sqlite").lower()
if DB in ("sqlite", "file"):
    DATABASES = {
        "default": dict(
            ENGINE="django.db.backends.sqlite3",
            NAME=DATA / env("SQLITE_FILE", "news.sqlite3"),
            OPTIONS={"timeout": 20, "transaction_mode": "IMMEDIATE"},
        )
    }
elif DB in ("postgres", "postgresql"):
    DATABASES = {
        "default": dict(
            ENGINE="django.db.backends.postgresql",
            NAME=env("POSTGRES_DB", "news"),
            HOST=env("POSTGRES_HOST", "127.0.0.1"),
            PORT=env("POSTGRES_PORT", "5432"),
            USER=env("POSTGRES_USER", "postgres"),
            PASSWORD=env("POSTGRES_PASSWORD", ""),
            OPTIONS={"sslmode": env("POSTGRES_SSLMODE", "prefer")},
        )
    }
else:
    raise RuntimeError("DB_ENGINE phải là sqlite hoặc postgresql")
AUTH_USER_MODEL = "cms.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation." + v}
    for v in [
        "UserAttributeSimilarityValidator",
        "MinimumLengthValidator",
        "CommonPasswordValidator",
        "NumericPasswordValidator",
    ]
]
LANGUAGE_CODE = "vi"
TIME_ZONE = "Asia/Ho_Chi_Minh"
USE_TZ = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
MEDIA_ROOT = DATA / "uploads"
MEDIA_ROOT.mkdir(exist_ok=True)
MEDIA_URL = "/uploads/"
DIST = BASE_DIR / "web"
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = env("HTTPS", "0") == "1"
CSRF_FAILURE_VIEW = "cms.views.csrf_error"
DATA_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024**2
EMAIL_BACKEND = (
    "django.core.mail.backends.smtp.EmailBackend"
    if env("SMTP_HOST")
    else "django.core.mail.backends.console.EmailBackend"
)
EMAIL_HOST = env("SMTP_HOST", "")
EMAIL_PORT = int(env("SMTP_PORT", "587"))
EMAIL_USE_TLS = env("SMTP_TLS", "1") == "1"
EMAIL_HOST_USER = env("SMTP_USER", "")
EMAIL_HOST_PASSWORD = env("SMTP_PASSWORD", "")
EMAIL_TIMEOUT = 10
DEFAULT_FROM_EMAIL = env("FROM_EMAIL", "no-reply@example.com")
SITE_URL = env("SITE_URL", "http://127.0.0.1:" + env("PORT", "8000")).rstrip("/")
CSRF_TRUSTED_ORIGINS = [
    o.strip().rstrip("/")
    for o in env("CSRF_TRUSTED_ORIGINS", SITE_URL).split(",")
    if o.strip()
]
VERIFY = env("VERIFY_EMAIL", "0") == "1"
PASSWORD_RESET_TIMEOUT = 3600
