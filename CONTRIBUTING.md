# Contributing

Set the project up with the [README](README.md) first.

## Branches

| Branch | Use |
|---|---|
| `main` | Stable releases only. Updated from `develop` by pull request. |
| `develop` | Shared development. All work starts here and returns here. |
| `feature/<name>`, `fix/<name>` | Your own work, one topic per branch. |

```bash
git switch develop
git pull
git switch -c feature/branch-setup-screen
# work and commit
git push -u origin feature/branch-setup-screen
```

Then open a pull request **into `develop`**. Do not push directly to `develop` or `main`.
Merge once CI is green and another developer has approved.

Commit messages: `feat(loans): add early repayment`. Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`.

## Checks before you push

```bash
python scripts/check_structure.py
cd backend && ruff check . && python -m pytest
cd frontend && npm run build
```

CI runs the same checks on every pull request.

## Backend structure

```text
backend/
  config/     settings and root URLs
  common/     code shared by several apps: permissions, branch scoping, errors, audit
  apps/<app>/ one business area each
```

| File in an app | Contents |
|---|---|
| `models.py` | Tables only |
| `serializers.py` | Input validation and response shape |
| `views.py` | HTTP and permissions. No business rules. |
| `services.py` | Everything that changes data, inside a transaction |
| `selectors.py` | Complex read queries |
| `urls.py`, `tests/`, `migrations/` | Routes, tests, migrations |

New app: create these files, add it to `INSTALLED_APPS` in `config/settings/base.py`, and add its URLs to `config/urls.py`.

## Frontend structure

```text
frontend/src/
  app/               app shell, staff workspace, navigation
  features/<name>/   one feature: its screens, plus api.ts for its API calls
  components/        shared UI (form, table, Modal, Notice)
  lib/               API client, paged lists, formatting, role checks
  types/             API response shapes
```

- Feature folders use `kebab-case`, component files `PascalCase.tsx`, other files `camelCase.ts`.
- Call the API through `@/lib/apiClient`, never `fetch()` directly.
- `components/`, `lib/` and `types/` must not import from `features/` or `app/`.
- Use the shared components before writing new ones.
- Keep files under 400 lines, in the backend too.

New staff screen: add it to `app/navigation.ts`, `app/Workspace.tsx` and `ActiveView` in `types/`.

## Rules that must not change without agreement

1. Staff see only their own branch. Only Administrators see every branch.
2. The processing fee is cash collected at disbursement: the drawer falls by principal minus fee.
3. Mobile money and bank payments go to bank clearing, not the cash drawer.
4. Borrowers who register themselves need KYC verification by staff before loan approval.
5. The dashboard polls with ETags. It does not hold a connection open.

When handling money and personal data:

- Use `Decimal` in Python. The API sends money as strings, and the frontend only formats it.
- Post money movements through the existing services, so the ledger stays balanced.
- Record every important action with `record_audit`.
- Protect every new endpoint with `allowed_roles` and branch scoping, and test that other roles and branches are refused.
- Personal data stays encrypted, and lists show masked values only.

## Never commit

`.env` files, passwords, real member data, `venv/`, `node_modules/` or `dist/`.
Do not edit a migration that is already on `develop`; add a new one.
