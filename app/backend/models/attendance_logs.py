from core.database import Base
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String


class Attendance_logs(Base):
    __tablename__ = "attendance_logs"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, nullable=False)
    session_id = Column(Integer, nullable=False)
    session_title = Column(String, nullable=True)
    face_verified = Column(Boolean, nullable=True)
    total_checks = Column(Integer, nullable=True)
    present_checks = Column(Integer, nullable=True)
    quiz_score = Column(Integer, nullable=True)
    final_status = Column(String, nullable=True)
    attendance_percentage = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=True)