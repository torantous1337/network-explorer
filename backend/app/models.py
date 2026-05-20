from datetime import datetime
from app import db


class Scan(db.Model):
    __tablename__ = "scans"

    id = db.Column(db.Integer, primary_key=True)
    subnet = db.Column(db.String(64), nullable=False)
    status = db.Column(db.String(32), default="pending")  # pending, running, completed, failed, stopped
    options = db.Column(db.JSON, default=dict)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    completed_at = db.Column(db.DateTime, nullable=True)
    host_count = db.Column(db.Integer, default=0)
    error = db.Column(db.Text, nullable=True)

    hosts = db.relationship("Host", back_populates="scan", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "subnet": self.subnet,
            "status": self.status,
            "options": self.options,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "host_count": self.host_count,
            "error": self.error,
        }


class Host(db.Model):
    __tablename__ = "hosts"

    id = db.Column(db.Integer, primary_key=True)
    scan_id = db.Column(db.Integer, db.ForeignKey("scans.id"), nullable=False)
    ip = db.Column(db.String(45), nullable=False)
    mac = db.Column(db.String(17), nullable=True)
    hostname = db.Column(db.String(255), nullable=True)
    vendor = db.Column(db.String(128), nullable=True)
    os_guess = db.Column(db.String(255), nullable=True)
    os_confidence = db.Column(db.Integer, nullable=True)
    response_time = db.Column(db.Float, nullable=True)
    status = db.Column(db.String(16), default="up")

    scan = db.relationship("Scan", back_populates="hosts")
    ports = db.relationship("Port", back_populates="host", cascade="all, delete-orphan")

    def to_dict(self):
        tag_obj = DeviceTag.query.filter_by(mac=self.mac).first() if self.mac else None
        return {
            "id": self.id,
            "scan_id": self.scan_id,
            "ip": self.ip,
            "mac": self.mac,
            "hostname": self.hostname,
            "vendor": self.vendor,
            "os_guess": self.os_guess,
            "os_confidence": self.os_confidence,
            "response_time": self.response_time,
            "status": self.status,
            "ports": [p.to_dict() for p in self.ports],
            "tags": tag_obj.tags if tag_obj else [],
            "notes": tag_obj.notes if tag_obj else "",
        }


class Port(db.Model):
    __tablename__ = "ports"

    id = db.Column(db.Integer, primary_key=True)
    host_id = db.Column(db.Integer, db.ForeignKey("hosts.id"), nullable=False)
    port = db.Column(db.Integer, nullable=False)
    protocol = db.Column(db.String(8), default="tcp")
    state = db.Column(db.String(16), default="open")
    service = db.Column(db.String(64), nullable=True)
    banner = db.Column(db.Text, nullable=True)
    has_login_form = db.Column(db.Boolean, default=False)
    default_creds_result = db.Column(db.JSON, nullable=True)
    screenshot = db.Column(db.Text, nullable=True)  # base64 thumbnail
    is_https = db.Column(db.Boolean, default=False)

    host = db.relationship("Host", back_populates="ports")

    def to_dict(self):
        return {
            "id": self.id,
            "host_id": self.host_id,
            "port": self.port,
            "protocol": self.protocol,
            "state": self.state,
            "service": self.service,
            "banner": self.banner,
            "has_login_form": self.has_login_form,
            "default_creds_result": self.default_creds_result,
            "screenshot": self.screenshot,
            "is_https": self.is_https,
        }


class DeviceTag(db.Model):
    __tablename__ = "device_tags"

    id = db.Column(db.Integer, primary_key=True)
    mac = db.Column(db.String(17), unique=True, nullable=False)
    tags = db.Column(db.JSON, default=list)
    notes = db.Column(db.Text, default="")
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            "mac": self.mac,
            "tags": self.tags,
            "notes": self.notes,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
