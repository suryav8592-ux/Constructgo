# ConstructGo

ConstructGo is a React/Vite frontend with a Django REST API.

## Run locally

### Backend

The backend defaults to MySQL. Create a database, configure `backend/.env` from
`backend/.env.example`, then run:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

### Frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

The frontend defaults to the local API at `http://127.0.0.1:8000/api`.

## Deploy

The frontend can be served as static files from PythonAnywhere. Deploy the
Django API on Render and use Neon PostgreSQL for the database.

1. Push this repository to GitHub without committing `.env` files, virtual
   environments, `node_modules`, or uploaded media.
2. Create a Neon PostgreSQL database and set `DATABASE_URL` using its pooled
   connection string.
3. Configure a Render web service from the GitHub repository with
   `backend` as its root directory and `pip install -r requirements.txt` as
   its build command. Set the start command to
   `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT`.
4. In Render's environment settings, set `DB_ENGINE=postgresql`,
   `DATABASE_URL`, a unique `SECRET_KEY`, `DEBUG=False`,
   `ALLOWED_HOSTS=<render-domain>`, and
   `CORS_ALLOWED_ORIGINS=https://suryapython.pythonanywhere.com`. Run
   `python manage.py migrate` from the `backend` directory after the first
   deploy.
5. Build the frontend with
   `VITE_API_URL=https://<render-domain>/api`. In PowerShell, set
   `$env:VITE_API_URL` before running `npm run build` in `frontend`.
6. Upload the generated `frontend/dist` files to PythonAnywhere, map `/` to
   that directory in the Web tab, and reload the web app.

The backend's user-uploaded media and private vehicle documents need persistent
storage and appropriate access controls; do not include them in Git.

Render's free service may sleep when idle. Review its current limits and Neon
database limits before relying on them for production traffic.
