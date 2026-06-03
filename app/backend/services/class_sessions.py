import logging
from typing import Optional, Dict, Any, List

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from models.class_sessions import Class_sessions

logger = logging.getLogger(__name__)


# ------------------ Service Layer ------------------
class ClassSessionsService:
    """Service layer for Class_sessions operations.

    Ensures video_url is always stored as a string or None.
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    # ------------------ Helper ------------------
    @staticmethod
    def normalize_video_url(video_url: Optional[Any]) -> Optional[str]:
        """Convert video_url safely to string or None."""
        if video_url in [None, ""]:
            return None
        return str(video_url)

    # ------------------ Create ------------------
    async def create(
        self,
        data: Dict[str, Any],
        user_id: Optional[str] = None
    ) -> Optional[Class_sessions]:
        try:
            data = dict(data)

            if user_id:
                data["user_id"] = user_id

            if "video_url" in data:
                data["video_url"] = self.normalize_video_url(data.get("video_url"))

            obj = Class_sessions(**data)
            self.db.add(obj)

            await self.db.commit()
            await self.db.refresh(obj)

            logger.info(f"Created class_sessions with id: {obj.id}")
            return obj

        except Exception as e:
            await self.db.rollback()
            logger.error(f"Error creating class_sessions: {str(e)}")
            raise

    # ------------------ Read ------------------
    async def get_by_id(
        self,
        obj_id: int,
        user_id: Optional[str] = None
    ) -> Optional[Class_sessions]:
        try:
            query = select(Class_sessions).where(Class_sessions.id == obj_id)

            if user_id:
                query = query.where(Class_sessions.user_id == user_id)

            result = await self.db.execute(query)
            return result.scalar_one_or_none()

        except Exception as e:
            logger.error(f"Error fetching class_sessions {obj_id}: {str(e)}")
            raise

    async def check_ownership(self, obj_id: int, user_id: str) -> bool:
        try:
            obj = await self.get_by_id(obj_id, user_id)
            return obj is not None
        except Exception as e:
            logger.error(f"Ownership check failed for {obj_id}: {str(e)}")
            return False

    async def get_list(
        self,
        skip: int = 0,
        limit: int = 20,
        user_id: Optional[str] = None,
        query_dict: Optional[Dict[str, Any]] = None,
        sort: Optional[str] = None,
    ) -> Dict[str, Any]:
        try:
            query = select(Class_sessions)
            count_query = select(func.count(Class_sessions.id))

            # Filter by user
            if user_id:
                query = query.where(Class_sessions.user_id == user_id)
                count_query = count_query.where(Class_sessions.user_id == user_id)

            # Dynamic filters
            if query_dict:
                for field, value in query_dict.items():
                    if hasattr(Class_sessions, field):
                        query = query.where(getattr(Class_sessions, field) == value)
                        count_query = count_query.where(getattr(Class_sessions, field) == value)

            # Count
            total = (await self.db.execute(count_query)).scalar()

            # Sorting
            if sort:
                desc = sort.startswith("-")
                field_name = sort[1:] if desc else sort

                if hasattr(Class_sessions, field_name):
                    column = getattr(Class_sessions, field_name)
                    query = query.order_by(column.desc() if desc else column)
            else:
                query = query.order_by(Class_sessions.id.desc())

            # Pagination
            result = await self.db.execute(query.offset(skip).limit(limit))
            items = result.scalars().all()

            return {
                "items": items,
                "total": total,
                "skip": skip,
                "limit": limit,
            }

        except Exception as e:
            logger.error(f"Error fetching class_sessions list: {str(e)}")
            raise

    # ------------------ Update ------------------
    async def update(
        self,
        obj_id: int,
        update_data: Dict[str, Any],
        user_id: Optional[str] = None
    ) -> Optional[Class_sessions]:
        try:
            obj = await self.get_by_id(obj_id, user_id)

            if not obj:
                logger.warning(f"class_sessions {obj_id} not found")
                return None

            update_data = dict(update_data)

            if "video_url" in update_data:
                update_data["video_url"] = self.normalize_video_url(
                    update_data.get("video_url")
                )

            for key, value in update_data.items():
                if hasattr(obj, key) and key != "user_id":
                    setattr(obj, key, value)

            await self.db.commit()
            await self.db.refresh(obj)

            logger.info(f"Updated class_sessions {obj_id}")
            return obj

        except Exception as e:
            await self.db.rollback()
            logger.error(f"Error updating class_sessions {obj_id}: {str(e)}")
            raise

    # ------------------ Delete ------------------
    async def delete(
        self,
        obj_id: int,
        user_id: Optional[str] = None
    ) -> bool:
        try:
            obj = await self.get_by_id(obj_id, user_id)

            if not obj:
                logger.warning(f"class_sessions {obj_id} not found")
                return False

            await self.db.delete(obj)
            await self.db.commit()

            logger.info(f"Deleted class_sessions {obj_id}")
            return True

        except Exception as e:
            await self.db.rollback()
            logger.error(f"Error deleting class_sessions {obj_id}: {str(e)}")
            raise

    # ------------------ Generic Queries ------------------
    async def get_by_field(
        self,
        field_name: str,
        field_value: Any
    ) -> Optional[Class_sessions]:
        try:
            if not hasattr(Class_sessions, field_name):
                raise ValueError(f"Field {field_name} does not exist")

            result = await self.db.execute(
                select(Class_sessions).where(
                    getattr(Class_sessions, field_name) == field_value
                )
            )
            return result.scalar_one_or_none()

        except Exception as e:
            logger.error(f"Error fetching by {field_name}: {str(e)}")
            raise

    async def list_by_field(
        self,
        field_name: str,
        field_value: Any,
        skip: int = 0,
        limit: int = 20
    ) -> List[Class_sessions]:
        try:
            if not hasattr(Class_sessions, field_name):
                raise ValueError(f"Field {field_name} does not exist")

            result = await self.db.execute(
                select(Class_sessions)
                .where(getattr(Class_sessions, field_name) == field_value)
                .order_by(Class_sessions.id.desc())
                .offset(skip)
                .limit(limit)
            )

            return result.scalars().all()

        except Exception as e:
            logger.error(f"Error listing by {field_name}: {str(e)}")
            raise