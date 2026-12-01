# MarketAnalyserAI — React.js + FastAPI

An AI stock-market analyst. You ask questions in a chat; a LangChain agent in the backend calls
16 Yahoo Finance tools (prices, financials, holders, news, analyst ratings …) and streams the answer back.

```
MarketAnalyserAI/
├── backend/                 ← FastAPI (Python)
│   ├── app/
│   │   ├── main.py          API routes: /health, /api/chat (streaming)
│   │   ├── agent.py         LangChain agent + system prompt
│   │   ├── tools.py         16 Yahoo Finance tools
│   │   ├── config.py        settings read from .env
│   │   ├── schemas.py       request/response models
│   │   └── logger.py        logs → backend/logs/
│   ├── run.py               start script
│   ├── requirements.txt
│   └── .env.example         copy to .env and add your key
│
├── frontend/                ← React.js (Vite, plain JavaScript/JSX)
│   ├── src/
│   │   ├── main.jsx         entry point
│   │   ├── App.jsx          layout
│   │   ├── index.css        all styles (dark theme, mobile friendly)
│   │   ├── api/chat.js      calls to the backend (reads the stream)
│   │   ├── hooks/useChats.js  chat state + history saved in localStorage
│   │   ├── data/formOptions.js   dropdown lists (stocks, sectors, periods…) — edit to add more
│   │   ├── utils/buildPrompt.js  turns the form choices into a detailed question
│   │   └── components/      Sidebar, Welcome, AnalysisForm, FormModal, ChatWindow, Message, ChatInput
│   ├── public/          logo.svg (main logo), icon.png, apple-touch-icon.png
│   ├── vite.config.js       dev server on :5173, proxies /api → :8000
│   ├── package.json
│   └── .env.example
│
```

---

## 1. Requirements

| Tool | Version | Check with |
|---|---|---|
| Python | 3.10 or newer (3.11–3.13 recommended) | `python3 --version` |
| Node.js | 18 or newer (20+ recommended) | `node --version` |
| An LLM API key | OpenAI, or any OpenAI-compatible provider | — |

> The model must support **tool / function calling** (e.g. `gpt-4o-mini`, `gpt-4o`, `gpt-4.1-mini`,
> Groq `openai/gpt-oss-120b`).

---

## 2. Run the backend (Terminal 1)

```bash
cd backend

# create and activate a virtual environment
python3 -m venv .venv
source .venv/bin/activate          # macOS / Linux
# .venv\Scripts\activate           # Windows (PowerShell / CMD)

# install packages
pip install -r requirements.txt

# create your settings file
cp .env.example .env               # Windows: copy .env.example .env
```

Open `backend/.env` and set at least:

```env
OPENAI_API_KEY=sk-...your key...
OPENAI_MODEL=gpt-4o-mini
```

Start the server:

```bash
python run.py
# or:  uvicorn app.main:app --reload --port 8000
```

Check it works:

- http://localhost:8000/health → `{"status":"ok", "llm_configured": true, ...}`
- http://localhost:8000/docs → interactive API docs (Swagger), you can test `/api/chat` here

Leave this terminal running.

---

## 3. Run the frontend (Terminal 2)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser. The green dot at the bottom-left of the sidebar
shows that the frontend can reach the backend.

That's it! You don't have to type anything: on the start screen, use the **📋 Quick analysis** form.
Pick the market, what you want to know (overview, fundamentals, price trend, compare two stocks,
dividends, holders, analyst ratings, news, market or sector overview, stock ideas), the stock,
time period, your goal, risk appetite and answer style, then click **Get analysis**.
During a chat, the **📋** button beside the message box opens the same form.
You can still type your own questions in the box at any time.

To add more stocks or sectors to the dropdowns, edit `frontend/src/data/formOptions.js`.

---

## 4. How it works

1. The React app sends `POST /api/chat` with `{ "message": "...", "thread_id": "<chat id>" }`.
2. FastAPI passes the message to the LangChain agent. The agent decides which Yahoo Finance tools to call.
3. The answer streams back as **NDJSON** (one JSON object per line):
   ```json
   {"type": "tool",  "name": "get_company_info"}
   {"type": "token", "content": "HDFC Bank trades at "}
   {"type": "done"}
   ```
4. The frontend shows tool chips while data is fetched, renders the answer as Markdown (tables included),
   and saves your chats in the browser (localStorage).
5. The backend remembers each conversation by `thread_id` (in memory, so it resets when the server restarts).

### API reference

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Status, model name, whether the API key is set |
| POST | `/api/chat` | Body `{message, thread_id}` → streamed NDJSON answer |
| GET | `/docs` | Swagger UI |

---

## 5. Configuration (backend/.env)

| Variable | Default | Meaning |
|---|---|---|
| `OPENAI_API_KEY` | — | **Required.** Your LLM key |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model name |
| `OPENAI_BASE_URL` | empty | Use another OpenAI-compatible provider (Groq: `https://api.groq.com/openai/v1`, OpenRouter: `https://openrouter.ai/api/v1`) |
| `TEMPERATURE` | `0.2` | Creativity of answers |
| `PORT` | `8000` | Backend port |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Frontend URLs allowed to call the API (comma-separated) |
| `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` / `LANGFUSE_HOST` | empty | Optional tracing; disabled when empty |

Frontend (`frontend/.env`, optional): `VITE_API_URL` — leave empty locally (Vite proxies to :8000);
set it to your backend's public URL for production.

---

## 6. Production build / deployment

**Backend** (Render, Railway, a VPS …)

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port $PORT
```
Set the env variables from section 5 in your host's dashboard, and add your frontend URL to `CORS_ORIGINS`.
(On Render: *Root Directory* = `backend`.)

**Frontend** (Vercel, Netlify …)

```bash
cd frontend
npm install
VITE_API_URL=https://your-backend.onrender.com npm run build   # output in frontend/dist
```
On Vercel: *Root Directory* = `frontend`, framework *Vite*, env var `VITE_API_URL`.

---

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| Sidebar says **Backend offline** / "Could not reach the backend" | Start the backend (step 2) and make sure it's on port 8000 |
| Sidebar says **API key missing** | Put `OPENAI_API_KEY` in `backend/.env`, then restart the backend |
| `401` / `invalid_api_key` in the chat | Wrong key, or key doesn't match `OPENAI_BASE_URL` |
| "model does not support tools" | Choose a model with function-calling support |
| Tools return "Failed to retrieve …" | Yahoo Finance is rate-limiting you or the ticker is wrong; wait a minute and retry. Indian stocks need `.NS` (NSE) or `.BO` (BSE), e.g. `RELIANCE.NS` |
| CORS error in the browser console (production) | Add the frontend URL to `CORS_ORIGINS` |
| `python3: command not found` on Windows | Use `python` instead of `python3` |
| Port already in use | Backend: change `PORT` in `.env` (and the proxy target in `vite.config.js`). Frontend: `npm run dev -- --port 3000` |

Logs are written to `backend/logs/<date>.log`.

---

*MarketAnalyserAI provides information only, not financial advice.*

