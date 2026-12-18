-- Phase 1 RLS Policies Draft (To be verified & applied in Phase 4 after inspecting live Supabase `int2` and `user_profiles`)
-- NOTE: Does NOT alter or drop policies on existing `int2` or `user_profiles` tables.

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculty ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: users read their own profile
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

-- Students: read own student record; assigned faculty / dept HOD / admin read authorized records
DROP POLICY IF EXISTS "students_select_authorized" ON public.students;
CREATE POLICY "students_select_authorized"
  ON public.students FOR SELECT TO authenticated
  USING (
    profile_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.faculty f
      WHERE f.profile_id = auth.uid() AND f.id = students.assigned_faculty_id
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.role = 'admin' OR (p.role = 'hod' AND p.department_id = students.department_id))
    )
  );

-- Leave Applications: students manage own; faculty see assigned students; HOD sees department; Admin sees all
DROP POLICY IF EXISTS "leave_apps_select_authorized" ON public.leave_applications;
CREATE POLICY "leave_apps_select_authorized"
  ON public.leave_applications FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = leave_applications.student_id AND (
        s.profile_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.faculty f WHERE f.profile_id = auth.uid() AND f.id = s.assigned_faculty_id)
        OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND (p.role = 'admin' OR (p.role = 'hod' AND p.department_id = s.department_id)))
      )
    )
  );

DROP POLICY IF EXISTS "leave_apps_insert_own_student" ON public.leave_applications;
CREATE POLICY "leave_apps_insert_own_student"
  ON public.leave_applications FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = leave_applications.student_id AND s.profile_id = auth.uid()
    )
  );

-- Attendance: student reads own; faculty/HOD/admin read authorized
DROP POLICY IF EXISTS "attendance_select_authorized" ON public.attendance;
CREATE POLICY "attendance_select_authorized"
  ON public.attendance FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = attendance.student_id AND (
        s.profile_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.faculty f WHERE f.profile_id = auth.uid() AND f.id = s.assigned_faculty_id)
        OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND (p.role = 'admin' OR (p.role = 'hod' AND p.department_id = s.department_id)))
      )
    )
  );

-- Notifications: users read/update only their own notifications
DROP POLICY IF EXISTS "notifications_own" ON public.notifications;
CREATE POLICY "notifications_own"
  ON public.notifications FOR ALL TO authenticated
  USING (recipient_profile_id = auth.uid())
  WITH CHECK (recipient_profile_id = auth.uid());
