from fastapi import APIRouter

router = APIRouter()

@router.get("/metrics")
async def get_metrics():
    return {
        "trigger_velocity": 0,
        "intervention_efficacy": 0,
        "success_score": 0
    }