"""
Notification helper functions for ConstructGo.
"""

from .models import Notification


def sanitize_text(text):
    if not text:
        return text
    # Strip characters outside BMP (e.g. 4-byte emojis) to prevent MySQL 1366 DataError on utf8 collations
    return "".join(c for c in str(text) if ord(c) <= 0xFFFF)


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

