# MLMS Full-Stack Architecture & Settings Verification Checklist

## 1. Backend Folder Structure Verification (`microfinance_backend/`)
- **`config/`**: Splitting `settings/` into `base.py`, `development.py`, and `production.py` is correct for a modular Django monolith.
  - **Check:** Update `DJANGO_SETTINGS_MODULE` in `manage.py`, `config/wsgi.py`, and `config/asgi.py` to point to `config.settings.development` (or via environment variable) instead of the default `config.settings`.
- **`apps/`**: All 13 domain apps (`accounts`, `organization`, `members`, `loan_products`, `loan_applications`, `loans`, `repayments`, `savings`, `accounting`, `cash_management`, `reports`, `notifications`, `audit_logs`) are properly separated.
  - **Check:** Ensure `apps/__init__.py` exists so `apps` is treated as a package.
  - **Check:** Inside each app's `apps.py`, set `name = "apps.<app_name>"` and register `"apps.<app_name>"` in `INSTALLED_APPS`.
  - **Check:** Keep financial math in `calculations.py` (using Python `Decimal`, never `float`) and multi-model atomic workflows in `services.py`.
- **`common/`**: Houses shared `models.py`, `permissions.py`, `pagination.py`, `validators.py`, `exceptions.py`, and `utilities.py`.
- **`.env` & `.gitignore`**: Ensure `.env`, `venv/`, `__pycache__/`, and local `media/` uploads are excluded from Git.

## 2. Backend Settings File Checks (`config/settings/`)
1. **Custom User Model (`base.py`):**
   - Must define `AUTH_USER_MODEL = "accounts.User"` **before** running `makemigrations` or `migrate` for the first time.
2. **MySQL 8+ Configuration (`base.py` / `development.py`):**
   - Use `django.db.backends.mysql`, `OPTIONS: {"charset": "utf8mb4", "init_command": "SET sql_mode='STRICT_TRANS_TABLES'"}`, and verify tables use the `InnoDB` engine so `transaction.atomic()` and `select_for_update()` work reliably.
   - Load `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, and `SECRET_KEY` from environment variables (`python-dotenv`).
3. **DRF, JWT, Filtering & OpenAPI (`base.py`):**
   - Register `rest_framework`, `rest_framework_simplejwt`, `django_filters`, `drf_spectacular`, and `corsheaders` in `INSTALLED_APPS`.
   - Configure `REST_FRAMEWORK` with JWT/Session authentication, permission defaults, `DjangoFilterBackend`, pagination, and `DEFAULT_SCHEMA_CLASS: "drf_spectacular.openapi.AutoSchema"`.
4. **CORS & Security (`development.py` vs. `production.py`):**
   - In `development.py`, allow the Vite dev server (`http://localhost:5173`) in `CORS_ALLOWED_ORIGINS`.
   - In `production.py`, enforce `DEBUG = False`, explicit `ALLOWED_HOSTS`, HTTPS redirect/secure cookies, and private file storage outside public `static/` paths for member KYC documents.

## 3. Frontend Structure & Alignment Checks (`microfinance-loan-management/`)
- **Vite + Tailwind v4 Setup:** `@tailwindcss/vite` is configured in `vite.config.js` and imported via `@import "tailwindcss";` in `src/index.css`.
- **Service Layer Readiness:** `src/services/*.js` abstracts `localStorage` persistence (`mlms_*` keys) so endpoints can switch cleanly to `/api/v1/` without rewriting UI components.
- **Financial & Role Guards:**
  - Flat-rate calculation verified: $\text{Principal} = 50,000$, $\text{Rate} = 12\%$, $\text{Term} = 50\text{ weeks} \implies \text{Interest} = 6,000$, $\text{Total} = 56,000$, $\text{Weekly Installment} = 1,120$.
  - Frontend route guards support all 5 demo roles (`Administrator`, `Loan Officer`, `Approving Officer`, `Field Officer`, `Cashier / Collection Staff`), while backend enforces server-side role + branch permissions.