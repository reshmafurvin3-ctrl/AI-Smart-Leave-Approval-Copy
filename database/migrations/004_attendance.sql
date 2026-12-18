-- ============================================================================
-- Migration 004: Attendance Management
-- Tracks daily/session attendance for students
-- Non-destructive: CREATE TABLE IF NOT EXISTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  session TEXT NOT NULL CHECK (session IN ('AM','PM','FULL')),
  status TEXT NOT NULL CHECK (status IN ('PRESENT','ABSENT','LEAVE')),
  leave_application_id UUID REFERENCES public.leave_applications(id) ON DELETE SET NULL,
  marked_by UUID REFERENCES public.user_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, attendance_date, session)
);

COMMENT ON TABLE public.attendance IS 'Student attendance records per session (AM/PM/FULL day)';