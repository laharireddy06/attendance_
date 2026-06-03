from datetime import datetime, timedelta
from jose import jwt
from passlib.context import CryptContext
import logging
import os

from core.database import db_manager
from models.auth import User
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

SECRET_KEY = "supersecretkey"
ALGORITHM = "HS256"

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

logger = logging.getLogger(__name__)


def hash_password(password: str):
    return pwd_context.hash(password)


def verify_password(password: str, hashed: str):
    return pwd_context.verify(password, hashed)


def create_token(data: dict, expires_minutes: int = 60):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=expires_minutes)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


async def initialize_admin_user():
    """Initialize admin user if it doesn't exist."""
    if not db_manager.engine:
        logger.warning("Database engine is not ready; skipping admin user initialization")
        return

    admin_user_id = os.getenv("ADMIN_USER_ID", "admin_001")
    admin_email = os.getenv("ADMIN_USER_EMAIL", "admin@example.com")

    try:
        async with db_manager.async_session_maker() as session:
            # Check if admin user already exists
            result = await session.execute(select(User).where(User.id == admin_user_id))
            existing_user = result.scalar_one_or_none()

            if existing_user:
                logger.info(f"Admin user {admin_user_id} already exists")
                return

            # Create admin user
            admin_user = User(
                id=admin_user_id,
                email=admin_email,
                name="Administrator",
                role="admin"
            )

            session.add(admin_user)
            await session.commit()
            logger.info(f"Admin user {admin_user_id} created successfully")

    except Exception as e:
        logger.error(f"Failed to initialize admin user: {e}")
        raise