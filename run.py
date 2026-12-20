from pathlib import Path
import sys, os, threading, time, logging

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "backend"))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "server.settings")
import django

django.setup()
from django.core.management import call_command
from django.conf import settings
from django.db import close_old_connections
from django.core.wsgi import get_wsgi_application
from waitress import serve
from cms.views import schedules


def worker():
    while True:
        try:
            schedules()
        except Exception:
            logging.exception("scheduler")
        finally:
            close_old_connections()
        time.sleep(30)


if __name__ == "__main__":
    if not (settings.DIST / "index.html").exists():
        sys.exit("Build frontend: cd frontend && npm ci && npm run build")
    call_command("migrate", interactive=False, verbosity=0)
    call_command("bootstrap")
    threading.Thread(target=worker, daemon=True).start()
    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", "8000"))
    print(f"Nhịp Việt | {settings.DB} | http://{host}:{port}", flush=True)
    serve(
        get_wsgi_application(),
        host=host,
        port=port,
        threads=6,
        max_request_body_size=22 * 1024**2,
    )
