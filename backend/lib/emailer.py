"""Managed transactional email (Emergent proxy → Resend).

Recipients always come from server-side records and bodies from the templates
below — never from request input (G4). Every send passes the structural gate.
"""

import ipaddress
import logging
import os
import re
from datetime import datetime, timezone
from html import escape
from html.parser import HTMLParser
from urllib.parse import urlparse

import httpx
from dotenv import load_dotenv
from fastapi import HTTPException

from lib.dates import today_iso

load_dotenv()

logger = logging.getLogger(__name__)

# Emergent managed email proxy. This is a CONSTANT — never read it from
# os.environ, so it survives deployment.
EMAIL_BASE_URL = "https://integrations.emergentagent.com"
EMAIL_KEY = os.environ.get("EMERGENT_EMAIL_KEY", "")
EMAIL_FROM_NAME = os.environ.get("EMAIL_FROM_NAME", "Quorum")  # this app's OWN brand (G1)
EMAIL_REPLY_TO = os.environ.get("EMAIL_REPLY_TO")
APP_URL = os.environ.get("APP_URL", "").rstrip("/")


def aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


# ---------------------------------------------------------------------------
# Guardrail gate (G2 + G3) — copy from the integration playbook, never skip.
# ---------------------------------------------------------------------------
_SHORTENERS = ("bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "goo.gl", "rebrand.ly")
_CRED_ASK = ("reply with your password", "reply with the code", "send your password", "cvv",
             "send us your password", "enter your password below", "confirm your card number",
             "your full card number", "seed phrase", "recovery phrase", "verify your card",
             "social security number", "confirm your bank details")  # G2 ask-back phrasing
_HOSTISH = re.compile(r"\b(?:https?://)?((?:[a-z0-9-]+\.)+[a-z]{2,})", re.I)   # host-looking text


def _host_ok(host: str) -> bool:
    if not host or "xn--" in host:
        return False
    try:
        ipaddress.ip_address(host)
        return False
    except ValueError:
        pass
    return not any(host == s or host.endswith("." + s) for s in _SHORTENERS)


def _same_site(shown: str, real: str) -> bool:
    return shown == real or real.endswith("." + shown) or shown.endswith("." + real)


class _EmailScan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags, self.urls, self.anchors = set(), [], []
        self._href, self._text = None, []

    def handle_starttag(self, tag, attrs):
        self.tags.add(tag.lower())
        self.urls += [v for k, v in attrs if k.lower() in ("href", "src") and v]
        if tag.lower() == "a":
            self._href = dict((k.lower(), v) for k, v in attrs).get("href")
            self._text = []

    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._href is not None:
            self.anchors.append((self._href, "".join(self._text)))
            self._href, self._text = None, []


def _assert_safe_email(subject: str, html: str) -> None:
    scan = _EmailScan()
    scan.feed(html)
    if scan.tags & {"form", "input", "textarea", "select"}:
        raise ValueError("No forms or input fields in email (G2)")
    body = f"{subject}\n{html}".lower()
    for p in _CRED_ASK:
        if p in body:
            raise ValueError(f"Email asks the recipient for credentials: {p!r} (G2)")
    for url in scan.urls:
        low = url.strip().lower()
        if low.startswith(("mailto:", "tel:", "cid:", "#")):
            continue
        if not low.startswith("https://"):
            raise ValueError(f"Email links/assets must be absolute https: {url!r} (G3)")
        host = urlparse(low).hostname or ""
        if not _host_ok(host) or urlparse(low).username is not None:
            raise ValueError(f"Shortened, numeric-host or credential-bearing URL: {url!r} (G3)")
    for href, text in scan.anchors:
        real = urlparse(href.strip().lower()).hostname or ""
        if not real:
            continue
        for m in _HOSTISH.finditer(text):
            if not _same_site(m.group(1).lower(), real):
                raise ValueError(f"Anchor text {m.group(1)!r} != real link host {real!r} (G3)")


# ---------------------------------------------------------------------------
# Send helper — async and non-blocking.
# ---------------------------------------------------------------------------
async def send_email(*, to: str, subject: str, html: str, reply_to: str | None = None) -> str | None:
    if not EMAIL_KEY:
        logger.warning("Email not configured: EMERGENT_EMAIL_KEY missing")
        raise HTTPException(status_code=503, detail="Email is temporarily unavailable")
    _assert_safe_email(subject, html)  # G2-G3 gate — never skip
    payload = {"to": [to], "subject": subject, "html": html, "from_name": EMAIL_FROM_NAME}
    if reply_to or EMAIL_REPLY_TO:
        payload["contact_email"] = reply_to or EMAIL_REPLY_TO
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                f"{EMAIL_BASE_URL}/api/v1/email/send",
                headers={"X-Email-Key": EMAIL_KEY},
                json=payload,
            )
        resp.raise_for_status()
        return resp.json().get("id")
    except httpx.HTTPStatusError as e:
        try:
            code = e.response.json().get("code", "")
        except ValueError:
            code = ""
        if code in ("insufficient_credits", "integration_disabled", "daily_limit_reached"):
            logger.warning(f"Email paused: {code} ({e.response.status_code}): {e.response.json().get('message', '')}")
            raise HTTPException(status_code=503, detail="Email is temporarily unavailable")
        logger.error(f"Email send failed: {e.response.status_code} {e.response.text}")
        raise HTTPException(status_code=502, detail="Failed to send email")
    except Exception as e:
        logger.error(f"Email send error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to send email")


# ---------------------------------------------------------------------------
# Server-side templates (no links except our own app domain — G3).
# ---------------------------------------------------------------------------
_BG, _INK, _MUTED, _ACCENT, _BORDER = "#F8FAFC", "#0F172A", "#475569", "#2563EB", "#E2E8F0"


def _fmt_when(dt: datetime) -> str:
    return aware(dt).strftime("%d %b %Y, %I:%M %p") + " UTC"


def _app_link(path: str) -> str | None:
    # Link only to this app's own https domain; no link when unset.
    return f"{APP_URL}{path}" if APP_URL.startswith("https://") else None


def _cta(href: str, label: str) -> str:
    return (
        f'<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px auto 0">'
        f'<tr><td style="background:{_ACCENT};border-radius:10px">'
        f'<a href="{escape(href, quote=True)}" style="display:inline-block;padding:12px 24px;'
        f'font-family:Arial,sans-serif;font-size:15px;font-weight:600;color:#ffffff;'
        f'text-decoration:none">{escape(label)}</a></td></tr></table>'
    )


def _shell(title: str, body: str, cta: str = "") -> str:
    return f"""<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{_BG};padding:32px 12px">
<tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid {_BORDER};border-radius:14px">
<tr><td style="padding:28px 32px 0;font-family:Arial,sans-serif">
<p style="margin:0;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:{_MUTED};font-weight:700">{escape(EMAIL_FROM_NAME)}</p>
<h1 style="margin:8px 0 0;font-size:22px;color:{_INK}">{escape(title)}</h1>
</td></tr>
<tr><td style="padding:10px 32px 28px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:{_MUTED}">
{body}
{cta}
</td></tr>
<tr><td style="padding:16px 32px;border-top:1px solid {_BORDER};font-family:Arial,sans-serif;font-size:12px;color:{_MUTED}">
Sent by {escape(EMAIL_FROM_NAME)} — your community decision tracker. We never ask for your password or card details by email.
</td></tr>
</table></td></tr></table>"""


def meeting_reminder_subject(meeting) -> str:
    return f"Reminder: {meeting.title} — {_fmt_when(meeting.scheduled_at)}"


def meeting_reminder_email(name: str, meeting) -> str:
    when = _fmt_when(meeting.scheduled_at)
    where = meeting.location or "Location to be announced"
    agenda_titles = [a.title for a in meeting.agenda[:3]]
    agenda_text = " · ".join(agenda_titles) if agenda_titles else "Full agenda in the app"
    body = f"""<p style="margin:12px 0 0">Hi {escape(name or 'neighbour')}, a quick reminder about an upcoming community meeting.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;border:1px solid {_BORDER};border-radius:10px">
<tr><td style="padding:10px 16px;color:{_INK};font-weight:600;vertical-align:top">Meeting</td><td style="padding:10px 16px;color:{_MUTED}">{escape(meeting.title)}</td></tr>
<tr><td style="padding:0 16px 10px;color:{_INK};font-weight:600;vertical-align:top">When</td><td style="padding:0 16px 10px;color:{_MUTED}">{escape(when)}</td></tr>
<tr><td style="padding:0 16px 10px;color:{_INK};font-weight:600;vertical-align:top">Where</td><td style="padding:0 16px 10px;color:{_MUTED}">{escape(where)}</td></tr>
<tr><td style="padding:0 16px 12px;color:{_INK};font-weight:600;vertical-align:top">Agenda</td><td style="padding:0 16px 12px;color:{_MUTED}">{escape(agenda_text)}</td></tr>
</table>
<p style="margin:0">Please update your RSVP in the app if your plans have changed.</p>"""
    href = _app_link(f"/meetings/{meeting.id}")
    return _shell(f"Reminder: {meeting.title}", body, _cta(href, "View meeting") if href else "")


def action_reminder_subject(action) -> str:
    if action.status != "completed" and action.due_date < today_iso():
        return f"Overdue action: {action.title}"
    return f"Action due {action.due_date}: {action.title}"


def action_reminder_email(name: str, action) -> str:
    overdue = action.status != "completed" and action.due_date < today_iso()
    state = "This action item is now overdue" if overdue else "This action item is due soon"
    body = f"""<p style="margin:12px 0 0">Hi {escape(name or 'there')}, {state.lower()} and assigned to you.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;border:1px solid {_BORDER};border-radius:10px">
<tr><td style="padding:10px 16px;color:{_INK};font-weight:600;vertical-align:top">Action</td><td style="padding:10px 16px;color:{_MUTED}">{escape(action.title)}</td></tr>
<tr><td style="padding:0 16px 10px;color:{_INK};font-weight:600;vertical-align:top">Due</td><td style="padding:0 16px 10px;color:{_MUTED}">{escape(action.due_date)}</td></tr>
<tr><td style="padding:0 16px 12px;color:{_INK};font-weight:600;vertical-align:top">Status</td><td style="padding:0 16px 12px;color:{_MUTED}">{escape(action.status.replace('_', ' '))}</td></tr>
</table>
<p style="margin:0">Open the action tracker to update your progress.</p>"""
    href = _app_link("/actions")
    return _shell(action_reminder_subject(action), body, _cta(href, "Open action tracker") if href else "")
