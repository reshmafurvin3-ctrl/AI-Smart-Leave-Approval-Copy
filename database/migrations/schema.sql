-- ============================================================================
-- AI Smart Leave Approval System - Master Supabase Schema
-- ============================================================================
-- This file combines all migration files in execution order.
--
-- Migrations:
--   001_core_organization.sql      - departments, classes
--   002_user_extensions.sql        - students, faculty, faculty_student_assignments, parent_contacts
--   003_leave_workflow.sql         - leave_applications, leave_history
--   004_attendance.sql             - attendance
--   005_notifications_documents.sql - notifications, uploaded_documents
--   006_policy_ai_audit.sql        - leave_policies, ai_predictions, audit_logs
--   007_rls_policies.sql           - Row Level Security policies
--   008_indexes.sql                - Performance indexes
--   009_storage_bucket.sql         - Storage bucket policies
--
-- NOTE: This file references the existing public.user_profiles table from
-- legacy/supabase/schema.sql. It does NOT recreate or modify user_profiles.
--
-- Non-destructive: All tables use CREATE TABLE IF NOT EXISTS.
-- No existing tables or data are dropped or deleted.
-- ============================================================================

-- --------------------------------------------------------
-- Migration 001: Core Organization Tables
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  section TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(department_id, year, section)
);

COMMENT ON TABLE public.departments IS 'College departments (e.g., AI & Data Science)';
COMMENT ON TABLE public.classes IS 'Class sections (e.g., III Year Sec A)';

-- --------------------------------------------------------
-- Migration 002: User Role Extensions
-- References public.user_profiles (existing table from legacy schema)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id),
  class_id UUID REFERENCES public.classes(id),
  register_number TEXT NOT NULL,
  entitled_leave_days INTEGER NOT NULL DEFAULT 15,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(register_number)
);

CREATE TABLE IF NOT EXISTS public.faculty (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id),
  employee_code TEXT UNIQUE NOT NULL,
  designation TEXT,
  is_hod BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.faculty_student_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id UUID NOT NULL REFERENCES public.faculty(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(faculty_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.parent_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  parent_name TEXT,
  email TEXT,
  phone TEXT,
  notification_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id)
);

COMMENT ON TABLE public.students IS 'Student records linked to Supabase auth profiles';
COMMENT ON TABLE public.faculty IS 'Faculty/staff records linked to Supabase auth profiles';
COMMENT ON TABLE public.faculty_student_assignments IS 'Junction table for faculty-student advisory assignments';
COMMENT ON TABLE public.parent_contacts IS 'Parent/guardian contact information for notifications';

-- --------------------------------------------------------
-- Migration 003: Leave Application Workflow
-- --------------------------------------------------------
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

-- --------------------------------------------------------
-- Migration 004: Attendance Management
-- --------------------------------------------------------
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

-- --------------------------------------------------------
-- Migration 005: Notifications and Uploaded Documents
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'INFO' CHECK (type IN ('INFO','WARNING','SUCCESS','ALERT','EMERGENCY','DELAYED_SLA')),
  leave_application_id UUID REFERENCES public.leave_applications(id) ON DELETE SET NULL,
  read_status BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.uploaded_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_application_id UUID NOT NULL REFERENCES public.leave_applications(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size_kb INTEGER NOT NULL,
  mime_type TEXT NOT NULL,
  uploaded_by UUID REFERENCES public.user_profiles(id),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.notifications IS 'System notifications for students, faculty, and HOD';
COMMENT ON TABLE public.uploaded_documents IS 'Metadata for documents uploaded to Supabase Storage';

-- --------------------------------------------------------
-- Migration 006: Leave Policies, AI Predictions, and Audit Logs
-- --------------------------------------------------------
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

-- --------------------------------------------------------
-- Migration 007: Row Level Security Policies
-- --------------------------------------------------------
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculty ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculty_student_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;

-- departments
DROP POLICY IF EXISTS "Departments viewable by all authenticated" ON public.departments;
CREATE POLICY "Departments viewable by all authenticated"
  ON public.departments FOR SELECT TO authenticated USING (true);

-- classes
DROP POLICY IF EXISTS "Classes viewable by all authenticated" ON public.classes;
CREATE POLICY "Classes viewable by all authenticated"
  ON public.classes FOR SELECT TO authenticated USING (true);

-- students
DROP POLICY IF EXISTS "Students read own record" ON public.students;
CREATE POLICY "Students read own record"
  ON public.students FOR SELECT TO authenticated
  USING (profile_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Faculty read assigned students" ON public.students;
CREATE POLICY "Faculty read assigned students"
  ON public.students FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = students.id AND f.profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "HOD read department students" ON public.students;
CREATE POLICY "HOD read department students"
  ON public.students FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = students.department_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin read all students" ON public.students;
CREATE POLICY "Admin read all students"
  ON public.students FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- faculty
DROP POLICY IF EXISTS "Faculty read own record" ON public.faculty;
CREATE POLICY "Faculty read own record"
  ON public.faculty FOR SELECT TO authenticated
  USING (profile_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "HOD read department faculty" ON public.faculty;
CREATE POLICY "HOD read department faculty"
  ON public.faculty FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = faculty.department_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin read all faculty" ON public.faculty;
CREATE POLICY "Admin read all faculty"
  ON public.faculty FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- faculty_student_assignments
DROP POLICY IF EXISTS "Faculty read own assignments" ON public.faculty_student_assignments;
CREATE POLICY "Faculty read own assignments"
  ON public.faculty_student_assignments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.faculty f
      WHERE f.id = faculty_student_assignments.faculty_id
        AND f.profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "HOD read department assignments" ON public.faculty_student_assignments;
CREATE POLICY "HOD read department assignments"
  ON public.faculty_student_assignments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = faculty_student_assignments.department_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin read all assignments" ON public.faculty_student_assignments;
CREATE POLICY "Admin read all assignments"
  ON public.faculty_student_assignments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- parent_contacts
DROP POLICY IF EXISTS "Students read own parent contact" ON public.parent_contacts;
CREATE POLICY "Students read own parent contact"
  ON public.parent_contacts FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE s.id = parent_contacts.student_id AND up.id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "HOD read department parent contacts" ON public.parent_contacts;
CREATE POLICY "HOD read department parent contacts"
  ON public.parent_contacts FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.departments d ON d.id = s.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE s.id = parent_contacts.student_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin read all parent contacts" ON public.parent_contacts;
CREATE POLICY "Admin read all parent contacts"
  ON public.parent_contacts FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- leave_applications
DROP POLICY IF EXISTS "Students read own leave applications" ON public.leave_applications;
CREATE POLICY "Students read own leave applications"
  ON public.leave_applications FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE s.id = leave_applications.student_id AND up.id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Faculty read assigned leave applications" ON public.leave_applications;
CREATE POLICY "Faculty read assigned leave applications"
  ON public.leave_applications FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = leave_applications.student_id AND f.profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "HOD read department leave applications" ON public.leave_applications;
CREATE POLICY "HOD read department leave applications"
  ON public.leave_applications FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = leave_applications.department_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin read all leave applications" ON public.leave_applications;
CREATE POLICY "Admin read all leave applications"
  ON public.leave_applications FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Students insert own leave applications" ON public.leave_applications;
CREATE POLICY "Students insert own leave applications"
  ON public.leave_applications FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE s.id = leave_applications.student_id AND up.id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Faculty update assigned leave applications" ON public.leave_applications;
CREATE POLICY "Faculty update assigned leave applications"
  ON public.leave_applications FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = leave_applications.student_id AND f.profile_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = leave_applications.student_id AND f.profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "HOD update department leave applications" ON public.leave_applications;
CREATE POLICY "HOD update department leave applications"
  ON public.leave_applications FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = leave_applications.department_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = leave_applications.department_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin update all leave applications" ON public.leave_applications;
CREATE POLICY "Admin update all leave applications"
  ON public.leave_applications FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- leave_history
DROP POLICY IF EXISTS "Students read own leave history" ON public.leave_history;
CREATE POLICY "Students read own leave history"
  ON public.leave_history FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.students s ON s.id = la.student_id
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE la.id = leave_history.leave_application_id AND up.id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Faculty read assigned leave history" ON public.leave_history;
CREATE POLICY "Faculty read assigned leave history"
  ON public.leave_history FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.faculty_student_assignments fsa ON fsa.student_id = la.student_id
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE la.id = leave_history.leave_application_id AND f.profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "HOD read department leave history" ON public.leave_history;
CREATE POLICY "HOD read department leave history"
  ON public.leave_history FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.departments d ON d.id = la.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE la.id = leave_history.leave_application_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin read all leave history" ON public.leave_history;
CREATE POLICY "Admin read all leave history"
  ON public.leave_history FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- attendance
DROP POLICY IF EXISTS "Students read own attendance" ON public.attendance;
CREATE POLICY "Students read own attendance"
  ON public.attendance FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE s.id = attendance.student_id AND up.id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Faculty read assigned attendance" ON public.attendance;
CREATE POLICY "Faculty read assigned attendance"
  ON public.attendance FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = attendance.student_id AND f.profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "HOD read department attendance" ON public.attendance;
CREATE POLICY "HOD read department attendance"
  ON public.attendance FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.departments d ON d.id = s.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE s.id = attendance.student_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin read all attendance" ON public.attendance;
CREATE POLICY "Admin read all attendance"
  ON public.attendance FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- notifications
DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Admin read all notifications" ON public.notifications;
CREATE POLICY "Admin read all notifications"
  ON public.notifications FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- uploaded_documents
DROP POLICY IF EXISTS "Students read own documents" ON public.uploaded_documents;
CREATE POLICY "Students read own documents"
  ON public.uploaded_documents FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.students s ON s.id = la.student_id
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE la.id = uploaded_documents.leave_application_id AND up.id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Faculty read assigned documents" ON public.uploaded_documents;
CREATE POLICY "Faculty read assigned documents"
  ON public.uploaded_documents FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.faculty_student_assignments fsa ON fsa.student_id = la.student_id
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE la.id = uploaded_documents.leave_application_id AND f.profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "HOD read department documents" ON public.uploaded_documents;
CREATE POLICY "HOD read department documents"
  ON public.uploaded_documents FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.departments d ON d.id = la.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE la.id = uploaded_documents.leave_application_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin read all documents" ON public.uploaded_documents;
CREATE POLICY "Admin read all documents"
  ON public.uploaded_documents FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- leave_policies
DROP POLICY IF EXISTS "Leave policies viewable by all" ON public.leave_policies;
CREATE POLICY "Leave policies viewable by all"
  ON public.leave_policies FOR SELECT TO authenticated USING (true);

-- ai_predictions
DROP POLICY IF EXISTS "Students read own AI predictions" ON public.ai_predictions;
CREATE POLICY "Students read own AI predictions"
  ON public.ai_predictions FOR SELECT TO authenticated
  USING (
    student_id IS NULL OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE s.id = ai_predictions.student_id AND up.id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Faculty read assigned AI predictions" ON public.ai_predictions;
CREATE POLICY "Faculty read assigned AI predictions"
  ON public.ai_predictions FOR SELECT TO authenticated
  USING (
    student_id IS NULL OR EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = ai_predictions.student_id AND f.profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "HOD read department AI predictions" ON public.ai_predictions;
CREATE POLICY "HOD read department AI predictions"
  ON public.ai_predictions FOR SELECT TO authenticated
  USING (
    student_id IS NULL OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.departments d ON d.id = s.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE s.id = ai_predictions.student_id
        AND up.role IN ('hod','admin') AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin read all AI predictions" ON public.ai_predictions;
CREATE POLICY "Admin read all AI predictions"
  ON public.ai_predictions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- audit_logs
DROP POLICY IF EXISTS "Audit logs read by HOD and admin" ON public.audit_logs;
CREATE POLICY "Audit logs read by HOD and admin"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role IN ('hod','admin')
    )
  );

-- --------------------------------------------------------
-- Migration 008: Performance Indexes
-- --------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_leave_applications_student_id ON public.leave_applications(student_id);
CREATE INDEX IF NOT EXISTS idx_leave_applications_status ON public.leave_applications(status);
CREATE INDEX IF NOT EXISTS idx_leave_applications_submitted_at ON public.leave_applications(submitted_at);
CREATE INDEX IF NOT EXISTS idx_leave_applications_faculty_advisor ON public.leave_applications(faculty_advisor_id);
CREATE INDEX IF NOT EXISTS idx_leave_applications_hod ON public.leave_applications(hod_id);
CREATE INDEX IF NOT EXISTS idx_leave_applications_department ON public.leave_applications(department_id);
CREATE INDEX IF NOT EXISTS idx_leave_applications_leave_code ON public.leave_applications(leave_code);

CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON public.attendance(student_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance(attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_student_session ON public.attendance(student_id, attendance_date, session);

CREATE INDEX IF NOT EXISTS idx_leave_history_application ON public.leave_history(leave_application_id);
CREATE INDEX IF NOT EXISTS idx_leave_history_created_at ON public.leave_history(created_at);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, read_status);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at);

CREATE INDEX IF NOT EXISTS idx_uploaded_documents_leave_app ON public.uploaded_documents(leave_application_id);

CREATE INDEX IF NOT EXISTS idx_faculty_student_assignments_faculty ON public.faculty_student_assignments(faculty_id);
CREATE INDEX IF NOT EXISTS idx_faculty_student_assignments_student ON public.faculty_student_assignments(student_id);

CREATE INDEX IF NOT EXISTS idx_students_profile_id ON public.students(profile_id);
CREATE INDEX IF NOT EXISTS idx_students_register_number ON public.students(register_number);
CREATE INDEX IF NOT EXISTS idx_students_department ON public.students(department_id);
CREATE INDEX IF NOT EXISTS idx_students_class ON public.students(class_id);

CREATE INDEX IF NOT EXISTS idx_faculty_profile_id ON public.faculty(profile_id);
CREATE INDEX IF NOT EXISTS idx_faculty_employee_code ON public.faculty(employee_code);
CREATE INDEX IF NOT EXISTS idx_faculty_department ON public.faculty(department_id);
CREATE INDEX IF NOT EXISTS idx_faculty_is_hod ON public.faculty(is_hod);

CREATE INDEX IF NOT EXISTS idx_ai_predictions_student ON public.ai_predictions(student_id);
CREATE INDEX IF NOT EXISTS idx_ai_predictions_leave_app ON public.ai_predictions(leave_application_id);
CREATE INDEX IF NOT EXISTS idx_ai_predictions_type ON public.ai_predictions(prediction_type);
CREATE INDEX IF NOT EXISTS idx_ai_predictions_created_at ON public.ai_predictions(created_at);

CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON public.audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);

CREATE INDEX IF NOT EXISTS idx_parent_contacts_student ON public.parent_contacts(student_id);

CREATE INDEX IF NOT EXISTS idx_departments_code ON public.departments(code);
CREATE INDEX IF NOT EXISTS idx_classes_department ON public.classes(department_id);

-- --------------------------------------------------------
-- Migration 009: Supabase Storage Bucket Policies
-- --------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'leave-proofs',
  'leave-proofs',
  FALSE,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']::TEXT[]
)
ON CONFLICT (id) DO UPDATE
SET public = FALSE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Students upload own leave proofs" ON storage.objects;
CREATE POLICY "Students upload own leave proofs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'leave-proofs'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
  );

DROP POLICY IF EXISTS "Students read own leave proofs" ON storage.objects;
CREATE POLICY "Students read own leave proofs"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'leave-proofs'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
  );

DROP POLICY IF EXISTS "Faculty read assigned student documents" ON storage.objects;
CREATE POLICY "Faculty read assigned student documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'leave-proofs'
    AND EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.faculty_student_assignments fsa ON fsa.student_id = la.student_id
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE la.document_path IS NOT NULL
        AND name LIKE la.document_path || '%'
        AND f.profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "HOD read department documents" ON storage.objects;
CREATE POLICY "HOD read department documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'leave-proofs'
    AND EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.departments d ON d.id = la.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE la.document_path IS NOT NULL
        AND name LIKE la.document_path || '%'
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

DROP POLICY IF EXISTS "Admin read all documents" ON storage.objects;
CREATE POLICY "Admin read all documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'leave-proofs'
    AND EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );