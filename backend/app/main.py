import sys
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.supabase_client import (
    is_supabase_admin_configured,
    is_supabase_auth_configured,
)

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Backend API for the AI Smart Leave Approval & Student Risk Prediction System.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.app_env,
        "python_version": f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
        "supabase_auth_configured": is_supabase_auth_configured(),
        "supabase_admin_configured": is_supabase_admin_configured(),
    }
