#!/usr/bin/env python3
"""Checks the folder rules in CONTRIBUTING.md. Run: python scripts/check_structure.py"""

import re
import subprocess
import sys
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parent.parent
MAX_LINES = 400
TOP_LEVEL = {
    ".github", ".gitattributes", ".gitignore", "CONTRIBUTING.md", "README.md", "backend", "frontend", "scripts",
}
FORBIDDEN_PARTS = {"node_modules", "venv", ".venv", "dist", "__pycache__", "staticfiles", "media"}
APP_FILES = {"__init__.py", "apps.py", "serializers.py", "urls.py", "views.py"}
FRONTEND_SRC = {
    "app", "assets", "components", "features", "lib", "types", "index.css", "main.tsx", "vite-env.d.ts",
}


def project_files() -> list[PurePosixPath]:
    """Tracked files plus new files that are not ignored."""
    output = subprocess.run(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        cwd=ROOT, check=True, capture_output=True, encoding="utf-8",
    ).stdout
    return [PurePosixPath(p) for p in sorted(set(output.split("\0"))) if p and (ROOT / p).is_file()]


def read(path: PurePosixPath) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_repository(files) -> list[str]:
    errors = [
        f"{name}: not an allowed top-level file or folder" for name in {f.parts[0] for f in files} - TOP_LEVEL
    ]
    for f in files:
        if FORBIDDEN_PARTS & set(f.parts):
            errors.append(f"{f}: generated or installed files must not be committed")
        if f.name.startswith(".env") and f.name != ".env.example":
            errors.append(f"{f}: secrets must not be committed")
        is_code = f.suffix in {".py", ".ts", ".tsx"}
        if is_code and not {"migrations", "tests"} & set(f.parts):
            lines = len(read(f).splitlines())
            if lines > MAX_LINES:
                errors.append(f"{f}: {lines} lines, split it (limit {MAX_LINES})")
    return errors


def check_backend(files) -> list[str]:
    errors = []
    apps: dict[str, set[str]] = {}
    for f in files:
        if f.parts[:2] == ("backend", "apps"):
            if len(f.parts) > 3:
                apps.setdefault(f.parts[2], set()).add("/".join(f.parts[3:]))
            elif f.name != "__init__.py":
                errors.append(f"{f}: put it inside one of the apps")
    settings = read(PurePosixPath("backend/config/settings/base.py"))
    for name, contents in sorted(apps.items()):
        app = f"backend/apps/{name}"
        errors += [f"{app}: {missing} is missing" for missing in sorted(APP_FILES - contents)]
        if "models.py" in contents and "migrations/__init__.py" not in contents:
            errors.append(f"{app}: has models but no migrations folder")
        if f'"apps.{name}"' not in settings:
            errors.append(f"{app}: not listed in INSTALLED_APPS")
    return errors


def check_frontend(files) -> list[str]:
    errors = []
    for f in files:
        if f.parts[:2] != ("frontend", "src"):
            continue
        inside = f.parts[2:]
        area = inside[0]
        if area not in FRONTEND_SRC:
            errors.append(f"{f}: not allowed directly in frontend/src")
        if area == "features":
            if len(inside) < 3:
                errors.append(f"{f}: put it inside a feature folder")
            elif not re.fullmatch(r"[a-z]+(-[a-z]+)*", inside[1]):
                errors.append(f"{f}: feature folders use kebab-case")
        if f.suffix not in {".ts", ".tsx"}:
            continue
        if area == "features" and f.suffix == ".tsx" and not f.name[0].isupper():
            errors.append(f"{f}: component files use PascalCase")
        source = read(f)
        if re.search(r"\bfetch\(", source) and f.name != "apiClient.ts":
            errors.append(f"{f}: call the API through @/lib/apiClient, not fetch()")
        if area in {"components", "lib", "types"} and re.search(r"from ['\"]@/(features|app)/", source):
            errors.append(f"{f}: shared code must not import from features or app")
    return errors


def main() -> int:
    files = project_files()
    errors = check_repository(files) + check_backend(files) + check_frontend(files)
    for error in sorted(errors):
        print(f"ERROR {error}")
    print(f"{len(errors)} structure problem(s). See CONTRIBUTING.md." if errors else "Project structure is OK.")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
