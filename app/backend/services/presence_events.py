import logging
from typing import Optional, Dict, Any, List

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from models.presence_events import Presence_events

logger = logging.getLogger(__name__)


# ------------------ Service Layer ------------------
class Presence_eventsService:
    """Service layer for Presence_events operations"""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, data: Dict[str, Any], user_id: Optional[str] = None) -> Optional[Presence_events]:
        """Create a new presence_events"""
        try:
            if user_id:
                data['user_id'] = user_id
            obj = Presence_events(**data)
            self.db.add(obj)
            await self.db.commit()
            await self.db.refresh(obj)
            logger.info(f"Created presence_events with id: {obj.id}")
            return obj
        except Exception as e:
            await self.db.rollback()
            logger.error(f"Error creating presence_events: {str(e)}")
            raise

    async def check_ownership(self, obj_id: int, user_id: str) -> bool:
        """Check if user owns this record"""
        try:
            obj = await self.get_by_id(obj_id, user_id=user_id)
            return obj is not None
        except Exception as e:
            logger.error(f"Error checking ownership for presence_events {obj_id}: {str(e)}")
            return False

    async def get_by_id(self, obj_id: int, user_id: Optional[str] = None) -> Optional[Presence_events]:
        """Get presence_events by ID (user can only see their own records)"""
        try:
            query = select(Presence_events).where(Presence_events.id == obj_id)
            if user_id:
                query = query.where(Presence_events.user_id == user_id)
            result = await self.db.execute(query)
            return result.scalar_one_or_none()
        except Exception as e:
            logger.error(f"Error fetching presence_events {obj_id}: {str(e)}")
            raise

    async def get_list(
        self, 
        skip: int = 0, 
        limit: int = 20, 
        user_id: Optional[str] = None,
        query_dict: Optional[Dict[str, Any]] = None,
        sort: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Get paginated list of presence_eventss (user can only see their own records)"""
        try:
            query = select(Presence_events)
            count_query = select(func.count(Presence_events.id))
            
            if user_id:
                query = query.where(Presence_events.user_id == user_id)
                count_query = count_query.where(Presence_events.user_id == user_id)
            
            if query_dict:
                for field, value in query_dict.items():
                    if hasattr(Presence_events, field):
                        query = query.where(getattr(Presence_events, field) == value)
                        count_query = count_query.where(getattr(Presence_events, field) == value)
            
            count_result = await self.db.execute(count_query)
            total = count_result.scalar()

            if sort:
                if sort.startswith('-'):
                    field_name = sort[1:]
                    if hasattr(Presence_events, field_name):
                        query = query.order_by(getattr(Presence_events, field_name).desc())
                else:
                    if hasattr(Presence_events, sort):
                        query = query.order_by(getattr(Presence_events, sort))
            else:
                query = query.order_by(Presence_events.id.desc())

            result = await self.db.execute(query.offset(skip).limit(limit))
            items = result.scalars().all()

            return {
                "items": items,
                "total": total,
                "skip": skip,
                "limit": limit,
            }
        except Exception as e:
            logger.error(f"Error fetching presence_events list: {str(e)}")
            raise

    async def update(self, obj_id: int, update_data: Dict[str, Any], user_id: Optional[str] = None) -> Optional[Presence_events]:
        """Update presence_events (requires ownership)"""
        try:
            obj = await self.get_by_id(obj_id, user_id=user_id)
            if not obj:
                logger.warning(f"Presence_events {obj_id} not found for update")
                return None
            for key, value in update_data.items():
                if hasattr(obj, key) and key != 'user_id':
                    setattr(obj, key, value)

            await self.db.commit()
            await self.db.refresh(obj)
            logger.info(f"Updated presence_events {obj_id}")
            return obj
        except Exception as e:
            await self.db.rollback()
            logger.error(f"Error updating presence_events {obj_id}: {str(e)}")
            raise

    async def delete(self, obj_id: int, user_id: Optional[str] = None) -> bool:
        """Delete presence_events (requires ownership)"""
        try:
            obj = await self.get_by_id(obj_id, user_id=user_id)
            if not obj:
                logger.warning(f"Presence_events {obj_id} not found for deletion")
                return False
            await self.db.delete(obj)
            await self.db.commit()
            logger.info(f"Deleted presence_events {obj_id}")
            return True
        except Exception as e:
            await self.db.rollback()
            logger.error(f"Error deleting presence_events {obj_id}: {str(e)}")
            raise

    async def get_by_field(self, field_name: str, field_value: Any) -> Optional[Presence_events]:
        """Get presence_events by any field"""
        try:
            if not hasattr(Presence_events, field_name):
                raise ValueError(f"Field {field_name} does not exist on Presence_events")
            result = await self.db.execute(
                select(Presence_events).where(getattr(Presence_events, field_name) == field_value)
            )
            return result.scalar_one_or_none()
        except Exception as e:
            logger.error(f"Error fetching presence_events by {field_name}: {str(e)}")
            raise

    async def list_by_field(
        self, field_name: str, field_value: Any, skip: int = 0, limit: int = 20
    ) -> List[Presence_events]:
        """Get list of presence_eventss filtered by field"""
        try:
            if not hasattr(Presence_events, field_name):
                raise ValueError(f"Field {field_name} does not exist on Presence_events")
            result = await self.db.execute(
                select(Presence_events)
                .where(getattr(Presence_events, field_name) == field_value)
                .offset(skip)
                .limit(limit)
                .order_by(Presence_events.id.desc())
            )
            return result.scalars().all()
        except Exception as e:
            logger.error(f"Error fetching presence_eventss by {field_name}: {str(e)}")
            raise