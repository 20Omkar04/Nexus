from fastapi import APIRouter, Request

router = APIRouter()

@router.post("/chat")
async def chat(request: Request):
    data = await request.json()
    message = data.get("message", "")

    return {
        "response": f"Received: {message}",
        "status": "ok"
    }