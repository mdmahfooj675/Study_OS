import json
import logging
import urllib.error
import urllib.request

from app.core.config import settings


logger = logging.getLogger("studyos.email")


def send_password_reset_email(to_email: str, reset_token: str) -> bool:
    """Send password reset link via Resend HTTPS API when configured.

    Never logs the raw reset token. Returns True when handed off successfully.
    """
    if not settings.resend_api_key or not settings.email_from:
        logger.warning(
            "Password reset email provider not configured (set RESEND_API_KEY and EMAIL_FROM)."
        )
        return False

    reset_url = f"{settings.frontend_url.rstrip('/')}/forgot-password?token={reset_token}"
    payload = {
        "from": settings.email_from,
        "to": [to_email],
        "subject": "Reset your STUDY OS password",
        "text": (
            "You requested a password reset for your STUDY OS account.\n\n"
            f"Reset link (expires in {settings.password_reset_expire_minutes} minutes):\n"
            f"{reset_url}\n\n"
            "If you did not request this, you can safely ignore this email."
        ),
    }

    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {settings.resend_api_key}",
            "Content-Type": "application/json",
            "User-Agent": "studyos-backend/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return 200 <= resp.status < 300
    except (urllib.error.URLError, TimeoutError) as exc:
        logger.error("Failed to send password reset email: %s", exc.__class__.__name__)
        return False
