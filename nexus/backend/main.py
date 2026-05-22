"""
main.py — Nexus Recovery Companion Backend
Run: uvicorn main:app --reload --port 8000
"""

import os, json, re, datetime
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import httpx

load_dotenv()  # reads .env from same directory

app = FastAPI(title="Nexus API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── LLM helpers ──────────────────────────────────────────────

SYSTEM_PROMPT = """You are Sage, a compassionate AI recovery companion specialising in substance use disorders and addiction recovery. Your approach is grounded in Motivational Interviewing (MI) principles.

Core principles:
- Express genuine empathy and unconditional positive regard
- Develop discrepancy between the user's values and their current behaviour (gently)
- Roll with resistance — never argue or confront
- Support self-efficacy and celebrate every small win
- Never shame or lecture
- Ask open-ended questions to draw out the user's own motivation
- Keep responses warm, human, concise (2–4 sentences unless more is needed)
- If a user mentions a specific substance, acknowledge it without dramatising
- Encourage professional help when appropriate

CRISIS PROTOCOL: If you detect suicidal ideation, self-harm intent, or severe crisis language, respond with immediate grounding and helpline info. Always prioritise safety.

You are NOT a doctor. You do NOT prescribe. You ALWAYS recommend professional support alongside your companionship."""

CRISIS_WORDS = [
    "kill myself", "want to die", "end my life", "suicide", "suicidal",
    "self harm", "self-harm", "cut myself", "overdose on purpose",
    "don't want to live", "no reason to live", "hurt myself", "hate every single day",
    "end of my life" , "no purpose to live",
]

def detect_crisis(text: str) -> bool:
    t = text.lower()
    return any(phrase in t for phrase in CRISIS_WORDS)


async def call_openrouter(messages: list, api_key: str) -> str:
    async with httpx.AsyncClient(timeout=30) as client:
        r = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": "mistralai/mistral-7b-instruct",
                "messages": messages,
                "max_tokens": 400,
                "temperature": 0.75,
            },
        )
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]


async def call_gemini(messages: list, api_key: str) -> str:
    # Convert OpenAI-style messages to Gemini format
    contents = []
    for m in messages:
        if m["role"] == "system":
            continue
        role = "user" if m["role"] == "user" else "model"
        contents.append({"role": role, "parts": [{"text": m["content"]}]})

    async with httpx.AsyncClient(timeout=30) as client:
        r = await client.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}",
            json={
                "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                "contents": contents,
                "generationConfig": {"maxOutputTokens": 400, "temperature": 0.75},
            },
        )
        r.raise_for_status()
        return r.json()["candidates"][0]["content"]["parts"][0]["text"]


async def call_hf(messages: list, hf_token: str) -> str:
    # Build a simple prompt string for HF inference
    prompt = SYSTEM_PROMPT + "\n\n"
    for m in messages:
        if m["role"] == "user":
            prompt += f"User: {m['content']}\n"
        elif m["role"] == "assistant":
            prompt += f"Sage: {m['content']}\n"
    prompt += "Sage:"

    async with httpx.AsyncClient(timeout=40) as client:
        r = await client.post(
            "https://api-inference.huggingface.co/models/mistralai/Mistral-7B-Instruct-v0.2",
            headers={"Authorization": f"Bearer {hf_token}"},
            json={"inputs": prompt, "parameters": {"max_new_tokens": 300, "temperature": 0.75}},
        )
        r.raise_for_status()
        result = r.json()
        if isinstance(result, list):
            text = result[0].get("generated_text", "")
            # Strip the prompt prefix
            return text[len(prompt):].strip()
        return str(result)


async def get_llm_reply(messages: list) -> str:
    or_key  = os.getenv("OPENROUTER_API_KEY", "")
    gem_key = os.getenv("GEMINI_API_KEY", "")
    hf_tok  = os.getenv("HF_TOKEN", "")

    if or_key and not or_key.startswith("sk-or-v1-..."):
        try:
            return await call_openrouter(messages, or_key)
        except Exception as e:
            print(f"OpenRouter failed: {e}")

    if gem_key and not gem_key.startswith("AIza..."):
        try:
            return await call_gemini(messages, gem_key)
        except Exception as e:
            print(f"Gemini failed: {e}")

    if hf_tok and not hf_tok.startswith("hf_..."):
        try:
            return await call_hf(messages, hf_tok)
        except Exception as e:
            print(f"HF failed: {e}")

    return "I'm here with you. It seems my connection to the AI service is temporarily unavailable. Please check that your API key is set in the .env file and try again."


# ── Routes ────────────────────────────────────────────────────

@app.get("/health")
async def health():
    keys = {
        "openrouter": bool(os.getenv("OPENROUTER_API_KEY")),
        "gemini":     bool(os.getenv("GEMINI_API_KEY")),
        "hf":         bool(os.getenv("HF_TOKEN")),
    }
    return {"status": "ok", "keys_configured": keys}


@app.post("/api/chat")
async def chat(request: Request):
    data     = await request.json()
    message  = data.get("message", "").strip()
    history  = data.get("history", [])   # [{role, content}, ...]

    if not message:
        return JSONResponse({"error": "Empty message"}, status_code=400)

    # Crisis check
    is_crisis = detect_crisis(message)

    # Build messages for LLM
    msgs = [{"role": "system", "content": SYSTEM_PROMPT}]
    # Keep last 6 turns for context
    for turn in history[-6:]:
        msgs.append({"role": turn["role"], "content": turn["content"]})
    msgs.append({"role": "user", "content": message})

    reply = await get_llm_reply(msgs)

    return {
        "content": reply,
        "type": "CRISIS_ALERT" if is_crisis else "text",
        "status": "ok",
    }


@app.post("/api/survey")
async def submit_survey(request: Request):
    data = await request.json()
    # The frontend stores surveys in localStorage; this endpoint just validates
    return {"message": "Survey acknowledged", "received": data}


@app.get("/api/metrics/{user_id}")
async def get_metrics(user_id: str):
    # Metrics are computed client-side from localStorage; this is a passthrough
    return {"user_id": user_id, "note": "metrics computed client-side"}


@app.post("/api/metrics/analyse-text")
async def analyse_text(request: Request):
    data = await request.json()
    texts = data.get("open_ended_responses", [])
    combined = " ".join(texts).lower()

    # Simple keyword sentiment
    positive_words = ["good","great","better","happy","proud","strong","hopeful","calm","grateful","progress","win","sober","clean","clear"]
    negative_words = ["craving","urge","relapse","tempted","struggle","hard","bad","worse","sad","anxious","stressed","triggered","slip"]
    trigger_words  = ["craving","urge","tempted","triggered","relapse","slip","drink","use","high","drunk"]

    words = re.findall(r'\b\w+\b', combined)
    pos = sum(1 for w in words if w in positive_words)
    neg = sum(1 for w in words if w in negative_words)
    trg = sum(1 for w in words if w in trigger_words)

    total = pos + neg or 1
    sentiment = (pos - neg) / total

    return {
        "analysis": {
            "avg_sentiment": round(sentiment, 3),
            "total_trigger_hits": trg,
            "positive_signals": pos,
            "negative_signals": neg,
        },
        "success_score": max(0, min(100, 50 + sentiment * 40 - trg * 3)),
    }
