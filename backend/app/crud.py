from typing import Optional, List
import json

from sqlalchemy.orm import Session

from . import models
from .auth import hash_password


def get_user_by_email(db: Session, email: str) -> Optional[models.User]:
    return db.query(models.User).filter(models.User.email == email).first()


def get_user_by_id(db: Session, user_id: int) -> Optional[models.User]:
    return db.query(models.User).filter(models.User.id == user_id).first()


def create_user(db: Session, email: str, password: str, role: str = "user") -> models.User:
    user = models.User(
        email=email,
        hashed_password=hash_password(password),
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def save_recipe(db: Session, user_id: int, ingredients: str, recipes: list) -> models.Recipe:
    row = models.Recipe(
        user_id=user_id,
        ingredients=ingredients,
        result_json=json.dumps(recipes, ensure_ascii=False),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_recipes_by_user(db: Session, user_id: int) -> List[models.Recipe]:
    return (
        db.query(models.Recipe)
        .filter(models.Recipe.user_id == user_id)
        .order_by(models.Recipe.created_at.desc())
        .all()
    )


def get_all_recipes(db: Session) -> List[models.Recipe]:
    return db.query(models.Recipe).order_by(models.Recipe.created_at.desc()).all()


def get_all_users(db: Session) -> List[models.User]:
    return db.query(models.User).order_by(models.User.created_at.asc()).all()


def toggle_user_active(db: Session, user_id: int) -> Optional[models.User]:
    user = get_user_by_id(db, user_id)
    if user is None:
        return None
    user.is_active = not user.is_active
    db.commit()
    db.refresh(user)
    return user
