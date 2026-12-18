# Phase 1 Setup & Python Compatibility Guide

## 1. Python 3.12 & 3.15 Compatibility Check
During Phase 1 inspection and testing on this machine:
- `Python 3.15.0` was detected at `C:\Users\ADMIN\AppData\Local\Programs\Python\Python315\python.exe`.
- **Python 3.12** is **not installed** on this system.
- **Verified**: `backend/.venv` (Python 3.15.0) successfully installed FastAPI (`0.167.0`), Uvicorn (`0.56.0`), Pydantic (`2.14.4`), Supabase (`2.34.1`), and Pytest (`8.4.2`).
- **Verified**: `pip install --dry-run --only-binary=:all: -r ai-ml/requirements.txt` resolved prebuilt `cp315-win_amd64` binary wheels for `pandas` (`3.1.2`), `numpy` (`2.5.5`), `scikit-learn` (`1.10.0`), `scipy` (`1.18.1`), `pillow` (`13.0.0`), `joblib`, `pypdf`, and `pytesseract`.
- **Recommendation**: You can proceed directly with the configured Python 3.15.0 environment, or optionally install Python 3.12 (64-bit) if you want an LTS runtime:
Option A (Winget):
```powershell
winget install Python.Python.3.12
```
Option B (Official Installer):
1. Download **Python 3.12.x (Windows 64-bit installer)** from https://www.python.org/downloads/windows/
2. Check **"Add python.exe to PATH"** during installation.
3. Verify with:
   ```powershell
   py -3.12 --version
   ```

## 2. Backend Virtual Environment Setup
```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## 3. Frontend Setup
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

## 4. Supabase Setup (Non-Destructive)
1. Copy `.env.example` to `.env` in the repository root.
2. Fill in `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
3. Do not run `database/migrations/*.sql` until existing Supabase tables (especially `int2`) are inspected in Phase 4.

## 5. Git Setup (For Phase 11)
Git CLI was not detected on `PATH`. Before Phase 11, install Git for Windows (`winget install Git.Git`) so commits and authorized pushes can be run safely.
