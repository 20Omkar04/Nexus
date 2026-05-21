from fastapi import APIRouter

router = APIRouter()

@router.get("/me")
async def get_user():
    return {
        "user": "demo_user",
        "status": "authenticated"
    }