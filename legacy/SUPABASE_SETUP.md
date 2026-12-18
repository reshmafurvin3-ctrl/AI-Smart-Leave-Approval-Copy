# Supabase Authentication Setup

## Existing project layout

This repository currently uses a static HTML/CSS/JavaScript frontend served by Express, not React. Vite is added only to bundle the existing frontend so it can use the official `@supabase/supabase-js` package. The current SQLite leave, attendance, assignment, notification, and audit data remains in place; Supabase is the authentication and profile source. This avoids duplicating the existing leave-domain tables.

The Express API verifies each Supabase access token and reads the user's role from `user_profiles`. It then links the profile to the existing SQLite domain record by username. The username in Supabase must therefore match a row in the current SQLite `users` table for that person's existing dashboard data to load.

## 1. Create the Supabase profile table

1. Open your Supabase project and choose **SQL Editor**.
2. Check whether an equivalent `public.user_profiles` table already exists. Do not create a second profile table. If it exists, make sure it has `id`, `username`, `email`, `full_name`, `role`, `department`, and `register_number`, and that `id` references `auth.users(id)`.
3. Run [`supabase/schema.sql`](supabase/schema.sql) to install the profile lookup function and private `leave-proofs` bucket policies. The profile table is created only if it does not already exist.

The SQL enables RLS. Authenticated users can read only their own profile. The `lookup_login_email` RPC returns only the email for a supplied username so the common login can use Supabase email/password authentication without exposing the profile directory through table reads.

The `leave-proofs` bucket is private and limited to PDF/JPG/JPEG/PNG files up to 5 MB. Students can upload/read only files in their own Auth UUID folder. Staff/HOD document access is issued by the Express API as a short-lived signed URL, only after checking the existing staff assignment or HOD department scope.

The student form requires proof for Medical leave; other leave types may omit it. Selecting another file replaces the current selection, and **Remove File** clears it. Uploaded bytes go to Supabase Storage; `leave_requests.support_document` stores only the private object path. Staff/HOD verification updates `document_verification`, `document_verified_by_user_id`, and `document_verified_at` in the existing SQLite leave table. No separate leave table is created.

## 2. Configure environment variables

Copy `.env.example` to `.env` in the project root and fill in:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
```

Find the URL and publishable key in the Supabase project's API settings. The `SUPABASE_SERVICE_ROLE_KEY` is used only by Express for private Storage uploads and signed URLs. Find it in Supabase API settings, store it only in the root `.env`, and never put it in frontend source, a `VITE_` variable, or any file served by Vite. `.env` is ignored by Git; do not share its contents.

## 3. Create Auth users and profiles

For each person:

1. In Supabase, open **Authentication → Users → Add user**.
2. Create the user with their real email and a temporary password. Confirm the account if email confirmation is enabled.
3. Copy the new Auth user's UUID.
4. In SQL Editor, insert the matching profile. The email must exactly match the Auth user email, and the username must match the existing SQLite `users.username` for access to that person's current leave records.

Example (replace the UUID and values with the Auth user you created):

```sql
INSERT INTO public.user_profiles
  (id, username, email, full_name, role, department, register_number)
VALUES
  ('AUTH-USER-UUID', 'student1', 'student1@college.edu', 'Aarav Sharma', 'student', 'AI & DS', '2024-AI-001');
```

Use `staff` as the role for staff, `hod` for HOD, and `admin` for administrators. The role belongs in the database profile; there is no role selector in the app.

The existing local domain usernames are `admin`, `hod`, `staff`, `student1`, and `student2`. Their current database emails are `admin@college.edu`, `hod@college.edu`, `staff@college.edu`, `student1@college.edu`, and `student2@college.edu`. Create Supabase Auth users for whichever accounts you plan to test, then add profiles with those matching usernames and emails. The old SQLite password hashes are cleared during server startup; passwords are handled by Supabase Auth only.

## 4. Install and start the app

Install dependencies:

```powershell
npm install
```

Start the Vite frontend and Express API together:

```powershell
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and `/uploads` to Express on port `3000`. To build and run the production frontend, use `npm run build` followed by `npm start`.

## 5. Test each role

Create the Auth user and matching profile for each test account, then sign in using its username and the password set in Supabase Authentication:

- Student: profile role `student`; expected route `/student-dashboard`.
- Staff: profile role `staff`; expected route `/staff-dashboard`.
- HOD: profile role `hod`; expected route `/hod-dashboard`.
- Admin: profile role `admin`; expected route `/admin-dashboard`.

Passwords are never sent to Express or stored in SQLite. Username lookup and `signInWithPassword` happen through Supabase Auth. The returned role comes from `user_profiles`.

## 6. Verify authorization

Sign in as a student, then open `/staff-dashboard`, `/hod-dashboard`, or `/admin-dashboard` directly. The app checks the Supabase session and profile, then replaces an unauthorized path with `/student-dashboard`. The Express API independently verifies the bearer token, checks the profile role, and scopes its existing SQLite queries. For example, a student request to `/api/reports` or `/api/stats` returns `403`; requests without a valid Supabase session return `401`.

Supabase RLS independently prevents one authenticated account from reading another account's profile. Do not disable RLS to make login work.