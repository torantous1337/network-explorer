import json
import logging
import os
from typing import Any, Dict, List, Optional, Tuple

import requests
from bs4 import BeautifulSoup
from requests.packages.urllib3.exceptions import InsecureRequestWarning

requests.packages.urllib3.disable_warnings(InsecureRequestWarning)

logger = logging.getLogger(__name__)

TIMEOUT = 8
HEADERS = {"User-Agent": "Mozilla/5.0 (NetworkExplorer/1.0)"}


def _build_url(ip: str, port: int, is_https: bool) -> str:
    scheme = "https" if is_https else "http"
    if (scheme == "http" and port == 80) or (scheme == "https" and port == 443):
        return f"{scheme}://{ip}/"
    return f"{scheme}://{ip}:{port}/"


def has_login_form(ip: str, port: int, is_https: bool) -> bool:
    """Fetch root page and check for password input fields."""
    url = _build_url(ip, port, is_https)
    try:
        resp = requests.get(url, timeout=TIMEOUT, headers=HEADERS, verify=False, allow_redirects=True)
        soup = BeautifulSoup(resp.text, "html.parser")
        for form in soup.find_all("form"):
            if form.find("input", {"type": "password"}):
                return True
    except Exception as exc:
        logger.debug("Login form check failed for %s:%d — %s", ip, port, exc)
    return False


def _load_default_creds(creds_file: str) -> List[Tuple[str, str]]:
    if not os.path.exists(creds_file):
        return [
            ("admin", "admin"),
            ("admin", "password"),
            ("admin", ""),
            ("root", "root"),
            ("root", ""),
            ("user", "user"),
            ("guest", "guest"),
        ]
    with open(creds_file) as f:
        data = json.load(f)
    return [(entry["username"], entry["password"]) for entry in data]


def try_default_credentials(
    ip: str,
    port: int,
    is_https: bool,
    creds_file: str,
    max_attempts: int = 3,
) -> Dict[str, Any]:
    """
    Attempt default credentials against a login form.
    Returns dict with success, username_tried (if success).
    Limits attempts to avoid lockouts.
    """
    url = _build_url(ip, port, is_https)
    result: Dict[str, Any] = {"success": False, "username_tried": None, "attempts": 0}

    try:
        resp = requests.get(url, timeout=TIMEOUT, headers=HEADERS, verify=False, allow_redirects=True)
        soup = BeautifulSoup(resp.text, "html.parser")
        session = requests.Session()
        session.headers.update(HEADERS)

        form = None
        for f in soup.find_all("form"):
            if f.find("input", {"type": "password"}):
                form = f
                break

        if not form:
            return result

        action = form.get("action", "/")
        if not action.startswith("http"):
            from urllib.parse import urljoin
            action = urljoin(url, action)

        method = form.get("method", "post").lower()
        inputs = form.find_all("input")
        user_field = None
        pass_field = None
        hidden_fields: Dict[str, str] = {}

        for inp in inputs:
            inp_type = inp.get("type", "text").lower()
            inp_name = inp.get("name", "")
            if not inp_name:
                continue
            if inp_type == "password":
                pass_field = inp_name
            elif inp_type in ("text", "email") and user_field is None:
                user_field = inp_name
            elif inp_type == "hidden":
                hidden_fields[inp_name] = inp.get("value", "")

        if not pass_field:
            return result

        creds = _load_default_creds(creds_file)
        for i, (username, password) in enumerate(creds[:max_attempts]):
            result["attempts"] += 1
            payload = dict(hidden_fields)
            if user_field:
                payload[user_field] = username
            payload[pass_field] = password

            try:
                pre_len = len(session.cookies)
                if method == "post":
                    r = session.post(action, data=payload, timeout=TIMEOUT, verify=False, allow_redirects=True)
                else:
                    r = session.get(action, params=payload, timeout=TIMEOUT, verify=False, allow_redirects=True)

                # Heuristic: if we got new cookies or a redirect away from login, consider it a success
                new_cookies = len(session.cookies) > pre_len
                redirected_away = r.url != action and "login" not in r.url.lower()

                if new_cookies or redirected_away:
                    result["success"] = True
                    result["username_tried"] = username
                    logger.warning(
                        "Default credentials worked on %s:%d with username '%s'", ip, port, username
                    )
                    return result
            except Exception as exc:
                logger.debug("Credential attempt failed: %s", exc)

    except Exception as exc:
        logger.debug("Default creds check error for %s:%d — %s", ip, port, exc)

    return result
