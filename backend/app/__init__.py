from flask import Flask
from flask_cors import CORS
from flask_socketio import SocketIO
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()
socketio = SocketIO()


def create_app(config_object=None):
    app = Flask(__name__)

    if config_object is None:
        from app.config import Config
        app.config.from_object(Config)
    else:
        app.config.from_object(config_object)

    CORS(app, resources={r"/api/*": {"origins": "*"}})
    db.init_app(app)
    socketio.init_app(app, cors_allowed_origins="*", message_queue=app.config.get("REDIS_URL"))

    with app.app_context():
        from app.routes.scans import scans_bp
        from app.routes.hosts import hosts_bp
        from app.routes.proxy import proxy_bp
        from app.routes.export import export_bp

        app.register_blueprint(scans_bp, url_prefix="/api/scans")
        app.register_blueprint(hosts_bp, url_prefix="/api/hosts")
        app.register_blueprint(proxy_bp, url_prefix="/api/proxy")
        app.register_blueprint(export_bp, url_prefix="/api/export")

        try:
            db.create_all()
        except Exception:
            # Tables already exist (e.g. restarting against an existing volume)
            pass

    return app
