from core.database import Base
from sqlalchemy import Column, DateTime, Integer, JSON, String


class Class_sessions(Base):
    __tablename__ = "class_sessions"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, nullable=False)
    title = Column(String, nullable=False)
    description = Column(String, nullable=True)
    duration_minutes = Column(Integer, nullable=False)
    check_interval_seconds = Column(Integer, nullable=True)
    video_url = Column(String, nullable=True)
    scheduled_quizzes = Column(JSON, nullable=True)
    status = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=True)