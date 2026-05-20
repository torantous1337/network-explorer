import csv
import io
import json

from flask import Blueprint, Response, request

from app.models import Host, Scan

export_bp = Blueprint("export", __name__)


@export_bp.route("/<int:scan_id>/csv", methods=["GET"])
def export_csv(scan_id):
    scan = Scan.query.get_or_404(scan_id)
    hosts = Host.query.filter_by(scan_id=scan_id).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["IP", "MAC", "Hostname", "Vendor", "OS", "OS Confidence", "Open Ports", "Login Forms", "Tags", "Notes"])

    for host in hosts:
        open_ports = [str(p.port) for p in host.ports if p.state == "open"]
        login_ports = [str(p.port) for p in host.ports if p.has_login_form]
        from app.models import DeviceTag
        tag_obj = DeviceTag.query.filter_by(mac=host.mac).first() if host.mac else None
        tags = ",".join(tag_obj.tags) if tag_obj else ""
        notes = tag_obj.notes if tag_obj else ""

        writer.writerow([
            host.ip,
            host.mac or "",
            host.hostname or "",
            host.vendor or "",
            host.os_guess or "",
            host.os_confidence or "",
            ";".join(open_ports),
            ";".join(login_ports),
            tags,
            notes,
        ])

    output.seek(0)
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename=scan_{scan_id}.csv"},
    )


@export_bp.route("/<int:scan_id>/json", methods=["GET"])
def export_json(scan_id):
    scan = Scan.query.get_or_404(scan_id)
    result = scan.to_dict()
    result["hosts"] = [h.to_dict() for h in scan.hosts]

    return Response(
        json.dumps(result, indent=2),
        mimetype="application/json",
        headers={"Content-Disposition": f"attachment; filename=scan_{scan_id}.json"},
    )
