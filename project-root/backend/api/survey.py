from fastapi import APIRouter, Request

router = APIRouter()

@router.post("/survey")
async def submit_survey(request: Request):
    data = await request.json()

    return {
        "message": "survey stored",
        "data_received": data
    }