import threading
from datetime import datetime

from flask import Blueprint, jsonify, request

from app import db
from app.models import Host, Scan
from app.services.diff_engine import diff_scans

scans_bp = Blueprint("scans", __name__)


def _run_scan_in_thread(app, scan_id):
    with app.app_context():
        from app.tasks import scan_network_task
        scan_network_task(scan_id)


@scans_bp.route("/", methods=["GET"])
def list_scans():
    scans = Scan.query.order_by(Scan.created_at.desc()).all()
    return jsonify([s.to_dict() for s in scans])


@scans_bp.route("/", methods=["POST"])
def create_scan():
    data = request.get_json(force=True)
    subnet = data.get("subnet", "").strip()
    if not subnet:
        return jsonify({"error": "subnet is required"}), 400

    options = {
        "discovery_methods": data.get("discovery_methods", ["arp", "icmp"]),
        "os_detection": bool(data.get("os_detection", False)),
        "check_login": bool(data.get("check_login", True)),
        "check_default_creds": bool(data.get("check_default_creds", False)),
    }

    scan = Scan(subnet=subnet, status="pending", options=options)
    db.session.add(scan)
    db.session.commit()

    from flask import current_app
    app = current_app._get_current_object()
    t = threading.Thread(target=_run_scan_in_thread, args=(app, scan.id), daemon=True)
    t.start()

    return jsonify(scan.to_dict()), 201


@scans_bp.route("/<int:scan_id>", methods=["GET"])
def get_scan(scan_id):
    scan = Scan.query.get_or_404(scan_id)
    result = scan.to_dict()
    result["hosts"] = [h.to_dict() for h in scan.hosts]
    return jsonify(result)


@scans_bp.route("/<int:scan_id>", methods=["DELETE"])
def delete_scan(scan_id):
    scan = Scan.query.get_or_404(scan_id)
    db.session.delete(scan)
    db.session.commit()
    return jsonify({"ok": True})


@scans_bp.route("/<int:scan_id>/stop", methods=["POST"])
def stop_scan(scan_id):
    scan = Scan.query.get_or_404(scan_id)
    if scan.status == "running":
        scan.status = "stopped"
        scan.completed_at = datetime.utcnow()
        db.session.commit()
    return jsonify(scan.to_dict())


@scans_bp.route("/<int:scan_id>/screenshots", methods=["POST"])
def trigger_screenshots(scan_id):
    scan = Scan.query.get_or_404(scan_id)
    from flask import current_app
    app = current_app._get_current_object()

    def _run(app, sid):
        with app.app_context():
            from app.tasks import take_screenshots_task
            take_screenshots_task(sid)

    t = threading.Thread(target=_run, args=(app, scan_id), daemon=True)
    t.start()
    return jsonify({"ok": True, "message": "Screenshot capture started"})


@scans_bp.route("/diff", methods=["POST"])
def diff_two_scans():
    data = request.get_json(force=True)
    scan_a_id = data.get("scan_a_id")
    scan_b_id = data.get("scan_b_id")

    if not scan_a_id or not scan_b_id:
        return jsonify({"error": "scan_a_id and scan_b_id required"}), 400

    scan_a = Scan.query.get_or_404(scan_a_id)
    scan_b = Scan.query.get_or_404(scan_b_id)

    hosts_a = [h.to_dict() for h in scan_a.hosts]
    hosts_b = [h.to_dict() for h in scan_b.hosts]

    result = diff_scans(hosts_a, hosts_b)
    result["scan_a"] = scan_a.to_dict()
    result["scan_b"] = scan_b.to_dict()
    return jsonify(result)
