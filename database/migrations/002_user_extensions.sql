-- ============================================================================
-- Migration 002: User Role Extensions
-- Students, Faculty, Faculty-Student Assignments, Parent Contacts
-- References public.user_profiles (existing table from legacy schema)
-- Non-destructive: CREATE TABLE IF NOT EXISTS
-- ============================================================================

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