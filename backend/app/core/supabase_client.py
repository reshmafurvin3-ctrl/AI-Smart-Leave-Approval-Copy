from typing import Optional
from supabase import Client, create_client
from app.core.config import settings


def is_supabase_auth_configured() -> bool:
    return bool(settings.effective_supabase_url and settings.effective_supabase_anon_key)


def is_supabase_admin_configured() -> bool:
    return bool(settings.effective_supabase_url and settings.effective_service_role_key)


def get_supabase_anon_client(access_token: Optional[str] = None) -> Optional[Client]:
    if not is_supabase_auth_configured():
        return None
    client = create_client(
        settings.effective_supabase_url,
        settings.effective_supabase_anon_key,
    )
    if access_token:
        client.postgrest.auth(access_token)
    return client


def get_supabase_service_client() -> Optional[Client]:
    """Server-only client using the service role key. Never expose to frontend."""
    if not is_supabase_admin_configured():
        return None
    return create_client(
        settings.effective_supabase_url,
        settings.effective_service_role_key,
    )
