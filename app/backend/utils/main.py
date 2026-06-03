import importlib
import logging
import os
import pkgutil
import traceback
from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.routing import APIRouter

from services.database import initialize_database, close_database
from services.mock_data import initialize_mock_data


# =========================
# LOGGING SETUP
# =========================
def setup_logging():
    if os.environ.get("IS_LAMBDA") == "true":
        return

    log_dir = "logs"
    os.makedirs(log_dir, exist_ok=True)

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    log_file = f"{log_dir}/app_{timestamp}.log"

    logging.basicConfig(
        level=logging.DEBUG,
        format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
        handlers=[
            logging.FileHandler(log_file, encoding="utf-8"),
            logging.StreamHandler(),
        ],
    )

    logging.getLogger("uvicorn").setLevel(logging.DEBUG)
    logging.getLogger("fastapi").setLevel(logging.DEBUG)

    logging.getLogger(__name__).info("=== Logging system initialized ===")


# =========================
# LIFESPAN
# =========================
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger = logging.getLogger(__name__)
    logger.info("=== Startup initiated ===")

    await initialize_database()
    await initialize_mock_data()

    logger.info("=== Startup completed ===")

    yield

    await close_database()
    logger.info("=== Shutdown completed ===")


# =========================
# FASTAPI APP (ONLY ONCE)
# =========================
app = FastAPI(
    title="FastAPI Modular Template",
    description="A modular FastAPI backend",
    version="1.0.0",
    lifespan=lifespan,
)


# =========================
# CORS MIDDLEWARE
# =========================
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=".*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)


# =========================
# AUTO ROUTER LOADER
# =========================
def include_routers_from_package(app: FastAPI, package_name: str = "routers"):
    logger = logging.getLogger(__name__)

    try:
        pkg = importlib.import_module(package_name)
    except Exception as exc:
        logger.error(f"Cannot load routers package: {exc}")
        return

    for _, module_name, _ in pkgutil.walk_packages(pkg.__path__, pkg.__name__ + "."):
        try:
            module = importlib.import_module(module_name)
        except Exception as exc:
            logger.warning(f"Failed import: {module_name} -> {exc}")
            continue

        if hasattr(module, "router"):
            router = getattr(module, "router")

            if isinstance(router, APIRouter):
                app.include_router(router)
                logger.info(f"Included router: {module_name}")


# =========================
# INIT
# =========================
setup_logging()
include_routers_from_package(app, "routers")


# =========================
# GLOBAL ERROR HANDLER
# =========================
@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        raise exc

    logger = logging.getLogger(__name__)
    logger.error(f"{exc}\n{traceback.format_exc()}")

    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal Server Error"},
    )


# =========================
# ROOT ROUTES
# =========================
@app.get("/")
def root():
    return {"message": "FastAPI Modular Template is running 🚀"}


@app.get("/health")
def health():
    return {"status": "healthy"}