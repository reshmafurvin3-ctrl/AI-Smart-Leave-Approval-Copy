import { supabase } from '../src/lib/supabaseClient.js';

const state = {
  user: null,
  dashboard: null,
  currentSection: 'Dashboard',
};

const loginScreen = document.getElementById('login-screen');
const dashboardScreen = document.getElementById('dashboard-screen');
const dashboardContent = document.getElementById('dashboard-content');
const pageTitle = document.getElementById('page-title');
const profileName = document.getElementById('profile-name');
const profileRole = document.getElementById('profile-role');
const sidebarEl = document.getElementById('sidebar');
const loginForm = document.getElementById('login-form');
const loginMessage = document.getElementById('login-message');
const togglePasswordBtn = document.getElementById('toggle-password');
const passwordInput = document.getElementById('password');
const usernameInput = document.getElementById('username');
const loginSubmit = document.getElementById('login-submit');
const supabaseConfigMessage = 'Supabase authentication is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the root .env file, then restart the app.';
const dashboardPaths = {
  student: '/student-dashboard',
  staff: '/staff-dashboard',
  hod: '/hod-dashboard',
  admin: '/admin-dashboard',
};

const sidebarMenus = {
  student: [
    'Dashboard',
    'Apply Leave',
    'My Leave History',
    'Attendance',
    'Leave Calendar',
    'Notifications',
    'Profile',
    'Logout'
  ],
  staff: [
    'Dashboard',
    'Leave Requests',
    'Student Attendance',
    'Student Leave History',
    'Notifications',
    'Reports',
    'Profile',
    'Logout'
  ],
  hod: [
    'Dashboard',
    'Leave Approvals',
    'Students',
    'Staff',
    'Attendance',
    'Leave Reports',
    'Notifications',
    'Audit Logs',
    'Profile',
    'Logout'
  ],
  admin: [
    'Dashboard',
    'Students',
    'Staff',
    'HOD',
    'Departments',
    'Classes',
    'User Accounts',
    'Leave Settings',
    'Attendance Settings',
    'Audit Logs',
    'Logout'
  ]
};

async function apiRequest(path, options = {}) {
  if (!supabase) throw new Error(supabaseConfigMessage);

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  if (sessionError || !accessToken) throw new Error('Your session has expired. Please sign in again.');

  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Authorization', `Bearer ${accessToken}`);

  let response;
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      ...options,
      headers,
    });
  } catch (error) {
    throw new Error('Unable to connect to the server. Please try again.');
  }

  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch (error) {
    data = {};
  }

  if (!response.ok) {
    const message = response.status >= 500
      ? 'Unable to connect to the server. Please try again.'
      : response.status === 401
        ? 'Your session has expired. Please sign in again.'
        : data.message || 'Request failed.';
    throw new Error(message);
  }

  return data;
}

function showLogin() {
  loginScreen.classList.add('active');
  dashboardScreen.classList.remove('active');
}

function showDashboard() {
  loginScreen.classList.remove('active');
  dashboardScreen.classList.add('active');
}

function setSidebarOpen(force) {
  sidebarEl.classList.toggle('open', force);
}

function renderSidebar(role) {
  const items = sidebarMenus[role] || sidebarMenus.student;
  sidebarEl.innerHTML = `
    <div class="sidebar-header">
      <div class="sidebar-mark">AI</div>
      <div>
        <h3>${role ? role.toUpperCase() : 'USER'}</h3>
      </div>
    </div>
    <nav class="sidebar-nav">
      ${items.map((item) => `
        <button class="sidebar-item ${state.currentSection === item ? 'active' : ''}" type="button">${item}</button>
      `).join('')}
    </nav>
  `;

  sidebarEl.querySelectorAll('.sidebar-item').forEach((button) => {
    button.addEventListener('click', () => {
      const item = button.textContent.trim();
      sidebarEl.querySelectorAll('.sidebar-item').forEach((entry) => entry.classList.toggle('active', entry === button));
      if (item === 'Logout') {
        handleLogout();
        return;
      }
      state.currentSection = item;
      renderDashboard();
    });
  });
}

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getRoleTitle(role) {
  if (!role) return 'Dashboard';
  const label = role === 'hod' ? 'HOD' : role.charAt(0).toUpperCase() + role.slice(1);
  return `${label} Dashboard`;
}

async function loadSession() {
  if (!supabase) {
    loginMessage.textContent = supabaseConfigMessage;
    loginMessage.classList.add('error');
    showLogin();
    return;
  }

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error('Unable to connect to the server. Please try again.');
    const session = data.session;
    if (!session) {
      if (Object.values(dashboardPaths).includes(window.location.pathname)) {
        window.history.replaceState({}, '', '/');
      }
      showLogin();
      return;
    }
    await setAuthenticatedUser(session.user.id);
    await loadDashboard();
  } catch (error) {
    await supabase.auth.signOut();
    state.user = null;
    if (Object.values(dashboardPaths).includes(window.location.pathname)) {
      window.history.replaceState({}, '', '/');
    }
    showLogin();
    loginMessage.textContent = error.message || 'Unable to connect to the server. Please try again.';
    loginMessage.classList.add('error');
  }
}

async function setAuthenticatedUser(authUserId) {
  const { data: profile, error } = await supabase
    .from('user_profiles')
    .select('id, username, email, full_name, role, department, register_number')
    .eq('id', authUserId)
    .maybeSingle();
  if (error) throw new Error('Unable to connect to the server. Please try again.');
  if (!profile) throw new Error('Invalid username or password.');

  const dashboardPath = dashboardPaths[profile.role];
  if (!dashboardPath) throw new Error('Invalid username or password.');
  const nameParts = (profile.full_name || '').trim().split(/\s+/).filter(Boolean);
  state.user = {
    ...profile,
    first_name: nameParts[0] || '',
    last_name: nameParts.slice(1).join(' '),
  };
  state.currentSection = 'Dashboard';
  if (window.location.pathname !== dashboardPath) {
    window.history.replaceState({}, '', dashboardPath);
  }
}

async function loadDashboard() {
  const data = await apiRequest('/api/dashboard');
  state.dashboard = data.dashboard;
  state.user = data.user || state.user;
  if (!renderDashboard()) throw new Error('Your account does not have an authorized role.');
  showDashboard();
}

function renderDashboard() {
  const role = state.user?.role;
  pageTitle.textContent = state.currentSection && state.currentSection !== 'Dashboard'
    ? state.currentSection
    : getRoleTitle(role);
  profileName.textContent = state.user ? `${state.user.first_name || ''} ${state.user.last_name || ''}`.trim() || state.user.username : 'User';
  profileRole.textContent = role ? role.toUpperCase() : 'ROLE';
  renderSidebar(role);

  if (role === 'student') renderStudentDashboard(state.currentSection || 'Dashboard');
  else if (role === 'staff') renderStaffDashboard(state.currentSection || 'Dashboard');
  else if (role === 'hod') renderHodDashboard(state.currentSection || 'Dashboard');
  else if (role === 'admin') renderAdminDashboard(state.currentSection || 'Dashboard');
  else {
    state.user = null;
    state.dashboard = null;
    showLogin();
    return false;
  }
  return true;
}

function renderStudentSection(title, description, cards) {
  dashboardContent.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <h3>${escapeHtml(title)}</h3>
      </div>
      <p>${escapeHtml(description)}</p>
      <div class="stats-grid">
        ${cards.map((card) => `
          <div class="metric-card">
            <div class="label">${escapeHtml(card.label)}</div>
            <div class="value">${escapeHtml(card.value)}</div>
            <div class="meta">${escapeHtml(card.meta)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderRoleTable(title, headings, rows, emptyMessage) {
  dashboardContent.insertAdjacentHTML('beforeend', `
    <div class="table-card">
      <div class="panel-header" style="padding: 20px 20px 0;">
        <h3>${escapeHtml(title)}</h3>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>${headings.map((heading) => `<th>${escapeHtml(heading)}</th>`).join('')}</tr></thead>
          <tbody>
            ${rows.length ? rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headings.length}">${escapeHtml(emptyMessage)}</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `);
}

function getLeaveProofFieldMarkup() {
  return `
    <div class="field-wrapper leave-proof-field" style="grid-column: 1 / -1;">
      <label for="leave-document">Attach Proof / Document</label>
      <div class="proof-file-row">
        <label class="file-choose-button" for="leave-document">Choose File</label>
        <input id="leave-document" name="document" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" class="visually-hidden">
        <span id="leave-document-name" class="file-name">No file selected</span>
        <button id="remove-leave-document" class="text-button" type="button" hidden>Remove File</button>
      </div>
      <small id="leave-document-required" class="field-hint" hidden>Required for medical leave.</small>
      <small class="field-hint">Supported: PDF, JPG, JPEG, PNG. Maximum size: 5 MB.</small>
      <div id="leave-document-message" class="file-message" aria-live="polite"></div>
    </div>
  `;
}

function bindLeaveApplicationForm(form) {
  const fileInput = form.elements.namedItem('document');
  const leaveTypeInput = form.elements.namedItem('leaveType');
  const fileName = form.querySelector('#leave-document-name');
  const fileChooseButton = form.querySelector('.file-choose-button');
  const removeButton = form.querySelector('#remove-leave-document');
  const requiredNote = form.querySelector('#leave-document-required');
  const fileMessage = form.querySelector('#leave-document-message');

  const syncProofRequirement = () => {
    const required = leaveTypeInput.value.trim().toLowerCase() === 'medical';
    fileInput.setAttribute('aria-required', String(required));
    requiredNote.hidden = !required;
  };

  const syncSelectedFile = () => {
    const file = fileInput.files[0];
    fileName.textContent = file ? file.name : 'No file selected';
    fileChooseButton.textContent = file ? 'Replace File' : 'Choose File';
    removeButton.hidden = !file;
    fileMessage.textContent = '';
    fileMessage.className = 'file-message';
  };

  leaveTypeInput.addEventListener('change', syncProofRequirement);
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    let validationMessage = '';
    if (file) {
      const extension = file.name.split('.').pop().toLowerCase();
      if (!['pdf', 'jpg', 'jpeg', 'png'].includes(extension) || file.size > 5 * 1024 * 1024) {
        fileInput.value = '';
        validationMessage = 'Choose a PDF, JPG, JPEG, or PNG file up to 5 MB.';
      }
    }
    syncSelectedFile();
    if (validationMessage) {
      fileMessage.textContent = validationMessage;
      fileMessage.classList.add('error');
    }
  });
  removeButton.addEventListener('click', () => {
    fileInput.value = '';
    syncSelectedFile();
  });
  syncProofRequirement();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const leaveMessage = form.parentElement.querySelector('#leave-message');
    if (leaveTypeInput.value.trim().toLowerCase() === 'medical' && !fileInput.files.length) {
      fileMessage.textContent = 'Attach proof for medical leave.';
      fileMessage.classList.add('error');
      fileInput.focus();
      return;
    }

    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    try {
      const result = await apiRequest('/api/leave/apply', {
        method: 'POST',
        body: new FormData(form),
      });
      const successMessage = result.documentUploaded
        ? 'Leave request submitted. Document uploaded successfully.'
        : result.message;
      form.reset();
      syncProofRequirement();
      syncSelectedFile();
      leaveMessage.textContent = successMessage;
      leaveMessage.className = 'message success';
      if (result.documentUploaded) {
        fileMessage.textContent = 'Document uploaded successfully.';
        fileMessage.className = 'file-message success';
      }
      window.setTimeout(() => loadDashboard().catch(() => {}), 1800);
    } catch (error) {
      leaveMessage.textContent = error.message;
      leaveMessage.className = 'message error';
    } finally {
      submitButton.disabled = false;
    }
  });
}

function getDocumentCellMarkup(request, reviewerRole = '') {
  if (!request.support_document) return '<span class="document-empty">No document</span>';
  const verification = request.document_verification || 'PENDING';
  const label = verification === 'VERIFIED'
    ? 'Verified'
    : verification === 'REJECTED'
      ? 'Rejected'
      : 'Pending Verification';
  const badgeClass = verification === 'VERIFIED' ? 'success' : verification === 'REJECTED' ? 'danger' : 'warning';
  const canVerify = ['staff', 'hod'].includes(reviewerRole) && ['PENDING', 'UNDER_VERIFICATION'].includes(verification);
  return `
    <div class="document-cell">
      <span class="badge ${badgeClass}">${label}</span>
      <div class="inline-actions">
        <button class="text-button" type="button" data-document-action="view" data-id="${request.id}">View</button>
        <button class="text-button" type="button" data-document-action="download" data-id="${request.id}">Download</button>
      </div>
      ${canVerify ? `<div class="inline-actions"><button class="action-button secondary-button" type="button" data-document-verification="VERIFIED" data-id="${request.id}">Verify</button><button class="action-button danger-button" type="button" data-document-verification="REJECTED" data-id="${request.id}">Reject Document</button></div>` : ''}
      ${request.document_verified_at ? `<small>By ${escapeHtml(request.document_verified_by_username || 'Staff/HOD')} - ${escapeHtml(request.document_verified_at)}</small>` : ''}
    </div>
  `;
}

function getLeaveReviewActions(request, reviewerRole) {
  const canReview = reviewerRole === 'staff'
    ? ['SUBMITTED', 'UNDER_REVIEW'].includes(request.status)
    : reviewerRole === 'hod' && request.status === 'STAFF_APPROVED';
  if (!canReview) return escapeHtml(request.status);

  const verification = request.document_verification || 'NOT_REQUIRED';
  const verificationPending = request.support_document && ['PENDING', 'UNDER_VERIFICATION'].includes(verification);
  const approvalBlocked = verificationPending || (request.support_document && verification !== 'VERIFIED');
  const disabled = verificationPending ? 'disabled title="Verify the document before reviewing this leave."' : '';
  const approveDisabled = approvalBlocked ? 'disabled title="Only verified documents can be approved."' : '';
  const prefix = reviewerRole;
  return `
    <div class="inline-actions">
      <button class="action-button secondary-button" type="button" data-action="${prefix}-approve" data-id="${request.id}" ${approveDisabled}>Approve</button>
      <button class="action-button danger-button" type="button" data-action="${prefix}-reject" data-id="${request.id}" ${disabled}>Reject</button>
    </div>
  `;
}

function bindDocumentActions() {
  dashboardContent.querySelectorAll('[data-document-action]').forEach((button) => {
    button.addEventListener('click', async () => {
      const download = button.dataset.documentAction === 'download';
      const openedWindow = download ? null : window.open('about:blank', '_blank');
      if (openedWindow) openedWindow.opener = null;
      try {
        const suffix = download ? '?download=1' : '';
        const result = await apiRequest(`/api/leave/${button.dataset.id}/document${suffix}`);
        if (download) {
          const link = document.createElement('a');
          link.href = result.url;
          link.download = '';
          link.rel = 'noopener';
          link.click();
        } else if (openedWindow) {
          openedWindow.location = result.url;
        } else {
          window.location.assign(result.url);
        }
      } catch (error) {
        if (openedWindow) openedWindow.close();
        alert(error.message);
      }
    });
  });

  dashboardContent.querySelectorAll('[data-document-verification]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/leave/${button.dataset.id}/document/verification`, {
          method: 'POST',
          body: JSON.stringify({ status: button.dataset.documentVerification }),
        });
        await loadDashboard();
      } catch (error) {
        alert(error.message);
      }
    });
  });
}

function getLeaveTableRows(requests, reviewer = '') {
  return requests.map((request) => {
    return [
      escapeHtml(request.leave_id),
      escapeHtml(request.student_name || `Student ${request.student_id || ''}`),
      escapeHtml(request.register_number || 'N/A'),
      escapeHtml(request.leave_type),
      `${escapeHtml(request.start_date)} - ${escapeHtml(request.end_date)}`,
      escapeHtml(request.risk_level || 'N/A'),
      reviewer ? getLeaveReviewActions(request, reviewer) : escapeHtml(request.status),
      getDocumentCellMarkup(request, reviewer),
    ];
  });
}

function bindReviewActions(role) {
  dashboardContent.querySelectorAll(`[data-action^="${role}-"]`).forEach((button) => {
    button.addEventListener('click', async () => {
      const approved = button.dataset.action.endsWith('-approve');
      const action = role === 'staff'
        ? (approved ? 'STAFF_APPROVED' : 'STAFF_REJECTED')
        : (approved ? 'HOD_APPROVED' : 'HOD_REJECTED');
      try {
        await apiRequest(`/api/leave/${button.dataset.id}/review`, {
          method: 'POST',
          body: JSON.stringify({ action, remarks: `${role.toUpperCase()} ${approved ? 'approved' : 'rejected'} this request.` })
        });
        await loadDashboard();
      } catch (error) {
        alert(error.message);
      }
    });
  });
}

function renderStudentDashboard(section = 'Dashboard') {
  const dashboard = state.dashboard || {};
  const requests = dashboard.requests || [];
  const student = dashboard.student || {};
  const attendance = dashboard.attendance || 0;
  const leaveTaken = dashboard.approvedLeaveDaysTaken || 0;
  const remaining = dashboard.remainingLeaveBalance || 0;
  const pendingLeaves = dashboard.pendingLeaveRequests || 0;
  const approvedLeaves = dashboard.approvedLeaveRequests || 0;
  const rejectedLeaves = dashboard.rejectedLeaveRequests || 0;
  const riskLevel = dashboard.riskLevel || 'LOW';

  if (section === 'Apply Leave') {
    dashboardContent.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h3>Apply Leave</h3>
        </div>
        <form id="leave-form">
          <div class="form-grid">
            <div class="field-wrapper">
              <label>Leave Type</label>
              <select name="leaveType">
                <option>Medical</option>
                <option>Personal</option>
                <option>Family</option>
                <option>Academic</option>
              </select>
            </div>
            <div class="field-wrapper">
              <label>Mode</label>
              <select name="emergencyMode">
                <option value="NORMAL">Normal</option>
                <option value="EMERGENCY">Emergency</option>
              </select>
            </div>
            <div class="field-wrapper">
              <label>Start Date</label>
              <input type="date" name="startDate" required>
            </div>
            <div class="field-wrapper">
              <label>End Date</label>
              <input type="date" name="endDate" required>
            </div>
            <div class="field-wrapper" style="grid-column: 1 / -1;">
              <label>Reason</label>
              <textarea name="reason" required></textarea>
            </div>
            <div class="field-wrapper" style="grid-column: 1 / -1;">
              <label>Additional Description</label>
              <textarea name="additionalDescription"></textarea>
            </div>
            ${getLeaveProofFieldMarkup()}
          </div>
          <div class="inline-actions">
            <button class="primary-btn" type="submit">Submit Leave Request</button>
          </div>
        </form>
        <div id="leave-message" class="message"></div>
      </div>
    `;
    const leaveForm = document.getElementById('leave-form');
    if (leaveForm) bindLeaveApplicationForm(leaveForm);
    return;
  }

  if (section === 'My Leave History') {
    renderStudentSection('My Leave History', 'Track every leave request from submission to final action.', [
      { label: 'Total Requests', value: String(requests.length), meta: 'Records in system' },
      { label: 'Approved', value: String(requests.filter((req) => req.status === 'HOD_APPROVED').length), meta: 'Final approvals' },
      { label: 'Pending', value: String(requests.filter((req) => ['SUBMITTED', 'UNDER_REVIEW', 'STAFF_APPROVED'].includes(req.status)).length), meta: 'Awaiting review' },
      { label: 'Attendance', value: `${attendance}%`, meta: 'Current trend' },
    ]);

    dashboardContent.insertAdjacentHTML('beforeend', `
      <div class="table-card">
        <div class="panel-header" style="padding: 20px 20px 0;">
          <h3>Request Timeline</h3>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Leave ID</th>
                <th>Type</th>
                <th>From</th>
                <th>To</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Document</th>
              </tr>
            </thead>
            <tbody>
              ${requests.length ? requests.map((req) => `
                <tr>
                  <td>${escapeHtml(req.leave_id)}</td>
                  <td>${escapeHtml(req.leave_type)}</td>
                  <td>${escapeHtml(req.start_date)}</td>
                  <td>${escapeHtml(req.end_date)}</td>
                  <td>${escapeHtml(req.reason)}</td>
                  <td><span class="badge ${req.status === 'HOD_APPROVED' ? 'success' : req.status.includes('REJECTED') ? 'danger' : 'warning'}">${escapeHtml(req.status)}</span></td>
                  <td>${getDocumentCellMarkup(req)}</td>
                </tr>
              `).join('') : '<tr><td colspan="7">No leave requests found.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `);
    bindDocumentActions();
    return;
  }

  if (section === 'Attendance') {
    renderStudentSection('Attendance Snapshot', 'Monitor your academic presence and leave balance in one place.', [
      { label: 'Current Attendance', value: `${attendance}%`, meta: 'Present ratio' },
      { label: 'Available Leave', value: `${remaining} Days`, meta: 'Balance left' },
      { label: 'Approved Leave', value: `${leaveTaken} Days`, meta: 'Consumed' },
      { label: 'Risk Level', value: riskLevel, meta: 'AI risk review' },
    ]);
    return;
  }

  if (section === 'Notifications') {
    const notifications = dashboard.notifications || [];
    renderStudentSection('Notifications', 'Recent updates and approval messages linked to your leave activity.', [
      { label: 'Unread', value: String(notifications.length), meta: 'Latest items' },
      { label: 'Pending', value: String(pendingLeaves), meta: 'Awaiting action' },
      { label: 'Approved', value: String(approvedLeaves), meta: 'Current approvals' },
      { label: 'Status', value: riskLevel, meta: 'Risk status' },
    ]);

    dashboardContent.insertAdjacentHTML('beforeend', `
      <div class="table-card">
        <div class="panel-header" style="padding: 20px 20px 0;">
          <h3>Recent Alerts</h3>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Title</th><th>Message</th><th>Type</th></tr></thead>
            <tbody>
              ${notifications.length ? notifications.map((item) => `
                <tr>
                  <td>${escapeHtml(item.title)}</td>
                  <td>${escapeHtml(item.message)}</td>
                  <td><span class="badge ${item.type === 'ALERT' ? 'danger' : item.type === 'SUCCESS' ? 'success' : 'info'}">${escapeHtml(item.type)}</span></td>
                </tr>
              `).join('') : '<tr><td colspan="3">No alerts available.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `);
    return;
  }

  if (section === 'Profile') {
    renderStudentSection('Profile Overview', 'Student record summary and department context.', [
      { label: 'Register No.', value: escapeHtml(student.register_number || 'N/A'), meta: 'Academic ID' },
      { label: 'Department', value: escapeHtml(state.user.department_name || 'N/A'), meta: 'Program group' },
      { label: 'Attendance', value: `${attendance}%`, meta: 'Current performance' },
      { label: 'Risk', value: riskLevel, meta: 'System evaluation' },
    ]);
    return;
  }

  dashboardContent.innerHTML = `
    <div class="stats-grid">
      <div class="metric-card">
        <div class="label">Attendance</div>
        <div class="value">${attendance}%</div>
        <div class="meta">Current student record</div>
      </div>
      <div class="metric-card">
        <div class="label">Leave Taken</div>
        <div class="value">${leaveTaken} Days</div>
        <div class="meta">Approved leave</div>
      </div>
      <div class="metric-card">
        <div class="label">Leave Remaining</div>
        <div class="value">${remaining} Days</div>
        <div class="meta">Available balance</div>
      </div>
      <div class="metric-card">
        <div class="label">Pending</div>
        <div class="value">${pendingLeaves}</div>
        <div class="meta">Waiting for review</div>
      </div>
      <div class="metric-card">
        <div class="label">Approved</div>
        <div class="value">${approvedLeaves}</div>
        <div class="meta">Successful leaves</div>
      </div>
      <div class="metric-card">
        <div class="label">Rejected</div>
        <div class="value">${rejectedLeaves}</div>
        <div class="meta">Declined requests</div>
      </div>
      <div class="metric-card">
        <div class="label">Risk Level</div>
        <div class="value"><span class="badge ${riskLevel === 'HIGH' ? 'danger' : riskLevel === 'MEDIUM' ? 'warning' : 'success'}">${riskLevel}</span></div>
        <div class="meta">AI detected status</div>
      </div>
    </div>

    <div class="dashboard-grid">
      <div class="panel">
        <div class="panel-header">
          <h3>Apply Leave</h3>
        </div>
        <form id="leave-form">
          <div class="form-grid">
            <div class="field-wrapper">
              <label>Leave Type</label>
              <select name="leaveType">
                <option>Medical</option>
                <option>Personal</option>
                <option>Family</option>
                <option>Academic</option>
              </select>
            </div>
            <div class="field-wrapper">
              <label>Mode</label>
              <select name="emergencyMode">
                <option value="NORMAL">Normal</option>
                <option value="EMERGENCY">Emergency</option>
              </select>
            </div>
            <div class="field-wrapper">
              <label>Start Date</label>
              <input type="date" name="startDate" required>
            </div>
            <div class="field-wrapper">
              <label>End Date</label>
              <input type="date" name="endDate" required>
            </div>
            <div class="field-wrapper" style="grid-column: 1 / -1;">
              <label>Reason</label>
              <textarea name="reason" required></textarea>
            </div>
            <div class="field-wrapper" style="grid-column: 1 / -1;">
              <label>Additional Description</label>
              <textarea name="additionalDescription"></textarea>
            </div>
            ${getLeaveProofFieldMarkup()}
          </div>
          <div class="inline-actions">
            <button class="primary-btn" type="submit">Submit Leave Request</button>
          </div>
        </form>
        <div id="leave-message" class="message"></div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3>Attendance Snapshot</h3>
        </div>
        <ul class="clean-list">
          <li><span>Current Attendance</span><strong>${attendance}%</strong></li>
          <li><span>Available Leave</span><strong>${remaining} Days</strong></li>
          <li><span>Approved Leave</span><strong>${leaveTaken} Days</strong></li>
          <li><span>Register Number</span><strong>${escapeHtml(student.register_number || 'N/A')}</strong></li>
          <li><span>Department</span><strong>${escapeHtml(state.user.department_name || 'N/A')}</strong></li>
        </ul>
      </div>
    </div>

    <div class="table-card">
      <div class="panel-header" style="padding: 20px 20px 0;">
        <h3>My Leave History</h3>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Leave ID</th>
              <th>Type</th>
              <th>From</th>
              <th>To</th>
              <th>Reason</th>
              <th>Status</th>
              <th>Document</th>
            </tr>
          </thead>
          <tbody>
            ${requests.length ? requests.map((req) => `
              <tr>
                <td>${escapeHtml(req.leave_id)}</td>
                <td>${escapeHtml(req.leave_type)}</td>
                <td>${escapeHtml(req.start_date)}</td>
                <td>${escapeHtml(req.end_date)}</td>
                <td>${escapeHtml(req.reason)}</td>
                <td><span class="badge ${req.status === 'HOD_APPROVED' ? 'success' : req.status.includes('REJECTED') ? 'danger' : 'warning'}">${escapeHtml(req.status)}</span></td>
                <td>${getDocumentCellMarkup(req)}</td>
              </tr>
            `).join('') : '<tr><td colspan="7">No leave requests found.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  bindDocumentActions();
  const leaveForm = document.getElementById('leave-form');
  if (leaveForm) bindLeaveApplicationForm(leaveForm);
}

function renderStaffDashboard(section = 'Dashboard') {
  const requests = state.dashboard?.leaveRequests || [];
  const students = state.dashboard?.students || [];
  const reviewQueue = requests.filter((request) => ['SUBMITTED', 'UNDER_REVIEW'].includes(request.status));

  if (section !== 'Dashboard') {
    if (section === 'Student Attendance' || section === 'Student Leave History') {
      const attendanceRows = students.map((student) => [
        escapeHtml(`${student.first_name || ''} ${student.last_name || ''}`.trim() || 'Student'),
        escapeHtml(student.register_number || 'N/A'),
        escapeHtml(student.year || 'N/A'),
        `${escapeHtml(student.attendance_percentage || 0)}%`,
        escapeHtml(student.present_days || 0),
        escapeHtml(student.absent_days || 0),
      ]);
      if (section === 'Student Attendance') {
        renderStudentSection('Student Attendance', 'Attendance records for students assigned to your advising group.', [
          { label: 'Assigned Students', value: String(students.length), meta: 'Your advising group' },
          { label: 'Low Attendance', value: String(students.filter((student) => Number(student.attendance_percentage) < 75).length), meta: 'Below 75%' },
          { label: 'Leave Requests', value: String(requests.length), meta: 'Assigned students' },
        ]);
        renderRoleTable('Attendance Register', ['Student', 'Register No.', 'Year', 'Attendance', 'Present', 'Absent'], attendanceRows, 'No assigned students found.');
        return;
      }
      renderStudentSection('Student Leave History', 'Leave activity for students assigned to your advising group.', [
        { label: 'Students', value: String(students.length), meta: 'Assigned students' },
        { label: 'Requests', value: String(requests.length), meta: 'All recorded requests' },
        { label: 'Pending', value: String(reviewQueue.length), meta: 'Awaiting your review' },
      ]);
      renderRoleTable('Recent Leave Activity', ['Leave ID', 'Student', 'Register No.', 'Type', 'Dates', 'Risk', 'Status', 'Document'], getLeaveTableRows(requests), 'No leave history found.');
      bindDocumentActions();
      return;
    }
    if (section === 'Leave Requests') {
      renderStudentSection('Leave Requests', 'Review leave requests from your assigned students.', [
        { label: 'Awaiting Review', value: String(reviewQueue.length), meta: 'Requires staff action' },
        { label: 'Emergency', value: String(requests.filter((request) => request.emergency_mode === 'EMERGENCY').length), meta: 'Priority requests' },
        { label: 'Flagged', value: String(requests.filter((request) => request.suspicious_level !== 'NORMAL').length), meta: 'Review carefully' },
      ]);
      renderRoleTable('Assigned Requests', ['Leave ID', 'Student', 'Register No.', 'Type', 'Dates', 'Risk', 'Action', 'Document'], getLeaveTableRows(requests, 'staff'), 'No assigned leave requests.');
      bindReviewActions('staff');
      bindDocumentActions();
      return;
    }
    if (section === 'Notifications') {
      const notifications = state.dashboard?.notifications || [];
      renderStudentSection('Notifications', 'Recent updates for your assigned students and leave reviews.', [
        { label: 'Recent Updates', value: String(notifications.length), meta: 'Latest notifications' },
        { label: 'Awaiting Review', value: String(reviewQueue.length), meta: 'Open queue' },
      ]);
      renderRoleTable('Recent Notifications', ['Title', 'Message', 'Type', 'Date'], notifications.map((item) => [
        escapeHtml(item.title), escapeHtml(item.message), escapeHtml(item.type), escapeHtml(item.created_at),
      ]), 'No notifications available.');
      return;
    }
    if (section === 'Reports') {
      renderStudentSection('Staff Reports', 'A summary of leave activity within your assigned student group.', [
        { label: 'Total Requests', value: String(requests.length), meta: 'All statuses' },
        { label: 'Staff Approved', value: String(requests.filter((request) => request.status === 'STAFF_APPROVED').length), meta: 'Sent to HOD' },
        { label: 'Rejected', value: String(requests.filter((request) => request.status === 'STAFF_REJECTED').length), meta: 'Staff decision' },
        { label: 'Emergency', value: String(requests.filter((request) => request.emergency_mode === 'EMERGENCY').length), meta: 'Priority requests' },
      ]);
      renderRoleTable('Leave Report', ['Leave ID', 'Student', 'Register No.', 'Type', 'Dates', 'Risk', 'Status', 'Document'], getLeaveTableRows(requests), 'No report data available.');
      bindDocumentActions();
      return;
    }
    if (section === 'Profile') {
      renderStudentSection('Staff Profile', 'Your account and advising group summary.', [
        { label: 'Name', value: `${state.user.first_name || ''} ${state.user.last_name || ''}`.trim(), meta: state.user.username },
        { label: 'Department', value: state.user.department_name || 'N/A', meta: 'Assigned department' },
        { label: 'Assigned Students', value: String(students.length), meta: 'Current advising group' },
      ]);
      return;
    }
  }

  dashboardContent.innerHTML = `
    <div class="stats-grid">
      <div class="metric-card"><div class="label">Pending Requests</div><div class="value">${reviewQueue.length}</div><div class="meta">Awaiting staff action</div></div>
      <div class="metric-card"><div class="label">Today's Leave</div><div class="value">${requests.length}</div><div class="meta">Assigned requests</div></div>
      <div class="metric-card"><div class="label">Approved</div><div class="value">${requests.filter((r) => r.status === 'STAFF_APPROVED').length}</div><div class="meta">Approved by staff</div></div>
      <div class="metric-card"><div class="label">Rejected</div><div class="value">${requests.filter((r) => r.status.includes('REJECTED')).length}</div><div class="meta">Rejected requests</div></div>
      <div class="metric-card"><div class="label">Emergency</div><div class="value">${requests.filter((r) => r.emergency_mode === 'EMERGENCY').length}</div><div class="meta">Priority leave</div></div>
      <div class="metric-card"><div class="label">Suspicious</div><div class="value">${requests.filter((r) => r.suspicious_level !== 'NORMAL').length}</div><div class="meta">Needs review</div></div>
    </div>

    <div class="table-card">
      <div class="panel-header" style="padding: 20px 20px 0;">
        <h3>Leave Requests</h3>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Leave ID</th>
              <th>Student</th>
              <th>Type</th>
              <th>Dates</th>
              <th>Risk</th>
              <th>Status</th>
              <th>Action</th>
              <th>Document</th>
            </tr>
          </thead>
          <tbody>
            ${requests.length ? requests.map((req) => `
              <tr>
                <td>${escapeHtml(req.leave_id)}</td>
                <td>${escapeHtml(req.student_name || `Student ${req.student_id || ''}`)}</td>
                <td>${escapeHtml(req.leave_type)}</td>
                <td>${escapeHtml(req.start_date)} - ${escapeHtml(req.end_date)}</td>
                <td><span class="badge ${req.risk_level === 'HIGH' ? 'danger' : req.risk_level === 'MEDIUM' ? 'warning' : 'success'}">${escapeHtml(req.risk_level)}</span></td>
                <td><span class="badge ${req.status.includes('REJECTED') ? 'danger' : req.status === 'HOD_APPROVED' ? 'success' : 'info'}">${escapeHtml(req.status)}</span></td>
                <td>
                  <div class="inline-actions">
                    ${getLeaveReviewActions(req, 'staff')}
                  </div>
                </td>
                <td>${getDocumentCellMarkup(req, 'staff')}</td>
              </tr>
            `).join('') : '<tr><td colspan="8">No assigned requests.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  bindReviewActions('staff');
  bindDocumentActions();
}

function renderHodDashboard(section = 'Dashboard') {
  const requests = state.dashboard?.leaveRequests || [];
  const students = state.dashboard?.departmentStudents || [];
  const staffList = state.dashboard?.staffList || [];
  const approvalQueue = requests.filter((request) => request.status === 'STAFF_APPROVED');

  if (section !== 'Dashboard') {
    if (section === 'Leave Approvals') {
      renderStudentSection('HOD Leave Approvals', 'Make the final decision on staff-recommended leave requests.', [
        { label: 'Awaiting Decision', value: String(approvalQueue.length), meta: 'Staff approved' },
        { label: 'Emergency', value: String(approvalQueue.filter((request) => request.emergency_mode === 'EMERGENCY').length), meta: 'Priority queue' },
        { label: 'Flagged', value: String(approvalQueue.filter((request) => request.suspicious_level !== 'NORMAL').length), meta: 'Review carefully' },
      ]);
      renderRoleTable('Final Approval Queue', ['Leave ID', 'Student', 'Register No.', 'Type', 'Dates', 'Risk', 'Action', 'Document'], getLeaveTableRows(approvalQueue, 'hod'), 'No staff-approved requests waiting for a decision.');
      bindReviewActions('hod');
      bindDocumentActions();
      return;
    }
    if (section === 'Students' || section === 'Attendance') {
      const studentRows = students.map((student) => [
        escapeHtml(`${student.first_name || ''} ${student.last_name || ''}`.trim() || 'Student'),
        escapeHtml(student.register_number || 'N/A'),
        escapeHtml(student.year || 'N/A'),
        `${escapeHtml(student.attendance_percentage || 0)}%`,
        escapeHtml(student.present_days || 0),
        escapeHtml(student.absent_days || 0),
      ]);
      renderStudentSection(section === 'Students' ? 'Department Students' : 'Department Attendance', 'Department records available to your HOD account.', [
        { label: 'Students', value: String(students.length), meta: 'Department total' },
        { label: 'Below 75%', value: String(students.filter((student) => Number(student.attendance_percentage) < 75).length), meta: 'Attendance follow-up' },
        { label: 'Leave Requests', value: String(requests.length), meta: 'Department records' },
      ]);
      renderRoleTable('Student Register', ['Student', 'Register No.', 'Year', 'Attendance', 'Present', 'Absent'], studentRows, 'No department students found.');
      return;
    }
    if (section === 'Staff') {
      renderStudentSection('Department Staff', 'Staff accounts assigned to your department.', [
        { label: 'Staff Members', value: String(staffList.length), meta: 'Department total' },
        { label: 'Students', value: String(students.length), meta: 'Department total' },
      ]);
      renderRoleTable('Staff Directory', ['Name', 'Designation', 'Department'], staffList.map((staff) => [
        escapeHtml(`${staff.first_name || ''} ${staff.last_name || ''}`.trim() || 'Staff'),
        escapeHtml(staff.designation || 'Staff'),
        escapeHtml(state.user.department_name || 'N/A'),
      ]), 'No department staff found.');
      return;
    }
    if (section === 'Leave Reports') {
      renderStudentSection('Department Leave Reports', 'Leave activity and final decisions across your department.', [
        { label: 'Total Requests', value: String(requests.length), meta: 'Department records' },
        { label: 'Approved', value: String(requests.filter((request) => request.status === 'HOD_APPROVED').length), meta: 'Final approvals' },
        { label: 'Rejected', value: String(requests.filter((request) => request.status.includes('REJECTED')).length), meta: 'Rejected requests' },
        { label: 'Emergency', value: String(requests.filter((request) => request.emergency_mode === 'EMERGENCY').length), meta: 'Priority requests' },
      ]);
      renderRoleTable('Leave Report', ['Leave ID', 'Student', 'Register No.', 'Type', 'Dates', 'Risk', 'Status', 'Document'], getLeaveTableRows(requests), 'No report data available.');
      bindDocumentActions();
      return;
    }
    if (section === 'Notifications') {
      const notifications = state.dashboard?.notifications || [];
      renderStudentSection('HOD Notifications', 'Recent leave and department updates.', [
        { label: 'Recent Updates', value: String(notifications.length), meta: 'Latest notifications' },
        { label: 'Awaiting Decision', value: String(approvalQueue.length), meta: 'Open approvals' },
      ]);
      renderRoleTable('Recent Notifications', ['Title', 'Message', 'Type', 'Date'], notifications.map((item) => [
        escapeHtml(item.title), escapeHtml(item.message), escapeHtml(item.type), escapeHtml(item.created_at),
      ]), 'No notifications available.');
      return;
    }
    if (section === 'Audit Logs') {
      const logs = state.dashboard?.auditLogs || [];
      renderStudentSection('Department Audit Logs', 'Recent recorded actions by users in your department.', [
        { label: 'Recent Events', value: String(logs.length), meta: 'Latest 50 records' },
      ]);
      renderRoleTable('Audit History', ['Date and Time', 'User ID', 'Role', 'Action', 'Related Record'], logs.map((entry) => [
        escapeHtml(entry.date_time), escapeHtml(entry.user_id), escapeHtml(entry.role), escapeHtml(entry.action), escapeHtml(entry.related_record),
      ]), 'No audit events available.');
      return;
    }
    if (section === 'Profile') {
      renderStudentSection('HOD Profile', 'Your account and department overview.', [
        { label: 'Name', value: `${state.user.first_name || ''} ${state.user.last_name || ''}`.trim(), meta: state.user.username },
        { label: 'Department', value: state.user.department_name || 'N/A', meta: 'HOD department' },
        { label: 'Staff', value: String(staffList.length), meta: 'Department total' },
        { label: 'Students', value: String(students.length), meta: 'Department total' },
      ]);
      return;
    }
  }

  dashboardContent.innerHTML = `
    <div class="stats-grid">
      <div class="metric-card"><div class="label">Total Students</div><div class="value">${state.dashboard?.departmentStudents?.length || 0}</div><div class="meta">Department members</div></div>
      <div class="metric-card"><div class="label">Pending Approvals</div><div class="value">${approvalQueue.length}</div><div class="meta">Staff recommendations</div></div>
      <div class="metric-card"><div class="label">Approved Leaves</div><div class="value">${requests.filter((r) => r.status === 'HOD_APPROVED').length}</div><div class="meta">Approved</div></div>
      <div class="metric-card"><div class="label">Rejected Leaves</div><div class="value">${requests.filter((r) => r.status.includes('REJECTED')).length}</div><div class="meta">Rejected</div></div>
      <div class="metric-card"><div class="label">Emergency Leaves</div><div class="value">${requests.filter((r) => r.emergency_mode === 'EMERGENCY').length}</div><div class="meta">Priority cases</div></div>
      <div class="metric-card"><div class="label">Suspicious Leaves</div><div class="value">${requests.filter((r) => r.suspicious_level !== 'NORMAL').length}</div><div class="meta">Needs attention</div></div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h3>Department Leave Trends</h3>
      </div>
      <div class="bar-rows">
        <div class="bar-row">
          <span>Approved</span>
          <div class="bar-track"><div class="bar-fill" style="width: ${Math.min(100, (requests.filter((r) => r.status === 'HOD_APPROVED').length / Math.max(requests.length, 1)) * 100)}%"></div></div>
          <strong>${requests.filter((r) => r.status === 'HOD_APPROVED').length}</strong>
        </div>
        <div class="bar-row">
          <span>Rejected</span>
          <div class="bar-track"><div class="bar-fill" style="width: ${Math.min(100, (requests.filter((r) => r.status.includes('REJECTED')).length / Math.max(requests.length, 1)) * 100)}%"></div></div>
          <strong>${requests.filter((r) => r.status.includes('REJECTED')).length}</strong>
        </div>
        <div class="bar-row">
          <span>Emergency</span>
          <div class="bar-track"><div class="bar-fill" style="width: ${Math.min(100, (requests.filter((r) => r.emergency_mode === 'EMERGENCY').length / Math.max(requests.length, 1)) * 100)}%"></div></div>
          <strong>${requests.filter((r) => r.emergency_mode === 'EMERGENCY').length}</strong>
        </div>
      </div>
    </div>

    <div class="table-card">
      <div class="panel-header" style="padding: 20px 20px 0;">
        <h3>HOD Approval Queue</h3>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Leave ID</th>
              <th>Student</th>
              <th>Type</th>
              <th>Status</th>
              <th>Risk</th>
              <th>Action</th>
              <th>Document</th>
            </tr>
          </thead>
          <tbody>
            ${approvalQueue.length ? approvalQueue.map((req) => `
              <tr>
                <td>${escapeHtml(req.leave_id)}</td>
                <td>${escapeHtml(req.student_name || `Student ${req.student_id || ''}`)}</td>
                <td>${escapeHtml(req.leave_type)}</td>
                <td>${escapeHtml(req.status)}</td>
                <td><span class="badge ${req.risk_level === 'HIGH' ? 'danger' : req.risk_level === 'MEDIUM' ? 'warning' : 'success'}">${escapeHtml(req.risk_level)}</span></td>
                <td>
                  <div class="inline-actions">
                    ${getLeaveReviewActions(req, 'hod')}
                  </div>
                </td>
                <td>${getDocumentCellMarkup(req, 'hod')}</td>
              </tr>
            `).join('') : '<tr><td colspan="7">No leaves to review.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  bindReviewActions('hod');
  bindDocumentActions();
}

function renderAdminDashboard() {
  const stats = state.dashboard || {};
  dashboardContent.innerHTML = `
    <div class="stats-grid">
      <div class="metric-card"><div class="label">Total Students</div><div class="value">${stats.totalStudents || 0}</div><div class="meta">Active students</div></div>
      <div class="metric-card"><div class="label">Total Staff</div><div class="value">${stats.totalStaff || 0}</div><div class="meta">System staff</div></div>
      <div class="metric-card"><div class="label">Pending</div><div class="value">${stats.pending || 0}</div><div class="meta">Awaiting action</div></div>
      <div class="metric-card"><div class="label">Approved</div><div class="value">${stats.approved || 0}</div><div class="meta">Final approvals</div></div>
      <div class="metric-card"><div class="label">Rejected</div><div class="value">${stats.rejected || 0}</div><div class="meta">Rejected requests</div></div>
      <div class="metric-card"><div class="label">Emergency</div><div class="value">${stats.emergency || 0}</div><div class="meta">Priority requests</div></div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h3>Admin Control Overview</h3>
      </div>
      <p>Admin dashboard is configured to manage departments, users, staff-student mapping, leave settings, attendance settings, and audit logs from the back office.</p>
    </div>
  `;
}

async function handleLogout() {
  try {
    if (supabase) await supabase.auth.signOut();
  } catch (error) {
    // Clear local UI state even if sign-out cannot reach Supabase.
  }
  state.user = null;
  state.dashboard = null;
  state.currentSection = 'Dashboard';
  window.history.replaceState({}, '', '/');
  showLogin();
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  loginMessage.textContent = '';
  loginMessage.className = 'message';
  usernameInput.setAttribute('aria-invalid', String(!username));
  passwordInput.setAttribute('aria-invalid', String(!password));

  if (!username || !password) {
    loginMessage.textContent = !username ? 'Please enter your username.' : 'Please enter your password.';
    loginMessage.classList.add('error');
    (username ? passwordInput : usernameInput).focus();
    return;
  }

  loginSubmit.disabled = true;
  try {
    if (!supabase) throw new Error(supabaseConfigMessage);
    const { data: email, error: lookupError } = await supabase.rpc('lookup_login_email', {
      input_username: username,
    });
    if (lookupError) throw new Error('Unable to connect to the server. Please try again.');
    if (!email) throw new Error('Invalid username or password.');

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) {
      if (!authError.status || authError.status >= 500) {
        throw new Error('Unable to connect to the server. Please try again.');
      }
      throw new Error('Invalid username or password.');
    }

    await setAuthenticatedUser(authData.user.id);
    await apiRequest('/api/auth/login-audit', { method: 'POST' }).catch(() => {});
    await loadDashboard();
  } catch (error) {
    if (supabase) await supabase.auth.signOut();
    state.user = null;
    loginMessage.textContent = error.message || 'Unable to connect to the server. Please try again.';
    loginMessage.classList.add('error');
    usernameInput.setAttribute('aria-invalid', 'true');
    passwordInput.setAttribute('aria-invalid', 'true');
    passwordInput.focus();
  } finally {
    loginSubmit.disabled = false;
  }
});

togglePasswordBtn.addEventListener('click', () => {
  const isPassword = passwordInput.type === 'password';
  passwordInput.type = isPassword ? 'text' : 'password';
  togglePasswordBtn.textContent = isPassword ? 'Hide' : 'Show';
  togglePasswordBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
  togglePasswordBtn.setAttribute('aria-pressed', String(isPassword));
});

document.getElementById('logout-btn').addEventListener('click', handleLogout);
document.getElementById('sidebar-toggle').addEventListener('click', () => setSidebarOpen());

loadSession();
