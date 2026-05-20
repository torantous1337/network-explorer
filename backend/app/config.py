import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "change-me-in-production")
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL", f"sqlite:///{os.path.join(BASE_DIR, '..', 'data', 'network_explorer.db')}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    REDIS_URL = os.environ.get("REDIS_URL", "redis://redis:6379/0")
    CELERY_BROKER_URL = REDIS_URL
    CELERY_RESULT_BACKEND = REDIS_URL

    OUI_FILE = os.environ.get("OUI_FILE", os.path.join(BASE_DIR, "..", "oui.txt"))

    HTTP_PORTS = [int(p) for p in os.environ.get("HTTP_PORTS", "80,443,8080,8443,8000,8888").split(",")]

    SCAN_CONCURRENCY = int(os.environ.get("SCAN_CONCURRENCY", "50"))

    PLAYWRIGHT_URL = os.environ.get("PLAYWRIGHT_URL", "http://playwright:3001")

    DEFAULT_CREDS_FILE = os.environ.get(
        "DEFAULT_CREDS_FILE", os.path.join(BASE_DIR, "..", "default_creds.json")
    )

    MAX_CREDENTIAL_ATTEMPTS = 3

    PROXY_TIMEOUT = 10

    LOG_LEVEL = os.environ.get("LOG_LEVEL", "INFO")
