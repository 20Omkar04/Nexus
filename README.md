# Nexus — Recovery Companion

A private, compassionate AI recovery companion. No accounts, no cloud auth — everything stays in your browser.

## Project Structure

```
nexus/
  frontend/
    index.html       ← Landing + login (just your first name)
    dashboard.html   ← Chat with Sage + Daily Check-in
    insights.html    ← Weekly metrics, Success Score, Reflection Analysis
  backend/
    main.py          ← FastAPI server (chat, metrics analysis)
    .env.example     ← Copy to .env and add your API key
    requirements.txt
```

## Quick Start

### 1 — Backend

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Set up your API key (at least one required)
cp .env.example .env
# Edit .env and add your OPENROUTER_API_KEY (free credits at openrouter.ai)

# Run the server
uvicorn main:app --reload --port 8000
```

### 2 — Frontend

Open `frontend/index.html` in your browser.  
Or serve it with any static server:

```bash
cd frontend
python -m http.server 3000
# Open http://localhost:3000
```

### 3 — Get an API key (free)

**OpenRouter** (recommended): https://openrouter.ai/keys  
Free credits included. Uses `mistralai/mistral-7b-instruct`.

**Google Gemini** (free tier): https://aistudio.google.com/app/apikey  
**HuggingFace** (free): https://huggingface.co/settings/tokens

---

## Features

- **Chat with Sage** — AI therapist using Motivational Interviewing for addiction recovery
- **Daily Check-in** — Emoji scale (1–5) for mood, cravings, confidence
- **Weekly Insights** — Success Score (0–100), Trigger Velocity, Intervention Efficacy, Active Days
- **Reflection Analysis** — Local keyword pattern analysis on your written reflections
- **Crisis Detection** — Detects distress, shows box breathing, global crisis hotlines, and your calming video
- **Privacy-first** — All check-in data stored in localStorage; no external database needed