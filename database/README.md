# Database Migrations & Supabase Integration

## Status in Phase 1
- **Existing SQLite DB**: Safely preserved at `legacy/data/smart_leave.db` (untouched).
- **Existing Supabase Schema Reference**: Preserved at `legacy/supabase/schema.sql`.
- **Live Supabase Inspection (`int2` table)**: Pending `.env` configuration (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).

## Safety Guarantees
- Migration drafts in `database/migrations/` use strictly non-destructive `CREATE TABLE IF NOT EXISTS` statements.
- Existing `int2` and `user_profiles` tables are **never** dropped, truncated, or modified.
- Live schema inspection of `int2` will be performed before running any SQL migration in Phase 4.
