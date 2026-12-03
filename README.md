# ConstructGo

ConstructGo is a React/Vite frontend with a Django REST API.

## Run locally

### Backend

The backend uses MySQL. Create a database, configure `backend/.env` from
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

Deploy the Django API and React static build on a PythonAnywhere account with
Django web-app and MySQL support. This backend requires MySQL; check the
PythonAnywhere Databases tab because MySQL availability depends on the account
plan and, for legacy free accounts, account creation date.

1. Push this repository to GitHub without committing `.env` files, virtual
   environments, `node_modules`, or uploaded media.
2. In a PythonAnywhere Bash console, clone the repository. Create a MySQL
   database from its Databases tab and note the exact database name, user, and
   host shown there.
3. Create `backend/.env` on PythonAnywhere from `backend/.env.example`. Set
   `DB_ENGINE=mysql`, the MySQL connection values, a unique `SECRET_KEY`,
   `DEBUG=False`, `ALLOWED_HOSTS=<your-domain>`, and
   `CORS_ALLOWED_ORIGINS=https://<your-domain>`. Keep this file on the server
   only; `.env` files are ignored by Git.
4. Create a Python virtual environment supported by PythonAnywhere, install
   `backend/requirements.txt`, and run `python manage.py migrate` from the
   `backend` directory.
5. In PythonAnywhere's Web tab, create a **manual configuration** web app using
   the same Python version as the virtual environment. Select that environment
   and update the generated WSGI file to add
   `/home/<username>/Constructgo/backend` to `sys.path`, set
   `DJANGO_SETTINGS_MODULE` to `config.settings`, then load the application
   with `django.core.wsgi.get_wsgi_application()`.
6. Build the frontend with `VITE_API_URL=https://<your-domain>/api`. For
   example, in PowerShell, set `$env:VITE_API_URL` before running `npm run
   build` in `frontend`. If Node.js is unavailable on PythonAnywhere, build it
   locally and upload the generated `frontend/dist` directory to your account.
   Configure a PythonAnywhere static-files mapping from `/` to that `dist`
   directory, then reload the web app.

The backend's user-uploaded media and private vehicle documents need persistent
storage and appropriate access controls; do not include them in Git.

See PythonAnywhere's [Django deployment guide](https://help.pythonanywhere.com/pages/DeployExistingDjangoProject/),
[static-files guide](https://help.pythonanywhere.com/pages/StaticFiles/), and
[MySQL guide](https://help.pythonanywhere.com/pages/UsingMySQL/) for current
account and web-app details.
