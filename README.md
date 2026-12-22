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

Django migrations create the tables.

## Backend

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r backend/requirements/development.txt
cp -n backend/.env.example backend/.env   # then set DB_USER, DB_PASSWORD, SECRET_KEY, DATA_ENCRYPTION_KEY
cd backend
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver                # http://localhost:8000/api/docs/
```

For demo branches, products and one user per staff role (development only):
`python manage.py seed_demo --password <password>`.

Schedule `python manage.py update_overdue_loans` once a day; it marks late installments and loans.

Keep `DATA_ENCRYPTION_KEY` safe and unchanged: encrypted member data cannot be read without it.

Tests: `python -m pytest` from `backend/`. They use a separate `test_meridian_mlms` MySQL database.

### How the API works

- Sign in at `/api/v1/auth/login/` and send the token as `Authorization: Bearer <token>`. Sessions last 12 hours and can be revoked.
- Staff must set up two-factor authentication before they can use anything but their own account. Public registration creates borrowers only; an Administrator creates staff.
- Staff see only their own branch. Administrators see every branch.
- Errors look like `{"error": "...", "code": "..."}`.
- Money changes only through each app's `services.py`, which posts balanced ledger entries and an audit record in the same transaction. Receipts and savings transactions cannot be edited.
- Send a unique `Idempotency-Key` header with each repayment so a retry cannot post it twice.
- Poll `/api/v1/reports/analytics/` with `If-None-Match` for live figures.

### Production settings

Set `DJANGO_SETTINGS_MODULE=config.settings.production` in the process environment and install `requirements/production.txt`. The app refuses to start without strong, different `SECRET_KEY` and `DATA_ENCRYPTION_KEY` values, `ALLOWED_HOSTS` and `DB_PASSWORD`.

## Frontend

In two terminals:

```bash
cd legacy/express && npm install && npm run dev   # API on http://localhost:3000
cd frontend && npm install && npm run dev         # app on http://localhost:5173
```

`legacy/express/.env.example` lists the optional Express settings. `npm run build` in `frontend/` type-checks and builds.
