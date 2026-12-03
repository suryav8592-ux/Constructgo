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

The Render Blueprint in `render.yaml` creates a Django API service and a
PostgreSQL database in Singapore. The frontend can continue to be served as
static files from PythonAnywhere.

1. Push this repository to GitHub without committing `.env` files, virtual
   environments, `node_modules`, or uploaded media.
2. In Render, create a Blueprint from this repository's `main` branch and
   review the planned free web service and PostgreSQL database before applying.
   The Blueprint generates the Django `SECRET_KEY` and connects the service to
   the database without committing credentials.
3. Build the frontend with
   `VITE_API_URL=https://constructgo-api-suryav8592.onrender.com/api`. In
   PowerShell, set `$env:VITE_API_URL` before running `npm run build` in
   `frontend`.
4. Upload the generated `frontend/dist` files to PythonAnywhere, map `/` to
   that directory in the Web tab, and reload the web app.

The free Render web service sleeps after inactivity. Free PostgreSQL has a 1 GB
limit, no backups, and expires 30 days after creation; after its grace period,
Render deletes the database and its data. It is intended for testing, not
production. Existing MySQL data is not copied to the new PostgreSQL database.
The backend's user-uploaded media and private vehicle documents also need
persistent storage and appropriate access controls; do not include them in Git.
