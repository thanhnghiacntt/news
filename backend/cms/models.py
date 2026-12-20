from django.db import models as m
from django.contrib.auth.models import AbstractUser


class Category(m.Model):
    name = m.CharField(max_length=100)
    parent = m.ForeignKey("self", null=True, on_delete=m.PROTECT)
    order = m.IntegerField(default=0)
    enabled = m.BooleanField(default=True)
    meta = m.JSONField(default=dict)

    class Meta:
        ordering = ["order", "id"]


class User(AbstractUser):
    email = m.EmailField(unique=True)
    role = m.CharField(max_length=12, default="reader")
    scope = m.ManyToManyField(Category, blank=True)
    avatar = m.TextField(blank=True)
    verified = m.BooleanField(default=True)


class Story(m.Model):
    author = m.ForeignKey(User, on_delete=m.PROTECT)
    state = m.CharField(max_length=15, default="draft")
    work = m.JSONField(default=dict)
    live = m.JSONField(null=True)
    categories = m.ManyToManyField(Category)
    created = m.DateTimeField(auto_now_add=True)
    modified = m.DateTimeField(auto_now=True)
    published = m.DateTimeField(null=True)
    due = m.DateTimeField(null=True)
    views = m.PositiveIntegerField(default=0)
    saved = m.ManyToManyField(User, related_name="bookmarks")
    version = m.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-modified"]


class Comment(m.Model):
    author = m.ForeignKey(User, on_delete=m.PROTECT)
    story = m.ForeignKey(Story, on_delete=m.CASCADE)
    parent = m.ForeignKey("self", null=True, on_delete=m.SET_NULL)
    text = m.TextField(max_length=3000)
    state = m.CharField(max_length=20, default="pending")
    created = m.DateTimeField(auto_now_add=True)
    likes = m.ManyToManyField(User, related_name="liked")
    reports = m.ManyToManyField(User, related_name="reported")
    moderator = m.ForeignKey(
        User, null=True, on_delete=m.SET_NULL, related_name="reviewed"
    )
    reason = m.TextField(blank=True)

    class Meta:
        ordering = ["-created"]


class Media(m.Model):
    url = m.TextField(unique=True)
    name = m.TextField()
    owner = m.ForeignKey(User, on_delete=m.PROTECT)
    meta = m.JSONField(default=dict)
    created = m.DateTimeField(auto_now_add=True)


class Option(m.Model):
    key = m.CharField(max_length=50, primary_key=True)
    value = m.JSONField(default=dict)


class Event(m.Model):
    actor = m.ForeignKey(User, null=True, on_delete=m.SET_NULL)
    story = m.ForeignKey(Story, null=True, on_delete=m.CASCADE)
    action = m.TextField()
    created = m.DateTimeField(auto_now_add=True)
    before = m.JSONField(default=dict)
    after = m.JSONField(default=dict)

    class Meta:
        ordering = ["-created"]


class Notice(m.Model):
    user = m.ForeignKey(User, on_delete=m.CASCADE)
    text = m.TextField()
    created = m.DateTimeField(auto_now_add=True)


class Visit(m.Model):
    story = m.ForeignKey(Story, on_delete=m.CASCADE)
    date = m.DateField()
    total = m.PositiveIntegerField(default=0)

    class Meta:
        unique_together = [("story", "date")]
