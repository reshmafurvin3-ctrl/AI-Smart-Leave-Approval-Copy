require('dotenv').config();

const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const Database = require('better-sqlite3');
const { randomUUID } = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const { calculateLeaveDays, normalizeReason, reasonMatchScore, getLeaveBalance, getRiskLevel, getAttendanceImpact } = require('./utils/leaveLogic');

const app = express();
const port = process.env.PORT || 3000;
const rootDir = __dirname;
const dbDir = path.join(rootDir, 'data');
const dbPath = path.join(dbDir, 'smart_leave.db');
const distDir = path.join(rootDir, 'dist');
const frontendDir = fs.existsSync(distDir) ? distDir : path.join(rootDir, 'public');
const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabasePublishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const leaveProofBucket = 'leave-proofs';

fs.mkdirSync(dbDir, { recursive: true });
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');
const supabaseStorage = supabaseUrl && supabaseServiceRoleKey
  ? createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  : null;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const allowedTypes = {
      '.pdf': 'application/pdf',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
    };
    if (allowedTypes[extension] === file.mimetype) return cb(null, true);
    cb(new Error('Choose a PDF, JPG, JPEG, or PNG document.'));
  }
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(frontendDir));

function parseLeaveDocument(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  upload.single('document')(req, res, (error) => {
    if (!error) return next();
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Document must be 5 MB or smaller.'
      : error.message || 'Unable to process the uploaded document.';
    return res.status(400).json({ message });
  });
}

function hasValidProofSignature(file) {
  if (!file?.buffer) return false;
  const extension = path.extname(file.originalname).toLowerCase();
  if (extension === '.pdf') return file.buffer.subarray(0, 5).toString() === '%PDF-';
  if (extension === '.jpg' || extension === '.jpeg') {
    return file.buffer[0] === 0xff && file.buffer[1] === 0xd8 && file.buffer[2] === 0xff;
  }
  if (extension === '.png') return file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return false;
}

function createLeaveId() {
  const year = new Date().getFullYear();
  const count = db.prepare('SELECT COUNT(*) as total FROM leave_requests').get().total + 1;
  return `LV-${year}-${String(count).padStart(5, '0')}`;
}

function getUserSafe(user) {
  if (!user) return null;
  const department = db.prepare('SELECT * FROM departments WHERE id = ?').get(user.department_id);
  return {
    id: user.id,
    username: user.username,
    first_name: user.first_name,
    last_name: user.last_name,
    full_name: user.profile_full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim(),
    email: user.email,
    role: user.role,
    department_id: user.department_id,
    department_name: user.profile_department || (department ? department.name : null),
    register_number: user.profile_register_number || null,
    student_id: user.student_id,
    staff_id: user.staff_id,
    hod_id: user.hod_id,
    is_active: user.is_active,
  };
}

async function requireAuth(req, res, next) {
  const accessToken = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return res.status(401).json({ message: 'Authentication required.' });
  if (!supabaseUrl || !supabasePublishableKey) {
    return res.status(503).json({ message: 'Unable to connect to the server. Please try again.' });
  }

  try {
    const supabase = createClient(supabaseUrl, supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: authData, error: authError } = await supabase.auth.getUser(accessToken);
    if (authError || !authData?.user) return res.status(401).json({ message: 'Authentication required.' });

    const { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select('id, username, email, full_name, role, department, register_number')
      .eq('id', authData.user.id)
      .maybeSingle();
    if (profileError) return res.status(503).json({ message: 'Unable to connect to the server. Please try again.' });
    if (!profile || !['student', 'staff', 'hod', 'admin'].includes(profile.role)) {
      return res.status(403).json({ message: 'Your account does not have an authorized profile.' });
    }

    const localUser = db.prepare('SELECT * FROM users WHERE lower(username) = lower(?)').get(profile.username);
    if (!localUser || !localUser.is_active) {
      return res.status(403).json({ message: 'Your account is not linked to an active system profile.' });
    }

    const nameParts = (profile.full_name || '').trim().split(/\s+/).filter(Boolean);
    req.user = {
      ...localUser,
      username: profile.username,
      email: profile.email || authData.user.email,
      first_name: nameParts[0] || localUser.first_name,
      last_name: nameParts.slice(1).join(' ') || localUser.last_name,
      profile_full_name: profile.full_name,
      role: profile.role,
      profile_department: profile.department,
      profile_register_number: profile.register_number,
    };
    req.supabaseProfile = profile;
    return next();
  } catch (error) {
    return res.status(503).json({ message: 'Unable to connect to the server. Please try again.' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to access this resource.' });
    }
    next();
  };
}

function getRoleDataScope(user) {
  if (user.role === 'staff') {
    const staffRecord = db.prepare('SELECT id FROM staff WHERE user_id = ?').get(user.id);
    const studentIds = staffRecord
      ? db.prepare('SELECT student_id FROM staff_student_assignments WHERE staff_id = ?').all(staffRecord.id).map((row) => row.student_id)
      : [];
    if (!studentIds.length) return { studentFilter: '1 = 0', requestFilter: '1 = 0', params: [] };
    const placeholders = studentIds.map(() => '?').join(',');
    return {
      studentFilter: `id IN (${placeholders})`,
      requestFilter: `student_id IN (${placeholders})`,
      params: studentIds,
    };
  }
  if (user.role === 'hod') {
    const hodRecord = db.prepare('SELECT department_id FROM hods WHERE user_id = ?').get(user.id);
    if (!hodRecord) return { studentFilter: '1 = 0', requestFilter: '1 = 0', params: [] };
    return {
      studentFilter: 'department_id = ?',
      requestFilter: 'student_id IN (SELECT id FROM students WHERE department_id = ?)',
      params: [hodRecord.department_id],
    };
  }
  return { studentFilter: '1 = 1', requestFilter: '1 = 1', params: [] };
}

function canAccessLeaveDocument(user, leave) {
  const student = db.prepare('SELECT user_id, department_id FROM students WHERE id = ?').get(leave.student_id);
  if (!student) return false;
  if (user.role === 'student') return student.user_id === user.id;
  if (user.role === 'staff') {
    const staffRecord = db.prepare('SELECT id FROM staff WHERE user_id = ?').get(user.id);
    return Boolean(staffRecord && db.prepare('SELECT 1 FROM staff_student_assignments WHERE staff_id = ? AND student_id = ?').get(staffRecord.id, leave.student_id));
  }
  if (user.role === 'hod') {
    const hodRecord = db.prepare('SELECT department_id FROM hods WHERE user_id = ?').get(user.id);
    return Boolean(hodRecord && hodRecord.department_id === student.department_id);
  }
  return user.role === 'admin';
}

function approveLeaveBalance(studentId) {
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);
  if (!student) return 0;
  const approved = db.prepare("SELECT COALESCE(SUM(leave_days), 0) as total FROM leave_requests WHERE student_id = ? AND status IN ('HOD_APPROVED', 'STAFF_APPROVED')").get(studentId).total || 0;
  const totalAllowed = Number(student.total_leave_allowed || 12);
  return { totalAllowed, leaveTaken: approved, remaining: Math.max(totalAllowed - approved, 0) };
}

function buildStudentMetrics(studentId) {
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);
  if (!student) return null;
  const attendance = Number(student.attendance_percentage || 0);
  const totalWorkingDays = Number(student.total_working_days || 0);
  const presentDays = Number(student.present_days || 0);
  const absentDays = Number(student.absent_days || 0);
  const approved = db.prepare("SELECT COALESCE(SUM(leave_days), 0) as total FROM leave_requests WHERE student_id = ? AND status IN ('HOD_APPROVED', 'STAFF_APPROVED')").get(studentId).total || 0;
  const pending = db.prepare("SELECT COUNT(*) as total FROM leave_requests WHERE student_id = ? AND status IN ('SUBMITTED', 'UNDER_REVIEW', 'STAFF_APPROVED')").get(studentId).total || 0;
  const approvedRequests = db.prepare("SELECT COUNT(*) as total FROM leave_requests WHERE student_id = ? AND status = 'HOD_APPROVED'").get(studentId).total || 0;
  const rejectedRequests = db.prepare("SELECT COUNT(*) as total FROM leave_requests WHERE student_id = ? AND status IN ('HOD_REJECTED', 'STAFF_REJECTED')").get(studentId).total || 0;
  const risk = getRiskLevel({ attendance, adverseEvents: Number(student.adverse_events || 0) });
  const balance = getLeaveBalance({ totalAllowed: Number(student.total_leave_allowed || 12), approvedLeaves: [approved], pendingLeaves: [pending], rejectedLeaves: [rejectedRequests] });
  return {
    student,
    attendance,
    totalWorkingDays,
    presentDays,
    absentDays,
    approvedLeaveDaysTaken: approved,
    remainingLeaveBalance: balance.remaining,
    pendingLeaveRequests: pending,
    approvedLeaveRequests: approvedRequests,
    rejectedLeaveRequests: rejectedRequests,
    riskLevel: risk,
    totalLeaveAllowed: balance.totalAllowed,
  };
}

function getReasonHistory(studentId) {
  return db.prepare('SELECT reason, status, created_at FROM leave_requests WHERE student_id = ? ORDER BY created_at DESC LIMIT 20').all(studentId);
}

function getSimilarReasonCount(studentId, newReason) {
  const history = getReasonHistory(studentId);
  let count = 0;
  for (const item of history) {
    const score = reasonMatchScore(item.reason, newReason);
    if (score >= 0.75) count += 1;
  }
  return count;
}

function getOverlaps(studentId, startDate, endDate) {
  return db.prepare(`
    SELECT * FROM leave_requests
    WHERE student_id = ? AND status NOT IN ('CANCELLED','HOD_REJECTED','STAFF_REJECTED')
      AND start_date <= ? AND end_date >= ?
  `).all(studentId, endDate, startDate);
}

function createNotification(userId, title, message, leaveId = null, type = 'INFO') {
  db.prepare(`
    INSERT INTO notifications (user_id, title, message, leave_id, type, read_status, created_at)
    VALUES (?, ?, ?, ?, ?, 0, datetime('now'))
  `).run(userId, title, message, leaveId, type);
}

function getRequiredAttendanceWarning(currentAttendance, leaveDays) {
  const preview = getAttendanceImpact(currentAttendance, leaveDays);
  return preview.status;
}

function getLeaveRequestDetails(leaveId) {
  const row = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(leaveId);
  if (!row) return null;
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(row.student_id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(row.student_id);
  return { ...row, student, user };
}

function logAudit(action, userId, role, relatedRecord, previousValue = null, newValue = null) {
  db.prepare(`
    INSERT INTO audit_logs (user_id, role, action, date_time, related_record, previous_value, new_value)
    VALUES (?, ?, ?, datetime('now'), ?, ?, ?)
  `).run(userId, role, action, relatedRecord, previousValue, newValue);
}

function seedDatabase() {
  const exists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").get();
  if (exists) return;

  db.exec(`
    CREATE TABLE departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      code TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE,
      email TEXT UNIQUE,
      first_name TEXT,
      last_name TEXT,
      role TEXT,
      department_id INTEGER,
      student_id INTEGER,
      staff_id INTEGER,
      hod_id INTEGER,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      register_number TEXT,
      department_id INTEGER,
      year TEXT,
      total_leave_allowed INTEGER DEFAULT 12,
      attendance_percentage REAL DEFAULT 0,
      total_working_days INTEGER DEFAULT 0,
      present_days INTEGER DEFAULT 0,
      absent_days INTEGER DEFAULT 0,
      adverse_events INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE staff (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      department_id INTEGER,
      designation TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE hods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      department_id INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE staff_student_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_id INTEGER,
      student_id INTEGER,
      department_id INTEGER,
      assigned_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      leave_id TEXT UNIQUE,
      student_id INTEGER,
      staff_id INTEGER,
      hod_id INTEGER,
      leave_type TEXT,
      start_date TEXT,
      end_date TEXT,
      leave_days INTEGER,
      reason TEXT,
      emergency_mode TEXT,
      support_document TEXT,
      additional_description TEXT,
      status TEXT DEFAULT 'SUBMITTED',
      risk_level TEXT DEFAULT 'LOW',
      suspicious_level TEXT DEFAULT 'NORMAL',
      staff_recommendation TEXT,
      staff_remarks TEXT,
      hod_remarks TEXT,
      document_verification TEXT DEFAULT 'PENDING',
      document_verified_by_user_id INTEGER,
      document_verified_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE leave_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      leave_id TEXT,
      user_id INTEGER,
      role TEXT,
      action TEXT,
      previous_status TEXT,
      new_status TEXT,
      remarks TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      title TEXT,
      message TEXT,
      leave_id TEXT,
      type TEXT,
      read_status INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      role TEXT,
      action TEXT,
      date_time TEXT,
      related_record TEXT,
      previous_value TEXT,
      new_value TEXT
    );
  `);

  const deptId = db.prepare('INSERT INTO departments (name, code) VALUES (?, ?)').run('AI & DS', 'AI-DS').lastInsertRowid;

  const adminUserId = db.prepare('INSERT INTO users (username, email, first_name, last_name, role, department_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run('admin', 'admin@college.edu', 'System', 'Admin', 'admin', deptId).lastInsertRowid;

  const hodUserId = db.prepare('INSERT INTO users (username, email, first_name, last_name, role, department_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run('hod', 'hod@college.edu', 'Dr. Kumar', 'R', 'hod', deptId).lastInsertRowid;

  const staffUserId = db.prepare('INSERT INTO users (username, email, first_name, last_name, role, department_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run('staff', 'staff@college.edu', 'Priya', 'Nair', 'staff', deptId).lastInsertRowid;

  const studentUserId = db.prepare('INSERT INTO users (username, email, first_name, last_name, role, department_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run('student1', 'student1@college.edu', 'Aarav', 'Sharma', 'student', deptId).lastInsertRowid;

  const hodId = db.prepare('INSERT INTO hods (user_id, department_id) VALUES (?, ?)').run(hodUserId, deptId).lastInsertRowid;
  const staffId = db.prepare('INSERT INTO staff (user_id, department_id, designation) VALUES (?, ?, ?)').run(staffUserId, deptId, 'Assistant Professor').lastInsertRowid;
  const studentId = db.prepare('INSERT INTO students (user_id, register_number, department_id, year, total_leave_allowed, attendance_percentage, total_working_days, present_days, absent_days, adverse_events) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(studentUserId, '2024-AI-001', deptId, 'III', 12, 82, 100, 82, 18, 1).lastInsertRowid;

  db.prepare('UPDATE users SET hod_id = ?, staff_id = ?, student_id = ? WHERE id = ?').run(hodId, staffId, studentId, studentUserId);
  db.prepare('INSERT INTO users (username, email, first_name, last_name, role, department_id, student_id) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('student2', 'student2@college.edu', 'Riya', 'Verma', 'student', deptId, studentId + 1);

  db.prepare('INSERT INTO staff_student_assignments (staff_id, student_id, department_id) VALUES (?, ?, ?)').run(staffId, studentId, deptId);

  const leaveRequestId = db.prepare('INSERT INTO leave_requests (leave_id, student_id, staff_id, hod_id, leave_type, start_date, end_date, leave_days, reason, emergency_mode, support_document, additional_description, status, risk_level, suspicious_level, staff_recommendation, staff_remarks, hod_remarks, document_verification) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run('LV-2026-00001', studentId, staffId, hodId, 'Medical', '2026-10-01', '2026-10-03', 3, 'Suffering from fever', 'NORMAL', null, 'Need rest', 'HOD_APPROVED', 'LOW', 'NORMAL', 'Approved', 'Recommended after review', 'Final approval granted', 'VERIFIED');

  db.prepare('INSERT INTO leave_history (leave_id, user_id, role, action, previous_status, new_status, remarks) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('LV-2026-00001', staffUserId, 'staff', 'Staff Approved', 'SUBMITTED', 'STAFF_APPROVED', 'Recommended after review');

  db.prepare('INSERT INTO leave_history (leave_id, user_id, role, action, previous_status, new_status, remarks) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('LV-2026-00001', hodUserId, 'hod', 'HOD Approved', 'STAFF_APPROVED', 'HOD_APPROVED', 'Final approval granted');

  db.prepare('INSERT INTO notifications (user_id, title, message, leave_id, type) VALUES (?, ?, ?, ?, ?)')
    .run(studentUserId, 'Leave approved', 'Your leave request LV-2026-00001 was approved.', 'LV-2026-00001', 'SUCCESS');

  db.prepare("INSERT INTO audit_logs (user_id, role, action, date_time, related_record, previous_value, new_value) VALUES (?, ?, ?, datetime('now'), ?, ?, ?)")
    .run(adminUserId, 'admin', 'Login', 'system', 'admin login', 'NA', 'Successful');
}

seedDatabase();

const leaveColumnNames = new Set(db.pragma('table_info(leave_requests)').map((column) => column.name));
if (!leaveColumnNames.has('document_verified_by_user_id')) {
  db.exec('ALTER TABLE leave_requests ADD COLUMN document_verified_by_user_id INTEGER');
}
if (!leaveColumnNames.has('document_verified_at')) {
  db.exec('ALTER TABLE leave_requests ADD COLUMN document_verified_at TEXT');
}

if (db.pragma('table_info(users)').some((column) => column.name === 'password_hash')) {
  db.prepare('UPDATE users SET password_hash = NULL').run();
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(400).json({ message: err.message || 'Bad request.' });
});

app.get('/api/me', requireAuth, (req, res) => {
  const user = getUserSafe(req.user);
  res.json({ user });
});

app.post('/api/auth/login-audit', requireAuth, (req, res) => {
  logAudit('Login', req.user.id, req.user.role, 'session', null, 'Supabase login successful');
  res.json({ message: 'Login recorded.' });
});

app.get('/api/dashboard', requireAuth, (req, res) => {
  const user = getUserSafe(req.user);
  const role = user.role;

  if (role === 'student') {
    const student = db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id);
    if (!student) return res.status(404).json({ message: 'Student profile not found.' });
    const metrics = buildStudentMetrics(student.id);
    const requests = db.prepare(`
      SELECT leave_requests.*,
        (SELECT username FROM users WHERE id = document_verified_by_user_id) AS document_verified_by_username
      FROM leave_requests WHERE student_id = ? ORDER BY created_at DESC
    `).all(student.id);
    const notifications = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10').all(user.id);
    return res.json({ user, dashboard: { ...metrics, requests, notifications } });
  }

  if (role === 'staff') {
    const staffRecord = db.prepare('SELECT * FROM staff WHERE user_id = ?').get(user.id);
    if (!staffRecord) return res.status(404).json({ message: 'Staff profile not found.' });
    const assignedIds = db.prepare('SELECT student_id FROM staff_student_assignments WHERE staff_id = ?').all(staffRecord.id).map(item => item.student_id);
    const students = assignedIds.length ? db.prepare(`
      SELECT s.*, u.first_name, u.last_name
      FROM students s LEFT JOIN users u ON u.id = s.user_id
      WHERE s.id IN (${assignedIds.map(() => '?').join(',')})
    `).all(...assignedIds) : [];
    const leaveRequests = assignedIds.length ? db.prepare(`
      SELECT lr.*, s.register_number, u.first_name AS student_first_name, u.last_name AS student_last_name,
        TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, '')) AS student_name,
        (SELECT username FROM users WHERE id = lr.document_verified_by_user_id) AS document_verified_by_username
      FROM leave_requests lr
      JOIN students s ON s.id = lr.student_id
      LEFT JOIN users u ON u.id = s.user_id
      WHERE lr.student_id IN (${assignedIds.map(() => '?').join(',')})
      ORDER BY lr.created_at DESC
    `).all(...assignedIds) : [];
    const notifications = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10').all(user.id);
    return res.json({ user, dashboard: { students, leaveRequests, notifications } });
  }

  if (role === 'hod') {
    const hodRecord = db.prepare('SELECT * FROM hods WHERE user_id = ?').get(user.id);
    if (!hodRecord) return res.status(404).json({ message: 'HOD profile not found.' });
    const departmentId = hodRecord ? hodRecord.department_id : user.department_id;
    const departmentStudents = db.prepare(`
      SELECT s.*, u.first_name, u.last_name
      FROM students s LEFT JOIN users u ON u.id = s.user_id
      WHERE s.department_id = ? ORDER BY u.last_name, u.first_name
    `).all(departmentId);
    const staffList = db.prepare(`
      SELECT st.*, u.first_name, u.last_name
      FROM staff st LEFT JOIN users u ON u.id = st.user_id
      WHERE st.department_id = ? ORDER BY u.last_name, u.first_name
    `).all(departmentId);
    const requests = db.prepare(`
      SELECT lr.*, s.register_number, u.first_name AS student_first_name, u.last_name AS student_last_name,
        TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, '')) AS student_name,
        (SELECT username FROM users WHERE id = lr.document_verified_by_user_id) AS document_verified_by_username
      FROM leave_requests lr
      JOIN students s ON s.id = lr.student_id
      LEFT JOIN users u ON u.id = s.user_id
      WHERE s.department_id = ? ORDER BY lr.created_at DESC
    `).all(departmentId);
    const notifications = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10').all(user.id);
    const departmentUserIds = db.prepare("SELECT id FROM users WHERE department_id = ? AND role IN ('student', 'staff', 'hod')").all(departmentId).map((item) => item.id);
    const auditLogs = departmentUserIds.length ? db.prepare(`
      SELECT * FROM audit_logs WHERE user_id IN (${departmentUserIds.map(() => '?').join(',')})
      ORDER BY date_time DESC LIMIT 50
    `).all(...departmentUserIds) : [];
    return res.json({ user, dashboard: { departmentStudents, staffList, leaveRequests: requests, notifications, auditLogs } });
  }

  if (role !== 'admin') return res.status(403).json({ message: 'You do not have permission to access this dashboard.' });

  const stats = {
    totalStudents: db.prepare('SELECT COUNT(*) as total FROM students').get().total,
    totalStaff: db.prepare('SELECT COUNT(*) as total FROM staff').get().total,
    pending: db.prepare("SELECT COUNT(*) as total FROM leave_requests WHERE status IN ('SUBMITTED','UNDER_REVIEW','STAFF_APPROVED')").get().total,
    approved: db.prepare("SELECT COUNT(*) as total FROM leave_requests WHERE status = 'HOD_APPROVED'").get().total,
    rejected: db.prepare("SELECT COUNT(*) as total FROM leave_requests WHERE status IN ('HOD_REJECTED','STAFF_REJECTED')").get().total,
    emergency: db.prepare("SELECT COUNT(*) as total FROM leave_requests WHERE emergency_mode = 'EMERGENCY'").get().total,
    suspicious: db.prepare("SELECT COUNT(*) as total FROM leave_requests WHERE suspicious_level = 'HIGH_RISK' OR suspicious_level = 'SUSPICIOUS'").get().total
  };
  return res.json({ user, dashboard: stats });
});

app.post('/api/leave/apply', requireAuth, requireRole('student'), parseLeaveDocument, async (req, res) => {
  const user = getUserSafe(req.user);

  const student = db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id);
  if (!student) return res.status(404).json({ message: 'Student record not found.' });

  const { leaveType, startDate, endDate, reason, emergencyMode = 'NORMAL', additionalDescription = '' } = req.body;
  const leaveDays = calculateLeaveDays(startDate, endDate);
  if (!leaveType || !startDate || !endDate || !reason) {
    return res.status(400).json({ message: 'Leave type, dates, and reason are required.' });
  }
  if (leaveDays <= 0) {
    return res.status(400).json({ message: 'Invalid leave duration. End date must be after the start date.' });
  }
  if (String(leaveType).trim().toLowerCase() === 'medical' && !req.file) {
    return res.status(400).json({ message: 'Attach proof for medical leave.' });
  }

  const overlap = getOverlaps(student.id, startDate, endDate);
  if (overlap.length) {
    return res.status(400).json({ message: 'This leave overlaps an existing approved or pending leave request.' });
  }

  const similarCount = getSimilarReasonCount(student.id, reason);
  if (similarCount >= 3) {
    return res.status(400).json({ message: 'Repeated/similar leave reason limit exceeded. This reason has already been used 3 times.' });
  }

  const approvedTotal = db.prepare("SELECT COALESCE(SUM(leave_days), 0) as total FROM leave_requests WHERE student_id = ? AND status IN ('HOD_APPROVED', 'STAFF_APPROVED')").get(student.id).total || 0;
  const balance = getLeaveBalance({ totalAllowed: Number(student.total_leave_allowed || 12), approvedLeaves: [approvedTotal] });
  if (leaveDays > balance.remaining) {
    return res.status(400).json({ message: 'Leave duration exceeds the available leave balance.' });
  }

  const leaveId = createLeaveId();
  const risk = getRiskLevel({ attendance: Number(student.attendance_percentage || 0), adverseEvents: Number(student.adverse_events || 0) });
  const suspicious = leaveDays >= 3 || similarCount >= 2 || Number(student.attendance_percentage || 0) < 75 ? 'SUSPICIOUS' : 'NORMAL';
  let documentPath = '';

  if (req.file) {
    if (!supabaseStorage) return res.status(503).json({ message: 'Document storage is not configured.' });
    if (!hasValidProofSignature(req.file)) return res.status(400).json({ message: 'The selected file does not match its file type.' });
    const extension = path.extname(req.file.originalname).toLowerCase();
    documentPath = `${req.supabaseProfile.id}/${leaveId}-${randomUUID()}${extension}`;
    let uploadError;
    try {
      ({ error: uploadError } = await supabaseStorage.storage
        .from(leaveProofBucket)
        .upload(documentPath, req.file.buffer, { contentType: req.file.mimetype, upsert: false }));
    } catch (error) {
      uploadError = error;
    }
    if (uploadError) {
      documentPath = '';
      return res.status(503).json({ message: 'Unable to store the document. Please try again.' });
    }
  }

  try {
    db.prepare(`
      INSERT INTO leave_requests (
        leave_id, student_id, leave_type, start_date, end_date, leave_days, reason,
        emergency_mode, support_document, additional_description, status, risk_level,
        suspicious_level, document_verification, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', ?, ?, ?, datetime('now'), datetime('now'))
    `).run(leaveId, student.id, leaveType, startDate, endDate, leaveDays, reason, emergencyMode, documentPath, additionalDescription, risk, suspicious, documentPath ? 'PENDING' : 'NOT_REQUIRED');
  } catch (error) {
    if (documentPath) {
      try {
        await supabaseStorage.storage.from(leaveProofBucket).remove([documentPath]);
      } catch (cleanupError) {
        console.error('Unable to remove orphaned leave proof after submission failure.');
      }
    }
    return res.status(500).json({ message: 'Unable to submit the leave request. Please try again.' });
  }

  const staffMatch = db.prepare(`
    SELECT u.id AS user_id
    FROM staff_student_assignments assignment
    JOIN staff ON staff.id = assignment.staff_id
    JOIN users u ON u.id = staff.user_id
    WHERE assignment.student_id = ?
    LIMIT 1
  `).get(student.id);
  if (staffMatch) {
    createNotification(staffMatch.user_id, 'New leave request', `New leave request ${leaveId} submitted by student ${user.first_name} ${user.last_name}.`, leaveId, emergencyMode === 'EMERGENCY' ? 'EMERGENCY' : 'INFO');
  }
  createNotification(user.id, 'Leave submitted', `Leave request ${leaveId} has been submitted successfully.`, leaveId, 'SUCCESS');
  logAudit('Leave creation', user.id, user.role, leaveId, null, JSON.stringify({ leaveType, startDate, endDate, leaveDays, reason }));
  res.json({ message: 'Leave request submitted successfully.', leaveId, documentUploaded: Boolean(documentPath), riskLevel: risk, suspiciousLevel: suspicious });
});

app.get('/api/leave/requests', requireAuth, (req, res) => {
  const user = getUserSafe(req.user);
  if (user.role === 'student') {
    const student = db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id);
    return res.json({ requests: db.prepare('SELECT * FROM leave_requests WHERE student_id = ? ORDER BY created_at DESC').all(student.id) });
  }
  if (user.role === 'staff') {
    const staffRecord = db.prepare('SELECT * FROM staff WHERE user_id = ?').get(user.id);
    const assignedIds = db.prepare('SELECT student_id FROM staff_student_assignments WHERE staff_id = ?').all(staffRecord.id).map(item => item.student_id);
    const requests = assignedIds.length
      ? db.prepare(`SELECT * FROM leave_requests WHERE student_id IN (${assignedIds.map(() => '?').join(',')}) ORDER BY created_at DESC`).all(...assignedIds)
      : [];
    return res.json({ requests });
  }
  if (user.role === 'hod') {
    const hodRecord = db.prepare('SELECT * FROM hods WHERE user_id = ?').get(user.id);
    const departmentId = hodRecord ? hodRecord.department_id : user.department_id;
    const requests = db.prepare('SELECT * FROM leave_requests WHERE student_id IN (SELECT id FROM students WHERE department_id = ?) ORDER BY created_at DESC').all(departmentId);
    return res.json({ requests });
  }
  if (user.role !== 'admin') return res.status(403).json({ message: 'You do not have permission to view all leave requests.' });
  return res.json({ requests: db.prepare('SELECT * FROM leave_requests ORDER BY created_at DESC').all() });
});

app.post('/api/leave/:id/review', requireAuth, (req, res) => {
  const { action, remarks } = req.body;
  const leave = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id);
  if (!leave) return res.status(404).json({ message: 'Leave request not found.' });
  const user = getUserSafe(req.user);
  const previous = leave.status;
  const studentUser = db.prepare('SELECT user_id FROM students WHERE id = ?').get(leave.student_id);
  if (!studentUser) return res.status(404).json({ message: 'Student account not found.' });

  if (user.role === 'staff') {
    if (!['STAFF_APPROVED', 'STAFF_REJECTED'].includes(action)) return res.status(400).json({ message: 'Invalid staff action.' });
    const staffRecord = db.prepare('SELECT id FROM staff WHERE user_id = ?').get(user.id);
    const assigned = staffRecord && db.prepare('SELECT 1 FROM staff_student_assignments WHERE staff_id = ? AND student_id = ?').get(staffRecord.id, leave.student_id);
    if (!assigned) return res.status(403).json({ message: 'This leave is not assigned to your staff account.' });
    if (!['SUBMITTED', 'UNDER_REVIEW'].includes(previous)) return res.status(409).json({ message: 'This leave is no longer awaiting staff review.' });
    if (leave.support_document && ['PENDING', 'UNDER_VERIFICATION'].includes(leave.document_verification)) {
      return res.status(409).json({ message: 'Verify the attached document before reviewing this leave.' });
    }
    if (leave.support_document && action === 'STAFF_APPROVED' && leave.document_verification !== 'VERIFIED') {
      return res.status(409).json({ message: 'A rejected document cannot be approved.' });
    }
    db.prepare(`UPDATE leave_requests SET status = ?, staff_recommendation = ?, staff_remarks = ?, updated_at = datetime('now') WHERE id = ?`).run(action, action === 'STAFF_APPROVED' ? 'Approved' : 'Rejected', remarks || '', req.params.id);
    db.prepare('INSERT INTO leave_history (leave_id, user_id, role, action, previous_status, new_status, remarks) VALUES (?, ?, ?, ?, ?, ?, ?)').run(leave.leave_id, user.id, user.role, action, previous, action, remarks || '');
    createNotification(studentUser.user_id, 'Staff review', `Your leave ${leave.leave_id} has been ${action === 'STAFF_APPROVED' ? 'recommended for approval' : 'rejected by staff'}.`, leave.leave_id, action === 'STAFF_APPROVED' ? 'INFO' : 'ALERT');
    return res.json({ message: 'Staff review saved.' });
  }

  if (user.role === 'hod') {
    if (!['HOD_APPROVED', 'HOD_REJECTED'].includes(action)) return res.status(400).json({ message: 'Invalid HOD action.' });
    const hodRecord = db.prepare('SELECT department_id FROM hods WHERE user_id = ?').get(user.id);
    const studentDepartment = db.prepare('SELECT department_id FROM students WHERE id = ?').get(leave.student_id);
    if (!hodRecord || !studentDepartment || hodRecord.department_id !== studentDepartment.department_id) {
      return res.status(403).json({ message: 'This leave is outside your HOD department.' });
    }
    if (previous !== 'STAFF_APPROVED') return res.status(409).json({ message: 'Only staff-approved leave can receive a final HOD decision.' });
    if (leave.support_document && ['PENDING', 'UNDER_VERIFICATION'].includes(leave.document_verification)) {
      return res.status(409).json({ message: 'Verify the attached document before reviewing this leave.' });
    }
    if (leave.support_document && action === 'HOD_APPROVED' && leave.document_verification !== 'VERIFIED') {
      return res.status(409).json({ message: 'A rejected document cannot be approved.' });
    }
    db.prepare(`UPDATE leave_requests SET status = ?, hod_remarks = ?, updated_at = datetime('now') WHERE id = ?`).run(action, remarks || '', req.params.id);
    db.prepare('INSERT INTO leave_history (leave_id, user_id, role, action, previous_status, new_status, remarks) VALUES (?, ?, ?, ?, ?, ?, ?)').run(leave.leave_id, user.id, user.role, action, previous, action, remarks || '');
    createNotification(studentUser.user_id, 'HOD decision', `Your leave ${leave.leave_id} was ${action === 'HOD_APPROVED' ? 'approved' : 'rejected'} by HOD.`, leave.leave_id, action === 'HOD_APPROVED' ? 'SUCCESS' : 'ALERT');
    return res.json({ message: 'HOD decision saved.' });
  }

  return res.status(403).json({ message: 'You are not allowed to review this leave.' });
});

app.get('/api/leave/:id/document', requireAuth, requireRole('student', 'staff', 'hod', 'admin'), async (req, res) => {
  const leave = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id);
  if (!leave) return res.status(404).json({ message: 'Leave not found.' });
  if (!canAccessLeaveDocument(req.user, leave)) return res.status(403).json({ message: 'You cannot access this leave document.' });
  if (!leave.support_document) return res.status(404).json({ message: 'No document is attached to this leave.' });
  if (!supabaseStorage) return res.status(503).json({ message: 'Document storage is not configured.' });

  const extension = path.extname(leave.support_document);
  const options = req.query.download === '1' ? { download: `${leave.leave_id}${extension}` } : undefined;
  let signedUrlResult;
  try {
    signedUrlResult = await supabaseStorage.storage
      .from(leaveProofBucket)
      .createSignedUrl(leave.support_document, 120, options);
  } catch (error) {
    return res.status(503).json({ message: 'Unable to open the document. Please try again.' });
  }
  const { data, error } = signedUrlResult;
  if (error || !data?.signedUrl) return res.status(503).json({ message: 'Unable to open the document. Please try again.' });
  return res.json({ url: data.signedUrl, expiresIn: 120 });
});

app.post('/api/leave/:id/document/verification', requireAuth, requireRole('staff', 'hod'), (req, res) => {
  const { status } = req.body || {};
  if (!['VERIFIED', 'REJECTED'].includes(status)) return res.status(400).json({ message: 'Choose Verified or Rejected.' });
  const leave = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id);
  if (!leave) return res.status(404).json({ message: 'Leave not found.' });
  if (!canAccessLeaveDocument(req.user, leave)) return res.status(403).json({ message: 'You cannot verify this leave document.' });
  if (!leave.support_document) return res.status(400).json({ message: 'This leave has no document to verify.' });
  if (!['PENDING', 'UNDER_VERIFICATION'].includes(leave.document_verification)) {
    return res.status(409).json({ message: 'This document has already been reviewed.' });
  }

  db.prepare(`
    UPDATE leave_requests
    SET document_verification = ?, document_verified_by_user_id = ?, document_verified_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `).run(status, req.user.id, req.params.id);
  logAudit('Document verification', req.user.id, req.user.role, leave.leave_id, leave.document_verification, status);
  return res.json({ message: `Document marked ${status.toLowerCase()}.`, status, verifiedBy: req.user.username });
});

app.get('/api/notifications', requireAuth, (req, res) => {
  const notifications = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json({ notifications });
});

app.post('/api/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET read_status = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ message: 'Notification marked as read.' });
});

app.get('/api/reports', requireAuth, requireRole('staff', 'hod', 'admin'), (req, res) => {
  const scope = getRoleDataScope(getUserSafe(req.user));
  const count = (condition = '1 = 1') => db.prepare(`SELECT COUNT(*) as total FROM leave_requests WHERE ${scope.requestFilter} AND ${condition}`).get(...scope.params).total;
  const totalRequests = count();
  const approved = count("status = 'HOD_APPROVED'");
  const pending = count("status IN ('SUBMITTED','UNDER_REVIEW','STAFF_APPROVED')");
  const rejected = count("status IN ('HOD_REJECTED','STAFF_REJECTED')");
  const emergency = count("emergency_mode = 'EMERGENCY'");
  const suspicious = count("suspicious_level IN ('SUSPICIOUS','HIGH_RISK')");
  res.json({
    totalRequests,
    approved,
    pending,
    rejected,
    emergency,
    suspicious,
    generatedAt: new Date().toISOString()
  });
});

app.get('/api/stats', requireAuth, requireRole('staff', 'hod', 'admin'), (req, res) => {
  const scope = getRoleDataScope(getUserSafe(req.user));
  res.json({
    risk: db.prepare(`SELECT * FROM students WHERE ${scope.studentFilter} ORDER BY attendance_percentage ASC LIMIT 10`).all(...scope.params),
    reports: db.prepare(`SELECT * FROM leave_requests WHERE ${scope.requestFilter} ORDER BY created_at DESC LIMIT 20`).all(...scope.params)
  });
});

app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  database: db.open ? 'ok' : 'unavailable',
  supabaseAuthConfigured: Boolean(supabaseUrl && supabasePublishableKey),
  supabaseStorageConfigured: Boolean(supabaseStorage),
}));

app.get('*', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.listen(port, () => {
  console.log(`AI Smart Leave System running on http://localhost:${port}`);
});
