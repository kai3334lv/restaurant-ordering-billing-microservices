# Restaurant ordering app

FastAPI serves the API and a plain HTML, CSS, and JavaScript website. No React or frontend build
step is needed.

## Run the website and API

From the project root, start the single FastAPI server:

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --app-dir backend
```

Open `http://localhost:8000/t/demo`. The API docs are at `http://localhost:8000/docs`. The starter
currently serves health, a demo table session, and the sample menu; ordering, billing, staff access,
and persistent storage are not implemented yet.
