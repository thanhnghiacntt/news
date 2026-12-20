from django.conf import settings
from django.urls import path, re_path
from django.views.static import serve
from cms.views import api, index

urlpatterns = [
    path("", index),
    path("api/<str:action>", api),
    re_path(
        r"^uploads/(?P<path>[a-f0-9]+\.webp)$",
        serve,
        {"document_root": settings.MEDIA_ROOT},
    ),
    re_path(r"^(?P<path>[\w./-]+)$", serve, {"document_root": settings.DIST}),
]
