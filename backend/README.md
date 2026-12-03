# Backend setup

The backend supports MySQL and PostgreSQL; SQLite is not supported. For a local
MySQL setup, create the database first:

```sql
CREATE DATABASE constructgo_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Copy `.env.example` to `.env` and configure the database for your environment. For MySQL, use the `DB_*` values. For PostgreSQL, set `DB_ENGINE=postgresql` and either provide `DATABASE_URL` or set `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT`. `DB_SSLMODE` defaults to `require` for PostgreSQL.

Set `OPENAI_API_KEY` to enable the dashboard assistant; the key is used only by the backend and must not be added to frontend variables. `OPENAI_MODEL` is optional and defaults to `gpt-4.1-mini`.

For production, set `DEBUG=False`, provide a unique `SECRET_KEY`, and configure `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` for the deployed domain. The app refuses to start in production without `SECRET_KEY`.

```powershell
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

Use Python 3.12 or newer to create `.venv` if it does not already exist. Existing `db.sqlite3` files are not used or imported.

Booking live location is available only after a booking is accepted or in progress. Both the customer and owner must opt in before GPS coordinates are accepted or disclosed. Only the latest position is stored; stale positions are hidden after 90 seconds, and all location data is cleared when sharing is withdrawn or the booking ends.
