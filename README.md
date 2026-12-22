# Meridian MLMS

Microfinance loan management: members, loan applications, disbursement, repayments, accounting and audit logs.

> **Not production-ready yet.** Deployment, backups and monitoring are still to be set up. Do not store real member data until they are.

| Folder | Purpose |
|---|---|
| `backend/` | Django REST API on MySQL |
| `frontend/` | React + Vite app, organised by feature in `src/features/` |
| `scripts/` | Project structure check |

**Developers:** work from the `develop` branch and read [CONTRIBUTING.md](CONTRIBUTING.md) first.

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
- Everyone signs in with email and password; five wrong passwords lock the account for 10 minutes. Public registration creates borrowers only; an Administrator creates staff.
- Staff see only their own branch. Administrators see every branch.
- Errors look like `{"error": "...", "code": "..."}`.
- Money changes only through each app's `services.py`, which posts balanced ledger entries and an audit record in the same transaction. Receipts and savings transactions cannot be edited.
- Send a unique `Idempotency-Key` header with each repayment so a retry cannot post it twice.
- Poll `/api/v1/reports/analytics/` with `If-None-Match` for live figures.

### Production settings

Set `DJANGO_SETTINGS_MODULE=config.settings.production` in the process environment and install `requirements/production.txt`. The app refuses to start without strong, different `SECRET_KEY` and `DATA_ENCRYPTION_KEY` values, `ALLOWED_HOSTS` and `DB_PASSWORD`.

## Frontend

With the Django server running on port 8000:

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
```

The dev server forwards `/api` to `http://127.0.0.1:8000`; set `VITE_API_PROXY_TARGET` to use another address.
`npm run build` type-checks and builds into `frontend/dist/`. In production, serve the app and `/api` from the same domain over HTTPS,
and return `index.html` for every other path so that addresses such as `/admin/branches` open directly.

| Folder in `frontend/src/` | Contents |
|---|---|
| `app/` | App shell, staff workspace and navigation |
| `features/` | One folder per feature: its screens and its API calls (`api.ts`) |
| `components/` | Shared form, table, dialog and message components |
| `lib/` | API client, paged lists, formatting, role checks |
| `types/` | Shapes returned by the API |

### First sign-in

1. Create the first Administrator with `python manage.py createsuperuser`.
2. Open `/admin` and sign in with that email and password. The admin page has no registration.
3. Create the other staff accounts under **User Management**. Customers use `/login` and `/register` on the website.

The admin panel is at `/admin`, and each screen has its own address, such as `/admin/branches`.
Sign-in uses an HttpOnly cookie: it survives a reload, and ends when the browser closes or after 12 hours.
