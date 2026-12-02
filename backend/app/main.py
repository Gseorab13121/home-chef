from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import crud
from .config import settings
from .database import Base, engine, SessionLocal
from .routers import auth as auth_router
from .routers import recipes as recipes_router
from .routers import admin as admin_router

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Home Chef API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def create_default_admin() -> None:
    db = SessionLocal()
    try:
        if not crud.get_user_by_email(db, settings.ADMIN_EMAIL):
            crud.create_user(
                db,
                settings.ADMIN_EMAIL,
                settings.ADMIN_PASSWORD,
                role="admin",
            )
    finally:
        db.close()


@app.get("/health")
def health():
    return {"status": "ok"}


app.include_router(auth_router.router, prefix="/auth", tags=["auth"])
app.include_router(recipes_router.router, prefix="/recipes", tags=["recipes"])
app.include_router(admin_router.router, prefix="/admin", tags=["admin"])
