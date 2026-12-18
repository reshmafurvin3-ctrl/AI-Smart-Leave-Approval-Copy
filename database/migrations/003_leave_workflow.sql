-- ============================================================================
-- Migration 003: Leave Application Workflow
-- Leave Applications and Leave History
-- Non-destructive: CREATE TABLE IF NOT EXISTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.leave_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_code TEXT UNIQUE NOT NULL,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  faculty_advisor_id UUID REFERENCES public.faculty(id),
  hod_id UUID REFERENCES public.faculty(id),
  department_id UUID REFERENCES public.departments(id),
  leave_type TEXT NOT NULL CHECK (leave_type IN ('Medical','Personal','Family','Academic','Emergency')),
  duration_type TEXT NOT NULL CHECK (duration_type IN ('FULL_DAY','HALF_DAY_AM','HALF_DAY_PM')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  leave_days NUMERIC(4,2) NOT NULL DEFAULT 0 CHECK (leave_days > 0),
  reason TEXT NOT NULL,
  emergency_mode TEXT NOT NULL DEFAULT 'NORMAL' CHECK (emergency_mode IN ('NORMAL','EMERGENCY')),
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','UNDER_REVIEW','FACULTY_APPROVED','HOD_APPROVED','FACULTY_REJECTED','HOD_REJECTED','CANCELLED')),
  risk_level TEXT DEFAULT 'LOW' CHECK (risk_level IN ('LOW','MEDIUM','HIGH')),
  suspicious_flag BOOLEAN NOT NULL DEFAULT FALSE,
  repeated_reason_count INTEGER NOT NULL DEFAULT 0,
  document_name TEXT,
  document_path TEXT,
  document_size_kb INTEGER,
  document_mime_type TEXT,
  document_verified TEXT DEFAULT 'NOT_REQUIRED' CHECK (document_verified IN ('NOT_REQUIRED','PENDING','VERIFIED','REJECTED')),
  faculty_remarks TEXT,
  hod_remarks TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT check_end_after_start CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.leave_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_application_id UUID NOT NULL REFERENCES public.leave_applications(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.user_profiles(id),
  role TEXT,
  action TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.leave_applications IS 'Leave applications submitted by students';
COMMENT ON TABLE public.leave_history IS 'Audit trail of leave application status changes';