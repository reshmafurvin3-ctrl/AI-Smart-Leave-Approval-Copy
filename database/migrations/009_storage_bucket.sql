-- ============================================================================
-- Migration 009: Supabase Storage Bucket Policies
-- Non-destructive: Uses ON CONFLICT for bucket, DROP/CREATE for policies
-- References existing 'leave-proofs' bucket from legacy/supabase/schema.sql
-- ============================================================================

-- Ensure the leave-proofs bucket exists (non-destructive)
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

-- Storage policies for the leave-proofs bucket

-- Students can upload files to their own folder (auth.uid() as first path segment)
DROP POLICY IF EXISTS "Students upload own leave proofs" ON storage.objects;
CREATE POLICY "Students upload own leave proofs"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'leave-proofs'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
  );

-- Students can read their own files
DROP POLICY IF EXISTS "Students read own leave proofs" ON storage.objects;
CREATE POLICY "Students read own leave proofs"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'leave-proofs'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
  );

-- Faculty can read documents for their assigned students
DROP POLICY IF EXISTS "Faculty read assigned student documents" ON storage.objects;
CREATE POLICY "Faculty read assigned student documents"
  ON storage.objects
  FOR SELECT
  TO authenticated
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

-- HOD can read documents for their department
DROP POLICY IF EXISTS "HOD read department documents" ON storage.objects;
CREATE POLICY "HOD read department documents"
  ON storage.objects
  FOR SELECT
  TO authenticated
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

-- Admin can read all documents
DROP POLICY IF EXISTS "Admin read all documents" ON storage.objects;
CREATE POLICY "Admin read all documents"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'leave-proofs'
    AND EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = (SELECT auth.uid()) AND up.role = 'admin'
    )
  );