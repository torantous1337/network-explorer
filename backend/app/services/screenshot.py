import base64
import logging
from typing import Optional

import requests

logger = logging.getLogger(__name__)


def take_screenshot(url: str, playwright_url: str, timeout: int = 30) -> Optional[str]:
    """
    Request a screenshot from the Playwright service.
    Returns base64-encoded PNG or None on failure.
    """
    try:
        resp = requests.post(
            f"{playwright_url}/screenshot",
            json={"url": url, "width": 1280, "height": 720},
            timeout=timeout,
        )
        resp.raise_for_status()
        data = resp.json()
        return data.get("screenshot")  # base64 string
    except Exception as exc:
        logger.error("Screenshot failed for %s: %s", url, exc)
        return None


def take_screenshots_batch(urls: list, playwright_url: str) -> dict:
    """Take screenshots for multiple URLs, returning {url: base64} dict."""
    results = {}
    for url in urls:
        results[url] = take_screenshot(url, playwright_url)
    return results
