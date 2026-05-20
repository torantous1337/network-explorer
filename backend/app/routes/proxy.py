import logging
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup
from flask import Blueprint, Response, request, stream_with_context
from requests.packages.urllib3.exceptions import InsecureRequestWarning

requests.packages.urllib3.disable_warnings(InsecureRequestWarning)

proxy_bp = Blueprint("proxy", __name__)
logger = logging.getLogger(__name__)

# Cookie jar per (host, port)
_cookie_jars: dict = {}

STRIP_HEADERS = {
    "x-frame-options",
    "content-security-policy",
    "x-content-type-options",
    "strict-transport-security",
}

TIMEOUT = 10


def _get_session(device_key: str) -> requests.Session:
    if device_key not in _cookie_jars:
        s = requests.Session()
        s.verify = False
        _cookie_jars[device_key] = s
    return _cookie_jars[device_key]


def _rewrite_html(content: bytes, base_url: str) -> bytes:
    try:
        soup = BeautifulSoup(content, "html.parser")
        # Insert base tag
        if not soup.find("base"):
            base_tag = soup.new_tag("base", href=base_url)
            head = soup.find("head")
            if head:
                head.insert(0, base_tag)
            else:
                soup.insert(0, base_tag)

        # Rewrite src and href to absolute
        for tag in soup.find_all(True):
            for attr in ("src", "href", "action"):
                val = tag.get(attr)
                if val and not val.startswith(("http://", "https://", "//", "#", "javascript:", "data:")):
                    tag[attr] = urljoin(base_url, val)

        return str(soup).encode("utf-8")
    except Exception:
        return content


@proxy_bp.route("/", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
def proxy():
    target_url = request.args.get("url")
    if not target_url:
        return Response("Missing ?url= parameter", status=400)

    parsed = urlparse(target_url)
    device_key = f"{parsed.hostname}:{parsed.port or (443 if parsed.scheme == 'https' else 80)}"
    session = _get_session(device_key)

    # Forward request headers (minus hop-by-hop)
    fwd_headers = {
        k: v
        for k, v in request.headers
        if k.lower() not in ("host", "connection", "content-length")
    }

    try:
        resp = session.request(
            method=request.method,
            url=target_url,
            headers=fwd_headers,
            data=request.get_data(),
            params={k: v for k, v in request.args.items() if k != "url"},
            timeout=TIMEOUT,
            allow_redirects=True,
        )
    except requests.exceptions.Timeout:
        return Response("Upstream timeout", status=504)
    except requests.exceptions.ConnectionError as exc:
        return Response(f"Cannot connect: {exc}", status=502)
    except Exception as exc:
        logger.error("Proxy error: %s", exc)
        return Response(f"Proxy error: {exc}", status=500)

    # Strip security headers that block iframe embedding
    response_headers = {
        k: v
        for k, v in resp.headers.items()
        if k.lower() not in STRIP_HEADERS
    }

    content_type = resp.headers.get("Content-Type", "")
    content = resp.content

    if "text/html" in content_type:
        content = _rewrite_html(content, target_url)

    return Response(
        content,
        status=resp.status_code,
        headers=response_headers,
        content_type=content_type,
    )
