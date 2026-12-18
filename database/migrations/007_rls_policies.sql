-- ============================================================================
-- Migration 007: Row Level Security Policies
-- Role-based access control for all new tables
--
-- Role mapping note: user_profiles.role uses 'staff' (DB value) which the
-- frontend normalizes to 'faculty' (see AuthContext.jsx).
-- DB roles: 'student', 'staff', 'hod', 'admin'
--
-- Access rules:
--   Students:  own records only (profile_id = auth.uid())
--   Faculty:   assigned students via faculty_student_assignments
--   HOD:       department-level (user_profiles.department matches dept name)
--   Admin:     all data
-- ============================================================================

-- Enable RLS on all new tables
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

-- Grant base SELECT permission to all authenticated users
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;

-- ============================================
-- departments : all authenticated can read
-- ============================================
DROP POLICY IF EXISTS "Departments viewable by all authenticated" ON public.departments;
CREATE POLICY "Departments viewable by all authenticated"
  ON public.departments
  FOR SELECT
  TO authenticated
  USING (true);

-- ============================================
-- classes : all authenticated can read
-- ============================================
DROP POLICY IF EXISTS "Classes viewable by all authenticated" ON public.classes;
CREATE POLICY "Classes viewable by all authenticated"
  ON public.classes
  FOR SELECT
  TO authenticated
  USING (true);

-- ============================================
-- students
-- ============================================
-- Students read their own record
DROP POLICY IF EXISTS "Students read own record" ON public.students;
CREATE POLICY "Students read own record"
  ON public.students
  FOR SELECT
  TO authenticated
  USING (profile_id = (SELECT auth.uid()));

-- Faculty read their assigned students
DROP POLICY IF EXISTS "Faculty read assigned students" ON public.students;
CREATE POLICY "Faculty read assigned students"
  ON public.students
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = students.id
        AND f.profile_id = (SELECT auth.uid())
    )
  );

-- HOD read students in their department (match by department name)
DROP POLICY IF EXISTS "HOD read department students" ON public.students;
CREATE POLICY "HOD read department students"
  ON public.students
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = students.department_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

-- Admin read all students
DROP POLICY IF EXISTS "Admin read all students" ON public.students;
CREATE POLICY "Admin read all students"
  ON public.students
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- ============================================
-- faculty
-- ============================================
-- Faculty read their own record
DROP POLICY IF EXISTS "Faculty read own record" ON public.faculty;
CREATE POLICY "Faculty read own record"
  ON public.faculty
  FOR SELECT
  TO authenticated
  USING (profile_id = (SELECT auth.uid()));

-- HOD and Admin read faculty in their department
DROP POLICY IF EXISTS "HOD read department faculty" ON public.faculty;
CREATE POLICY "HOD read department faculty"
  ON public.faculty
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = faculty.department_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

-- Admin read all faculty
DROP POLICY IF EXISTS "Admin read all faculty" ON public.faculty;
CREATE POLICY "Admin read all faculty"
  ON public.faculty
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- ============================================
-- faculty_student_assignments
-- ============================================
-- Faculty read their own assignments
DROP POLICY IF EXISTS "Faculty read own assignments" ON public.faculty_student_assignments;
CREATE POLICY "Faculty read own assignments"
  ON public.faculty_student_assignments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.faculty f
      WHERE f.id = faculty_student_assignments.faculty_id
        AND f.profile_id = (SELECT auth.uid())
    )
  );

-- HOD read assignments in their department
DROP POLICY IF EXISTS "HOD read department assignments" ON public.faculty_student_assignments;
CREATE POLICY "HOD read department assignments"
  ON public.faculty_student_assignments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = faculty_student_assignments.department_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

-- Admin read all assignments
DROP POLICY IF EXISTS "Admin read all assignments" ON public.faculty_student_assignments;
CREATE POLICY "Admin read all assignments"
  ON public.faculty_student_assignments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- ============================================
-- parent_contacts
-- ============================================
-- Students read their own parent contact
DROP POLICY IF EXISTS "Students read own parent contact" ON public.parent_contacts;
CREATE POLICY "Students read own parent contact"
  ON public.parent_contacts
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE s.id = parent_contacts.student_id
        AND up.id = (SELECT auth.uid())
    )
  );

-- HOD read parent contacts in their department
DROP POLICY IF EXISTS "HOD read department parent contacts" ON public.parent_contacts;
CREATE POLICY "HOD read department parent contacts"
  ON public.parent_contacts
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.departments d ON d.id = s.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE s.id = parent_contacts.student_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

-- Admin read all parent contacts
DROP POLICY IF EXISTS "Admin read all parent contacts" ON public.parent_contacts;
CREATE POLICY "Admin read all parent contacts"
  ON public.parent_contacts
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- ============================================
-- leave_applications
-- ============================================
-- Students read their own applications
DROP POLICY IF EXISTS "Students read own leave applications" ON public.leave_applications;
CREATE POLICY "Students read own leave applications"
  ON public.leave_applications
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE s.id = leave_applications.student_id
        AND up.id = (SELECT auth.uid())
    )
  );

-- Faculty read assigned students' applications
DROP POLICY IF EXISTS "Faculty read assigned leave applications" ON public.leave_applications;
CREATE POLICY "Faculty read assigned leave applications"
  ON public.leave_applications
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = leave_applications.student_id
        AND f.profile_id = (SELECT auth.uid())
    )
  );

-- HOD read department applications
DROP POLICY IF EXISTS "HOD read department leave applications" ON public.leave_applications;
CREATE POLICY "HOD read department leave applications"
  ON public.leave_applications
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = leave_applications.department_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

-- Admin read all applications
DROP POLICY IF EXISTS "Admin read all leave applications" ON public.leave_applications;
CREATE POLICY "Admin read all leave applications"
  ON public.leave_applications
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- Students insert their own applications
DROP POLICY IF EXISTS "Students insert own leave applications" ON public.leave_applications;
CREATE POLICY "Students insert own leave applications"
  ON public.leave_applications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE s.id = leave_applications.student_id
        AND up.id = (SELECT auth.uid())
    )
  );

-- Faculty update status/remarks on assigned applications
DROP POLICY IF EXISTS "Faculty update assigned leave applications" ON public.leave_applications;
CREATE POLICY "Faculty update assigned leave applications"
  ON public.leave_applications
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = leave_applications.student_id
        AND f.profile_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = leave_applications.student_id
        AND f.profile_id = (SELECT auth.uid())
    )
  );

-- HOD update department applications
DROP POLICY IF EXISTS "HOD update department leave applications" ON public.leave_applications;
CREATE POLICY "HOD update department leave applications"
  ON public.leave_applications
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = leave_applications.department_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.departments d
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE d.id = leave_applications.department_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

-- Admin update all applications
DROP POLICY IF EXISTS "Admin update all leave applications" ON public.leave_applications;
CREATE POLICY "Admin update all leave applications"
  ON public.leave_applications
  FOR UPDATE
  TO authenticated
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

-- ============================================
-- leave_history
-- ============================================
-- Students read history for their own applications
DROP POLICY IF EXISTS "Students read own leave history" ON public.leave_history;
CREATE POLICY "Students read own leave history"
  ON public.leave_history
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.students s ON s.id = la.student_id
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE la.id = leave_history.leave_application_id
        AND up.id = (SELECT auth.uid())
    )
  );

-- Faculty read history for assigned students
DROP POLICY IF EXISTS "Faculty read assigned leave history" ON public.leave_history;
CREATE POLICY "Faculty read assigned leave history"
  ON public.leave_history
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.faculty_student_assignments fsa ON fsa.student_id = la.student_id
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE la.id = leave_history.leave_application_id
        AND f.profile_id = (SELECT auth.uid())
    )
  );

-- HOD read history for department applications
DROP POLICY IF EXISTS "HOD read department leave history" ON public.leave_history;
CREATE POLICY "HOD read department leave history"
  ON public.leave_history
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.departments d ON d.id = la.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE la.id = leave_history.leave_application_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

-- Admin read all history
DROP POLICY IF EXISTS "Admin read all leave history" ON public.leave_history;
CREATE POLICY "Admin read all leave history"
  ON public.leave_history
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- ============================================
-- attendance
-- ============================================
-- Students read their own attendance
DROP POLICY IF EXISTS "Students read own attendance" ON public.attendance;
CREATE POLICY "Students read own attendance"
  ON public.attendance
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE s.id = attendance.student_id
        AND up.id = (SELECT auth.uid())
    )
  );

-- Faculty read assigned students' attendance
DROP POLICY IF EXISTS "Faculty read assigned attendance" ON public.attendance;
CREATE POLICY "Faculty read assigned attendance"
  ON public.attendance
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = attendance.student_id
        AND f.profile_id = (SELECT auth.uid())
    )
  );

-- HOD read department attendance
DROP POLICY IF EXISTS "HOD read department attendance" ON public.attendance;
CREATE POLICY "HOD read department attendance"
  ON public.attendance
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.departments d ON d.id = s.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE s.id = attendance.student_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

-- Admin read all attendance
DROP POLICY IF EXISTS "Admin read all attendance" ON public.attendance;
CREATE POLICY "Admin read all attendance"
  ON public.attendance
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- ============================================
-- notifications
-- ============================================
-- Users read their own notifications
DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Admin read all notifications
DROP POLICY IF EXISTS "Admin read all notifications" ON public.notifications;
CREATE POLICY "Admin read all notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- ============================================
-- uploaded_documents
-- ============================================
-- Students read their own documents
DROP POLICY IF EXISTS "Students read own documents" ON public.uploaded_documents;
CREATE POLICY "Students read own documents"
  ON public.uploaded_documents
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.students s ON s.id = la.student_id
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE la.id = uploaded_documents.leave_application_id
        AND up.id = (SELECT auth.uid())
    )
  );

-- Faculty read assigned students' documents
DROP POLICY IF EXISTS "Faculty read assigned documents" ON public.uploaded_documents;
CREATE POLICY "Faculty read assigned documents"
  ON public.uploaded_documents
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.faculty_student_assignments fsa ON fsa.student_id = la.student_id
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE la.id = uploaded_documents.leave_application_id
        AND f.profile_id = (SELECT auth.uid())
    )
  );

-- HOD read department documents
DROP POLICY IF EXISTS "HOD read department documents" ON public.uploaded_documents;
CREATE POLICY "HOD read department documents"
  ON public.uploaded_documents
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leave_applications la
      JOIN public.departments d ON d.id = la.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE la.id = uploaded_documents.leave_application_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

-- Admin read all documents
DROP POLICY IF EXISTS "Admin read all documents" ON public.uploaded_documents;
CREATE POLICY "Admin read all documents"
  ON public.uploaded_documents
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- ============================================
-- leave_policies
-- ============================================
-- All authenticated can view policies
DROP POLICY IF EXISTS "Leave policies viewable by all" ON public.leave_policies;
CREATE POLICY "Leave policies viewable by all"
  ON public.leave_policies
  FOR SELECT
  TO authenticated
  USING (true);

-- ============================================
-- ai_predictions
-- ============================================
-- Students read their own predictions
DROP POLICY IF EXISTS "Students read own AI predictions" ON public.ai_predictions;
CREATE POLICY "Students read own AI predictions"
  ON public.ai_predictions
  FOR SELECT
  TO authenticated
  USING (
    student_id IS NULL OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_profiles up ON up.id = s.profile_id
      WHERE s.id = ai_predictions.student_id
        AND up.id = (SELECT auth.uid())
    )
  );

-- Faculty read predictions for assigned students
DROP POLICY IF EXISTS "Faculty read assigned AI predictions" ON public.ai_predictions;
CREATE POLICY "Faculty read assigned AI predictions"
  ON public.ai_predictions
  FOR SELECT
  TO authenticated
  USING (
    student_id IS NULL OR EXISTS (
      SELECT 1 FROM public.faculty_student_assignments fsa
      JOIN public.faculty f ON f.id = fsa.faculty_id
      WHERE fsa.student_id = ai_predictions.student_id
        AND f.profile_id = (SELECT auth.uid())
    )
  );

-- HOD read department predictions
DROP POLICY IF EXISTS "HOD read department AI predictions" ON public.ai_predictions;
CREATE POLICY "HOD read department AI predictions"
  ON public.ai_predictions
  FOR SELECT
  TO authenticated
  USING (
    student_id IS NULL OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.departments d ON d.id = s.department_id
      JOIN public.user_profiles up ON up.id = (SELECT auth.uid())
      WHERE s.id = ai_predictions.student_id
        AND up.role IN ('hod','admin')
        AND up.department = d.name
    )
  );

-- Admin read all predictions
DROP POLICY IF EXISTS "Admin read all AI predictions" ON public.ai_predictions;
CREATE POLICY "Admin read all AI predictions"
  ON public.ai_predictions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );

-- ============================================
-- audit_logs
-- ============================================
-- HOD and Admin read audit logs
DROP POLICY IF EXISTS "Audit logs read by HOD and admin" ON public.audit_logs;
CREATE POLICY "Audit logs read by HOD and admin"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role IN ('hod','admin')
    )
  );