-- ============================================================================
-- Migration 006: Leave Policies, AI Predictions, and Audit Logs
-- Non-destructive: CREATE TABLE IF NOT EXISTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.leave_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_name TEXT NOT NULL,
  entitled_days INTEGER NOT NULL DEFAULT 15,
  repeated_reason_threshold INTEGER NOT NULL DEFAULT 3,
  approval_sla_hours INTEGER NOT NULL DEFAULT 24,
  min_attendance_threshold NUMERIC(5,2) NOT NULL DEFAULT 75.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_application_id UUID REFERENCES public.leave_applications(id) ON DELETE SET NULL,
  student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
  prediction_type TEXT NOT NULL CHECK (prediction_type IN ('leave_approval','attendance_risk','similar_reason','suspicious_pattern','duplicate_document','attendance_forecast')),
  prediction_value TEXT NOT NULL,
  confidence NUMERIC(5,2),
  explanation TEXT,
  model_version TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.user_profiles(id),
  role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  details TEXT,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.leave_policies IS 'Configurable institutional leave policies';
COMMENT ON TABLE public.ai_predictions IS 'ML model predictions and explanations';
COMMENT ON TABLE public.audit_logs IS 'Immutable audit trail of system activities';