-- Phase 1 Non-Destructive Schema Migration Draft
-- IMPORTANT:
-- 1. Inspect existing Supabase tables (especially `int2` and `user_profiles`) BEFORE running in Supabase SQL Editor.
-- 2. This script is strictly additive (CREATE TABLE IF NOT EXISTS) and NEVER drops or alters existing tables/data.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Departments
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Classes / Sections
CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  semester TEXT,
  section TEXT DEFAULT 'A',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (department_id, name, academic_year, section)
);

-- 3. Profiles (linked to auth.users; preserves existing public.user_profiles without altering it)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'staff', 'hod', 'admin')),
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower ON public.profiles (LOWER(username));

-- 4. Faculty
CREATE TABLE IF NOT EXISTS public.faculty (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  employee_code TEXT UNIQUE,
  designation TEXT DEFAULT 'Assistant Professor',
  is_hod BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Students (supports 51 initial students and scales cleanly to 70+)
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  register_number TEXT NOT NULL UNIQUE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  assigned_faculty_id UUID REFERENCES public.faculty(id) ON DELETE SET NULL,
  year_of_study TEXT,
  custom_leave_entitlement NUMERIC(5,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_students_department ON public.students(department_id);
CREATE INDEX IF NOT EXISTS idx_students_class ON public.students(class_id);
CREATE INDEX IF NOT EXISTS idx_students_faculty ON public.students(assigned_faculty_id);

-- 6. Parent Contacts
CREATE TABLE IF NOT EXISTS public.parent_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  parent_name TEXT NOT NULL,
  relationship TEXT DEFAULT 'Guardian',
  email TEXT,
  phone TEXT,
  notify_email BOOLEAN NOT NULL DEFAULT TRUE,
  notify_sms BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Configurable Leave & Attendance Policies (no hardcoded 12-day limit)
CREATE TABLE IF NOT EXISTS public.leave_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE,
  policy_name TEXT NOT NULL,
  default_leave_entitlement NUMERIC(5,2) NOT NULL DEFAULT 15,
  min_attendance_percentage NUMERIC(5,2) NOT NULL DEFAULT 75.00,
  warning_attendance_percentage NUMERIC(5,2) NOT NULL DEFAULT 80.00,
  repeated_reason_threshold INTEGER NOT NULL DEFAULT 3,
  similarity_score_threshold NUMERIC(4,2) NOT NULL DEFAULT 0.75,
  hod_approval_sla_hours INTEGER NOT NULL DEFAULT 24,
  conflict_class_threshold INTEGER NOT NULL DEFAULT 5,
  require_proof_for_medical BOOLEAN NOT NULL DEFAULT TRUE,
  allow_half_day BOOLEAN NOT NULL DEFAULT TRUE,
  notify_parent_on_decision BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Leave Applications
CREATE TABLE IF NOT EXISTS public.leave_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_code TEXT NOT NULL UNIQUE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  assigned_faculty_id UUID REFERENCES public.faculty(id) ON DELETE SET NULL,
  leave_type TEXT NOT NULL CHECK (leave_type IN ('Medical', 'Personal', 'Family', 'Academic', 'Emergency', 'On-Duty')),
  duration_type TEXT NOT NULL DEFAULT 'FULL_DAY' CHECK (duration_type IN ('FULL_DAY', 'HALF_DAY_AM', 'HALF_DAY_PM')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  leave_days NUMERIC(5,2) NOT NULL CHECK (leave_days > 0),
  reason TEXT NOT NULL,
  normalized_reason TEXT,
  additional_description TEXT,
  emergency_mode TEXT NOT NULL DEFAULT 'NORMAL' CHECK (emergency_mode IN ('NORMAL', 'EMERGENCY')),
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (
    status IN ('SUBMITTED', 'UNDER_REVIEW', 'FACULTY_APPROVED', 'FACULTY_REJECTED', 'HOD_APPROVED', 'HOD_REJECTED', 'CANCELLED')
  ),
  faculty_remarks TEXT,
  hod_remarks TEXT,
  repeated_reason_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  similar_reason_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  suspicious_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  suspicious_reasons JSONB NOT NULL DEFAULT '[]'::JSONB,
  conflict_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  delayed_alert_sent BOOLEAN NOT NULL DEFAULT FALSE,
  reviewed_by_faculty_at TIMESTAMPTZ,
  reviewed_by_hod_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leave_apps_student ON public.leave_applications(student_id);
CREATE INDEX IF NOT EXISTS idx_leave_apps_status ON public.leave_applications(status);
CREATE INDEX IF NOT EXISTS idx_leave_apps_dates ON public.leave_applications(start_date, end_date);

-- 9. Uploaded Documents (Supabase Storage metadata, SHA-256 duplicate hash, OCR extraction)
CREATE TABLE IF NOT EXISTS public.uploaded_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_application_id UUID NOT NULL REFERENCES public.leave_applications(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  storage_bucket TEXT NOT NULL DEFAULT 'leave-proofs',
  storage_path TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  sha256_hash TEXT NOT NULL,
  duplicate_hash_detected BOOLEAN NOT NULL DEFAULT FALSE,
  ocr_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (ocr_status IN ('PENDING', 'PROCESSED', 'FAILED', 'SKIPPED')),
  ocr_extracted_text TEXT,
  ocr_extracted_data JSONB NOT NULL DEFAULT '{}'::JSONB,
  ocr_inconsistency_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_docs_hash ON public.uploaded_documents(sha256_hash);

-- 10. Session-Level Attendance (Unique constraint prevents duplicate attendance records)
CREATE TABLE IF NOT EXISTS public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  session TEXT NOT NULL CHECK (session IN ('MORNING', 'AFTERNOON')),
  status TEXT NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'APPROVED_LEAVE', 'ON_DUTY')),
  source TEXT NOT NULL DEFAULT 'SYSTEM' CHECK (source IN ('SYSTEM', 'LEAVE_APPROVAL', 'MANUAL_CORRECTION')),
  leave_application_id UUID REFERENCES public.leave_applications(id) ON DELETE SET NULL,
  corrected_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  correction_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, attendance_date, session)
);

CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON public.attendance(student_id, attendance_date);

-- 11. Leave History
CREATE TABLE IF NOT EXISTS public.leave_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_application_id UUID NOT NULL REFERENCES public.leave_applications(id) ON DELETE CASCADE,
  actor_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  leave_application_id UUID REFERENCES public.leave_applications(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'INFO' CHECK (category IN ('INFO', 'SUCCESS', 'WARNING', 'ALERT', 'EMERGENCY', 'DELAYED_SLA')),
  channel TEXT NOT NULL DEFAULT 'IN_APP' CHECK (channel IN ('IN_APP', 'EMAIL', 'SMS')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications(recipient_profile_id, is_read);

-- 13. AI Predictions
CREATE TABLE IF NOT EXISTS public.ai_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  leave_application_id UUID REFERENCES public.leave_applications(id) ON DELETE CASCADE,
  prediction_type TEXT NOT NULL CHECK (prediction_type IN ('LEAVE_APPROVAL', 'ATTENDANCE_RISK', 'ATTENDANCE_PROJECTION')),
  predicted_label TEXT NOT NULL,
  probability NUMERIC(5,4),
  confidence NUMERIC(5,4),
  model_source TEXT NOT NULL DEFAULT 'TRAINED_MODEL' CHECK (model_source IN ('TRAINED_MODEL', 'DEMO_BASELINE')),
  model_version TEXT NOT NULL,
  explanation JSONB NOT NULL DEFAULT '{}'::JSONB,
  preventive_actions JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  previous_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
