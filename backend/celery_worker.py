"""
Celery worker entry point.
Run with: celery -A celery_worker.celery worker --loglevel=info
"""
from app import create_app
from app.tasks import make_celery

flask_app = create_app()
celery = make_celery(flask_app)
