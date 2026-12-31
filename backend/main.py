"""FastAPI app serving the restaurant website and its API."""

from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

app = FastAPI(title="Restaurant Ordering API", version="0.1.0")
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

TABLES = {"demo": "Table 1"}
SESSIONS: dict[str, str] = {}
MENU = {
    "categories": [{"id": "mains", "name": "Main courses"}, {"id": "drinks", "name": "Drinks"}],
    "items": [
        {"id": "paneer", "categoryId": "mains", "name": "Paneer tikka bowl", "description": "Charred paneer, rice and fresh herbs.", "price": 24900, "diet": "VEG", "dietaryTags": [], "available": True, "featured": True, "popular": True, "optionGroups": []},
        {"id": "lemonade", "categoryId": "drinks", "name": "Fresh lime soda", "description": "Sweet or salted.", "price": 8000, "diet": "VEG", "dietaryTags": [], "available": True, "featured": False, "popular": True, "optionGroups": []},
    ],
}


class TableSessionRequest(BaseModel):
    tableToken: str


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/v1/public/table-sessions")
def create_table_session(request: TableSessionRequest):
    if request.tableToken not in TABLES:
        raise HTTPException(status_code=404, detail={"error": {"code": "TABLE_CODE_INVALID", "message": "Unknown table code"}})
    session_id = SESSIONS.setdefault(request.tableToken, str(uuid4()))
    return {
        "sessionId": session_id,
        "expiresAt": (datetime.now(timezone.utc) + timedelta(hours=12)).isoformat(),
        "table": {"label": TABLES[request.tableToken]},
        "restaurant": {
            "name": "Sample Restaurant", "logoUrl": None, "coverImageUrl": None,
            "description": "Fresh food, made to order.", "address": None, "openingHours": None,
            "currency": "INR", "acceptingOrders": True, "instagramUrl": None, "googleReviewUrl": None,
        },
        "paymentMethods": ["CASH"],
        "limits": {"maxQuantity": 20, "maxNoteLength": 120, "maxInstructionsLength": 300},
    }


@app.get("/api/v1/public/table-sessions/{session_id}/menu")
def get_menu(session_id: str):
    if session_id not in SESSIONS.values():
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Session not found"}})
    return MENU


def frontend_file(path: str) -> FileResponse:
    """Serve frontend files, or index.html for client-side routes."""
    root = FRONTEND_DIR.resolve()
    index = root / "index.html"
    if path == "api" or path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found")

    requested = (root / path).resolve()
    if requested != root and root not in requested.parents:
        raise HTTPException(status_code=404, detail="Not found")
    if requested.is_file():
        return FileResponse(requested)
    if index.is_file():
        return FileResponse(index)
    raise HTTPException(status_code=503, detail="Frontend files not found in the frontend folder")


@app.get("/", include_in_schema=False)
def frontend_home():
    return frontend_file("")


@app.get("/{path:path}", include_in_schema=False)
def frontend_routes(path: str):
    return frontend_file(path)
