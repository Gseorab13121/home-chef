import json
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import crud, schemas
from ..auth import get_current_admin
from ..database import get_db
from ..models import User

router = APIRouter()


@router.get("/users", response_model=List[schemas.UserOut])
def list_users(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    return crud.get_all_users(db)


@router.patch("/users/{user_id}/toggle", response_model=schemas.ToggleResponse)
def toggle_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Нельзя заблокировать самого себя")
    user = crud.toggle_user_active(db, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    return {"id": user.id, "is_active": user.is_active}


@router.get("/recipes", response_model=List[schemas.AdminRecipeResponse])
def all_recipes(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    rows = crud.get_all_recipes(db)
    result = []
    for r in rows:
        try:
            recipes = json.loads(r.result_json)
        except Exception:
            recipes = []
        result.append(
            {
                "id": r.id,
                "user_id": r.user_id,
                "user_email": r.user.email if r.user else "—",
                "ingredients": r.ingredients,
                "recipes": recipes,
                "created_at": r.created_at,
            }
        )
    return result
