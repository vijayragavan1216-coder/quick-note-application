# Quick Note Application

A clean, modern one-page Quick Note application built with **Python Flask**, **SQLite**, **HTML**, **CSS**, and **JavaScript**. Notes are created and retrieved asynchronously using the browser `fetch()` API without reloading the page, displayed newest first, and persisted across server restarts in a local SQLite database.

## Features

- **Persistent SQLite Storage** — Automatically creates a `notes.db` database file and `notes` table (`id`, `text`, `created_at`) on startup.
- **REST API** — Exposes `POST /notes` to save notes and `GET /notes` to return all notes as JSON ordered newest first.
- **Server-Side Validation** — Rejects empty, whitespace-only, non-string, malformed JSON, and oversized (> 2000 character) notes with HTTP `400` and a clear JSON error message.
- **No-Reload Frontend** — Uses vanilla JavaScript `fetch()` to load and save notes instantly without refreshing the page.
- **Clean, Responsive UI** — Two-column desktop workspace that adapts cleanly to tablet and mobile screens, with live filtering, character counter, `Ctrl+Enter` / `Cmd+Enter` save shortcut, loading skeletons, and clear empty/error states.
- **Safe by Default** — Parameterized SQL queries prevent SQL injection, and safe DOM rendering (`textContent`) prevents XSS.

## Tech Stack

- **Backend:** Python 3.10+, Flask 3.1.0
- **Database:** SQLite 3 (via Python's built-in `sqlite3` module)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`fetch()`)

## Project Structure

```text
quick-note-app/
├── app.py                 # Flask server, REST API routes, and SQLite persistence
├── requirements.txt       # Python dependencies
├── README.md              # Project documentation and setup instructions
├── .gitignore             # Excludes local DB, virtualenvs, and Python cache files
├── templates/
│   └── index.html         # One-page HTML template served by Flask
└── static/
    ├── style.css          # Modern responsive styling
    └── script.js          # Fetch API logic, filtering, and safe DOM rendering
```

> `notes.db` is created automatically the first time you run `app.py` and is ignored by Git so personal test notes are not committed to the repository.

## Prerequisites

- **Python 3.10 or higher** (`python3 --version` or `python --version`)
- **pip** (usually bundled with Python)

## Installation & Execution

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/<your-repo-name>.git
cd <your-repo-name>
```

### 2. Create and activate a virtual environment

**macOS / Linux:**

```bash
python3 -m venv venv
source venv/bin/activate
```

**Windows (PowerShell):**

```powershell
python -m venv venv
venv\Scripts\Activate.ps1
```

**Windows (Command Prompt):**

```cmd
python -m venv venv
venv\Scripts\activate.bat
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Run the application

```bash
python app.py
```

By default, the server starts at:

```text
http://127.0.0.1:5000
```

Open that URL in your browser.

### Optional environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | Port for the Flask server |
| `FLASK_HOST` | `127.0.0.1` | Host interface to bind |
| `FLASK_DEBUG` | `false` | Set to `true` for local debug mode with auto-reload |
| `NOTES_DB_PATH` | `./notes.db` | Custom path for the SQLite database file |

## Database Schema

Created automatically by `init_db()` in `app.py`:

```sql
CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL CHECK(length(trim(text)) > 0),
    created_at TEXT NOT NULL
);
```

- `id` — Auto-incrementing unique integer primary key.
- `text` — Trimmed note content (non-empty enforced both in Python and at the SQLite constraint level).
- `created_at` — UTC ISO-8601 timestamp (e.g., `2026-12-30T04:15:30Z`).

## API Reference

### `GET /notes`

Returns all saved notes as a JSON array, ordered from **newest to oldest** (`ORDER BY id DESC`).

**Example request:**

```bash
curl http://127.0.0.1:5000/notes
```

**Example response (`200 OK`):**

```json
[
  {
    "id": 2,
    "text": "Review Flask API test cases before submission.",
    "created_at": "2026-12-30T04:20:10Z"
  },
  {
    "id": 1,
    "text": "Finish Quick Note internship project.",
    "created_at": "2026-12-30T04:15:30Z"
  }
]
```

### `POST /notes`

Saves a new note to SQLite. Trims leading and trailing whitespace and rejects empty notes on the server.

**Example request:**

```bash
curl -X POST http://127.0.0.1:5000/notes \
  -H "Content-Type: application/json" \
  -d '{"text": "Remember to push changes to GitHub."}'
```

**Success response (`201 Created`):**

```json
{
  "id": 3,
  "text": "Remember to push changes to GitHub.",
  "created_at": "2026-12-30T04:22:05Z"
}
```

**Empty note validation response (`400 Bad Request`):**

```bash
curl -X POST http://127.0.0.1:5000/notes \
  -H "Content-Type: application/json" \
  -d '{"text": "   "}'
```

```json
{
  "error": "Note text cannot be empty."
}
```

## Verifying Persistence After Restart

1. Start the server with `python app.py` and save two or three notes in the browser.
2. Stop the server using `Ctrl + C`.
3. Restart the server with `python app.py`.
4. Reload `http://127.0.0.1:5000` — all previously saved notes remain visible in newest-first order because they are stored on disk in `notes.db`.

## Requirements Checklist

- [x] SQLite `notes` table with `id`, `text`, and `created_at`
- [x] `POST /notes` API to save notes
- [x] `GET /notes` API to retrieve all notes as JSON
- [x] Clean, modern one-page user interface
- [x] Text box and Save button
- [x] JavaScript `fetch()` to save and retrieve notes without reloading
- [x] Display newest notes first
- [x] Reject empty notes on the server
- [x] Persist notes after restarting the server
- [x] Ready for a public GitHub repository
