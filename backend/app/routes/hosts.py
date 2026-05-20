from flask import Blueprint, jsonify, request

from app import db
from app.models import DeviceTag, Host, Port

hosts_bp = Blueprint("hosts", __name__)


@hosts_bp.route("/<int:host_id>", methods=["GET"])
def get_host(host_id):
    host = Host.query.get_or_404(host_id)
    return jsonify(host.to_dict())


@hosts_bp.route("/<int:host_id>/tags", methods=["PUT"])
def update_tags(host_id):
    host = Host.query.get_or_404(host_id)
    data = request.get_json(force=True)

    if not host.mac:
        return jsonify({"error": "Host has no MAC address — cannot persist tags"}), 400

    tag_obj = DeviceTag.query.filter_by(mac=host.mac).first()
    if not tag_obj:
        tag_obj = DeviceTag(mac=host.mac)
        db.session.add(tag_obj)

    if "tags" in data:
        tag_obj.tags = data["tags"]
    if "notes" in data:
        tag_obj.notes = data["notes"]

    db.session.commit()
    return jsonify(tag_obj.to_dict())


@hosts_bp.route("/tags/<mac>", methods=["GET"])
def get_tags_by_mac(mac):
    tag_obj = DeviceTag.query.filter_by(mac=mac).first()
    if not tag_obj:
        return jsonify({"mac": mac, "tags": [], "notes": ""})
    return jsonify(tag_obj.to_dict())


@hosts_bp.route("/<int:host_id>/ports/<int:port_id>/screenshot", methods=["POST"])
def request_screenshot(host_id, port_id):
    host = Host.query.get_or_404(host_id)
    port = Port.query.get_or_404(port_id)

    from flask import current_app
    from app.services.screenshot import take_screenshot

    scheme = "https" if port.is_https else "http"
    url = f"{scheme}://{host.ip}:{port.port}/"
    playwright_url = current_app.config["PLAYWRIGHT_URL"]

    screenshot_b64 = take_screenshot(url, playwright_url)
    if screenshot_b64:
        port.screenshot = screenshot_b64
        db.session.commit()
        return jsonify({"ok": True, "screenshot": screenshot_b64})

    return jsonify({"ok": False, "error": "Screenshot failed"}), 500
