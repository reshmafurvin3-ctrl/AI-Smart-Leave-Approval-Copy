-- ============================================================================
-- Migration 008: Performance Indexes
-- Non-destructive: CREATE INDEX IF NOT EXISTS
-- ============================================================================

-- Leave applications indexes
CREATE INDEX IF NOT EXISTS idx_leave_applications_student_id ON public.leave_applications(student_id);
CREATE INDEX IF NOT EXISTS idx_leave_applications_status ON public.leave_applications(status);
CREATE INDEX IF NOT EXISTS idx_leave_applications_submitted_at ON public.leave_applications(submitted_at);
CREATE INDEX IF NOT EXISTS idx_leave_applications_faculty_advisor ON public.leave_applications(faculty_advisor_id);
CREATE INDEX IF NOT EXISTS idx_leave_applications_hod ON public.leave_applications(hod_id);
CREATE INDEX IF NOT EXISTS idx_leave_applications_department ON public.leave_applications(department_id);
CREATE INDEX IF NOT EXISTS idx_leave_applications_leave_code ON public.leave_applications(leave_code);

-- Attendance indexes
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON public.attendance(student_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance(attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_student_session ON public.attendance(student_id, attendance_date, session);

-- Leave history indexes
CREATE INDEX IF NOT EXISTS idx_leave_history_application ON public.leave_history(leave_application_id);
CREATE INDEX IF NOT EXISTS idx_leave_history_created_at ON public.leave_history(created_at);

-- Notifications indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, read_status);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at);

-- Uploaded documents indexes
CREATE INDEX IF NOT EXISTS idx_uploaded_documents_leave_app ON public.uploaded_documents(leave_application_id);

-- Faculty-student assignments indexes
CREATE INDEX IF NOT EXISTS idx_faculty_student_assignments_faculty ON public.faculty_student_assignments(faculty_id);
CREATE INDEX IF NOT EXISTS idx_faculty_student_assignments_student ON public.faculty_student_assignments(student_id);

-- Students indexes
CREATE INDEX IF NOT EXISTS idx_students_profile_id ON public.students(profile_id);
CREATE INDEX IF NOT EXISTS idx_students_register_number ON public.students(register_number);
CREATE INDEX IF NOT EXISTS idx_students_department ON public.students(department_id);
CREATE INDEX IF NOT EXISTS idx_students_class ON public.students(class_id);

-- Faculty indexes
CREATE INDEX IF NOT EXISTS idx_faculty_profile_id ON public.faculty(profile_id);
CREATE INDEX IF NOT EXISTS idx_faculty_employee_code ON public.faculty(employee_code);
CREATE INDEX IF NOT EXISTS idx_faculty_department ON public.faculty(department_id);
CREATE INDEX IF NOT EXISTS idx_faculty_is_hod ON public.faculty(is_hod);

-- AI predictions indexes
CREATE INDEX IF NOT EXISTS idx_ai_predictions_student ON public.ai_predictions(student_id);
CREATE INDEX IF NOT EXISTS idx_ai_predictions_leave_app ON public.ai_predictions(leave_application_id);
CREATE INDEX IF NOT EXISTS idx_ai_predictions_type ON public.ai_predictions(prediction_type);
CREATE INDEX IF NOT EXISTS idx_ai_predictions_created_at ON public.ai_predictions(created_at);

-- Audit logs indexes
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON public.audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);

-- Parent contacts indexes
CREATE INDEX IF NOT EXISTS idx_parent_contacts_student ON public.parent_contacts(student_id);

-- Departments and classes indexes
CREATE INDEX IF NOT EXISTS idx_departments_code ON public.departments(code);
CREATE INDEX IF NOT EXISTS idx_classes_department ON public.classes(department_id);