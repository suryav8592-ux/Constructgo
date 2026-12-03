"""
Notification helper functions for ConstructGo.
"""

from django.conf import settings

from .models import Notification


def sanitize_text(text):
    if not text:
        return text
    text = str(text)
    if settings.DB_ENGINE != 'mysql':
        return text
    return "".join(c for c in text if ord(c) <= 0xFFFF)


def send_notification(user, title, message, notification_type="GENERAL", link=""):
    """
    Creates and persists a notification for a user.
    """
    if not user or not user.is_authenticated:
        return None
    try:
        return Notification.objects.create(
            user=user,
            title=sanitize_text(title),
            message=sanitize_text(message),
            notification_type=notification_type,
            link=link or "",
        )
    except Exception:
        return None

