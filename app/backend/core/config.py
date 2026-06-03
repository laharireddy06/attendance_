import logging
import os
from typing import Any

from pydantic_settings import BaseSettings

logger = logging.getLogger(__name__)


class Settings(BaseSettings):
    # =========================
    # Application
    # =========================
    app_name: str = "FastAPI Modular Template"
    debug: bool = False
    version: str = "1.0.0"

    # =========================
    # Database
    # =========================
    database_url: str = "sqlite+aiosqlite:///./attendance.db"

    # =========================
    # Server
    # =========================
    host: str = "0.0.0.0"
    port: int = 8001

    # =========================
    # AWS Lambda
    # =========================
    is_lambda: bool = False
    lambda_function_name: str = "fastapi-backend"
    aws_region: str = "us-east-1"

    # =========================
    # JWT (NEW)
    # =========================
    jwt_secret_key: str = "supersecretkey"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60

    # =========================
    # OIDC (NEW - FIXES YOUR ERROR)
    # =========================
    oidc_client_id: str = ""
    oidc_client_secret: str = ""
    oidc_authorization_endpoint: str = ""
    oidc_token_endpoint: str = ""
    oidc_userinfo_endpoint: str = ""

    # =========================
    # ADMIN USER (NEW)
    # =========================
    admin_user_id: str = ""
    admin_user_email: str = ""

    @property
    def backend_url(self) -> str:
        if self.is_lambda:
            return os.environ.get(
                "PYTHON_BACKEND_URL",
                f"https://{self.lambda_function_name}.execute-api.{self.aws_region}.amazonaws.com",
            )
        else:
            display_host = "127.0.0.1" if self.host == "0.0.0.0" else self.host
            return os.environ.get("PYTHON_BACKEND_URL", f"http://{display_host}:{self.port}")

    class Config:
        env_file = ".env"
        case_sensitive = False
        extra = "ignore"

    # ✅ SAFER dynamic fallback (no crash)
    def __getattr__(self, name: str) -> Any:
        env_var_name = name.upper()

        if env_var_name in os.environ:
            value = os.environ[env_var_name]
            self.__dict__[name] = value
            logger.debug(f"Loaded {name} from ENV ({env_var_name})")
            return value

        # ✅ instead of crashing → return None
        logger.warning(f"{name} not found in settings or environment")
        return None


# Global settings instance
settings = Settings()