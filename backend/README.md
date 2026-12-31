# FastAPI website and API

FastAPI serves a plain HTML, CSS, and JavaScript website from `frontend`, plus its API. This starter
supports health, table sessions, and a sample menu. Data is kept in memory, so it resets when the
server restarts. Orders, staff login, billing, and persistence are not implemented yet.

## Run on Windows

From the repository root, create the virtual environment, install dependencies, and start the
website and API with one server:

```powershell
py -m venv .venv
.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.venv\Scripts\python.exe -m uvicorn main:app --reload --app-dir backend
```

The website is at `http://localhost:8000/t/demo`; interactive API docs are at
`http://localhost:8000/docs`. The demo table token is `demo`.
