"""Quick Note Application — Python Flask & SQLite Backend.

Provides a minimal REST API and serves the single-page Quick Note UI:
    GET  /       Render the one-page web interface.
    GET  /notes  Return all saved notes as JSON (newest first).
    POST /notes  Validate and persist a new note in SQLite.
"""

from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, render_template, request
from werkzeug.exceptions import HTTPException

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "notes.db"
MAX_NOTE_LENGTH = 2000


def create_app(db_path: str | os.PathLike[str] | None = None) -> Flask:
    """Create and configure the Flask application instance."""
    app = Flask(
        __name__,
        template_folder=str(BASE_DIR / "templates"),
        static_folder=str(BASE_DIR / "static"),
    )

    resolved_db = Path(db_path or os.environ.get("NOTES_DB_PATH") or DEFAULT_DB_PATH)
    app.config["DATABASE"] = str(resolved_db)
    app.config["MAX_CONTENT_LENGTH"] = 64 * 1024  # 64 KB request limit

    init_db(app.config["DATABASE"])

    @app.after_request
    def apply_security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/notes")
    def get_notes():
        """Return all notes ordered from newest to oldest."""
        conn = get_connection(app.config["DATABASE"])
        try:
            rows = conn.execute(
                """
                SELECT id, text, created_at
                FROM notes
                ORDER BY id DESC
                """
            ).fetchall()
        finally:
            conn.close()

        notes = [row_to_dict(row) for row in rows]
        return jsonify(notes), 200

    @app.post("/notes")
    def create_note():
        """Validate and save a new note into SQLite."""
        payload: dict[str, Any] | None = request.get_json(silent=True)

        if not isinstance(payload, dict):
            return (
                jsonify({"error": "Request body must be valid JSON with a 'text' field."}),
                400,
            )

        raw_text = payload.get("text")
        if not isinstance(raw_text, str):
            return jsonify({"error": "Note text must be a string."}), 400

        cleaned_text = raw_text.strip()
        if not cleaned_text:
            return jsonify({"error": "Note text cannot be empty."}), 400

        if len(cleaned_text) > MAX_NOTE_LENGTH:
            return (
                jsonify(
                    {
                        "error": f"Note text must be {MAX_NOTE_LENGTH} characters or fewer."
                    }
                ),
                400,
            )

        created_at = datetime.now(timezone.utc).isoformat(timespec="seconds").replace(
            "+00:00", "Z"
        )

        conn = get_connection(app.config["DATABASE"])
        try:
            cursor = conn.execute(
                """
                INSERT INTO notes (text, created_at)
                VALUES (?, ?)
                """,
                (cleaned_text, created_at),
            )
            conn.commit()
            note_id = cursor.lastrowid
        finally:
            conn.close()

        created_note = {
            "id": note_id,
            "text": cleaned_text,
            "created_at": created_at,
        }
        return jsonify(created_note), 201

    @app.errorhandler(HTTPException)
    def handle_http_exception(exc: HTTPException):
        if request.path.startswith("/notes"):
            return jsonify({"error": exc.description}), exc.code
        return exc

    @app.errorhandler(sqlite3.Error)
    def handle_db_exception(_exc: sqlite3.Error):
        return jsonify({"error": "A database error occurred. Please try again."}), 500

    return app


def get_connection(db_path: str) -> sqlite3.Connection:
    """Open a SQLite connection configured to return dictionary-like rows."""
    conn = sqlite3.connect(db_path, timeout=10.0)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: str) -> None:
    """Create the SQLite database file and notes table if they do not exist."""
    db_file = Path(db_path)
    db_file.parent.mkdir(parents=True, exist_ok=True)

    conn = get_connection(db_path)
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text TEXT NOT NULL CHECK(length(trim(text)) > 0),
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    """Serialize a SQLite note row into a JSON-friendly dictionary."""
    return {
        "id": row["id"],
        "text": row["text"],
        "created_at": row["created_at"],
    }


app = create_app()


if __name__ == "__main__":
    host = os.environ.get("FLASK_HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5000"))
    debug = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    app.run(host=host, port=port, debug=debug)
