# Meridian MLMS

Microfinance loan management: members, loan applications, disbursement, repayments, accounting and audit logs.

> **Not production-ready.** The frontend still uses the temporary Express API while the Django API is completed. Do not put real member data in either backend yet.

| Folder | Purpose |
|---|---|
| `backend/` | Django REST API on MySQL (the target backend) |
| `frontend/` | React + Vite app, organised by feature in `src/features/` |
| `legacy/express/` | Temporary Express + SQLite API, removed once the frontend uses Django |

## Requirements

Python 3.12, Node.js 24, MySQL 8.0. On Ubuntu, `mysqlclient` also needs
`python3-dev default-libmysqlclient-dev build-essential pkg-config`.

## Database

Open a MySQL admin shell (`sudo mysql` on Ubuntu) and run, with your own password:

```sql
CREATE DATABASE meridian_mlms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'mlms_app'@'localhost' IDENTIFIED BY 'choose-a-strong-password';
GRANT ALL PRIVILEGES ON meridian_mlms.* TO 'mlms_app'@'localhost';
GRANT ALL PRIVILEGES ON test_meridian_mlms.* TO 'mlms_app'@'localhost';
```

Django migrations create the tables. Do not import `backend/sql/mysql_schema.sql`; it is out of date.

## Backend

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r backend/requirements.txt
cp -n backend/.env.example backend/.env   # then set DB_USER, DB_PASSWORD, SECRET_KEY, DATA_ENCRYPTION_KEY
cd backend
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver                # http://localhost:8000/api/docs/
```

Keep `DATA_ENCRYPTION_KEY` safe and unchanged: encrypted member data cannot be read without it.

Tests: `python -m pytest tests` from `backend/`.

## Frontend

In two terminals:

```bash
cd legacy/express && npm install && npm run dev   # API on http://localhost:3000
cd frontend && npm install && npm run dev         # app on http://localhost:5173
```

`legacy/express/.env.example` lists the optional Express settings. `npm run build` in `frontend/` type-checks and builds.
