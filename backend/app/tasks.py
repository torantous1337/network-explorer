import logging
from datetime import datetime

from celery import Celery
from flask import current_app

logger = logging.getLogger(__name__)


def make_celery(app):
    celery = Celery(
        app.import_name,
        broker=app.config["CELERY_BROKER_URL"],
        backend=app.config["CELERY_RESULT_BACKEND"],
    )
    celery.conf.update(app.config)

    class ContextTask(celery.Task):
        def __call__(self, *args, **kwargs):
            with app.app_context():
                return self.run(*args, **kwargs)

    celery.Task = ContextTask
    return celery


# celery instance is created in celery_worker.py
celery = None


def get_celery():
    global celery
    return celery


def scan_network_task(scan_id: int):
    """Run a full network scan for the given scan_id."""
    from app import db, socketio
    from app.models import Host, Port, Scan
    from app.services.login_detector import has_login_form, try_default_credentials
    from app.services.nmap_scanner import scan_network
    from flask import current_app

    scan = Scan.query.get(scan_id)
    if not scan:
        logger.error("Scan %d not found", scan_id)
        return

    scan.status = "running"
    db.session.commit()

    def progress_cb(current, total, host_ip):
        try:
            socketio.emit(
                "scan_progress",
                {"scan_id": scan_id, "current": current, "total": total, "host": host_ip},
                namespace="/",
            )
        except Exception:
            pass

    try:
        options = scan.options or {}
        discovery_methods = options.get("discovery_methods", ["arp", "icmp"])
        os_detection = options.get("os_detection", False)
        check_login = options.get("check_login", True)
        check_default_creds = options.get("check_default_creds", False)
        http_ports = current_app.config["HTTP_PORTS"]
        creds_file = current_app.config["DEFAULT_CREDS_FILE"]
        max_cred_attempts = current_app.config["MAX_CREDENTIAL_ATTEMPTS"]

        hosts_data = scan_network(
            subnet=scan.subnet,
            discovery_methods=discovery_methods,
            http_ports=http_ports,
            os_detection=os_detection,
            scan_id=scan_id,
            progress_callback=progress_cb,
        )

        for hd in hosts_data:
            host = Host(
                scan_id=scan_id,
                ip=hd["ip"],
                mac=hd.get("mac"),
                hostname=hd.get("hostname"),
                vendor=hd.get("vendor"),
                os_guess=hd.get("os_guess"),
                os_confidence=hd.get("os_confidence"),
                status=hd.get("status", "up"),
            )
            db.session.add(host)
            db.session.flush()

            for pd in hd.get("ports", []):
                if pd.get("state") != "open":
                    continue

                login = False
                creds_result = None

                if check_login:
                    try:
                        login = has_login_form(hd["ip"], pd["port"], pd.get("is_https", False))
                    except Exception:
                        pass

                if check_default_creds and login:
                    try:
                        creds_result = try_default_credentials(
                            hd["ip"],
                            pd["port"],
                            pd.get("is_https", False),
                            creds_file,
                            max_cred_attempts,
                        )
                    except Exception:
                        pass

                port = Port(
                    host_id=host.id,
                    port=pd["port"],
                    protocol=pd.get("protocol", "tcp"),
                    state=pd.get("state", "open"),
                    service=pd.get("service"),
                    banner=(pd.get("banner") or "").strip() or None,
                    has_login_form=login,
                    default_creds_result=creds_result,
                    is_https=pd.get("is_https", False),
                )
                db.session.add(port)

        scan.host_count = len(hosts_data)
        scan.status = "completed"
        scan.completed_at = datetime.utcnow()
        db.session.commit()

        socketio.emit(
            "scan_complete",
            {"scan_id": scan_id, "host_count": scan.host_count},
            namespace="/",
        )

    except Exception as exc:
        logger.exception("Scan %d failed: %s", scan_id, exc)
        scan.status = "failed"
        scan.error = str(exc)
        db.session.commit()
        socketio.emit("scan_error", {"scan_id": scan_id, "error": str(exc)}, namespace="/")


def take_screenshots_task(scan_id: int):
    """Take screenshots for all open HTTP ports in a scan."""
    from app import db
    from app.models import Host, Port, Scan
    from app.services.screenshot import take_screenshot
    from flask import current_app

    playwright_url = current_app.config["PLAYWRIGHT_URL"]
    scan = Scan.query.get(scan_id)
    if not scan:
        return

    hosts = Host.query.filter_by(scan_id=scan_id).all()
    for host in hosts:
        for port in host.ports:
            if port.state != "open":
                continue
            scheme = "https" if port.is_https else "http"
            url = f"{scheme}://{host.ip}:{port.port}/"
            screenshot_b64 = take_screenshot(url, playwright_url)
            if screenshot_b64:
                port.screenshot = screenshot_b64
    db.session.commit()
