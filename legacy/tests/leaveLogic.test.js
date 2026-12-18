const test = require('node:test');
const assert = require('node:assert/strict');

const {
  calculateLeaveDays,
  normalizeReason,
  reasonMatchScore,
  getLeaveBalance,
  getRiskLevel,
  getAttendanceImpact,
} = require('../utils/leaveLogic.js');

test('calculateLeaveDays returns exact day count for date range', () => {
  const total = calculateLeaveDays('2026-10-10', '2026-10-14');
  assert.equal(total, 5);
});

test('normalizeReason collapses variations to comparable text', () => {
  const a = normalizeReason('I have fever');
  const b = normalizeReason('Suffering from fever');
  assert.equal(a, b);
});

test('reason similarity check flags near duplicates', () => {
  const score = reasonMatchScore('Due to fever I cannot attend college', 'I have fever');
  assert.ok(score > 0.65);
});

test('leave balance uses approved leave only', () => {
  const balance = getLeaveBalance({ totalAllowed: 12, approvedLeaves: [2, 3, 1], pendingLeaves: [1], rejectedLeaves: [2] });
  assert.deepEqual(balance, { totalAllowed: 12, leaveTaken: 6, remaining: 6 });
});

test('risk levels classify based on attendance and absence', () => {
  assert.equal(getRiskLevel({ attendance: 78, adverseEvents: 2 }), 'MEDIUM');
  assert.equal(getRiskLevel({ attendance: 55, adverseEvents: 4 }), 'HIGH');
});

test('attendance impact preview calculates expected attendance', () => {
  const result = getAttendanceImpact(82, 5);
  assert.equal(result.current, 82);
  assert.equal(result.expected, 77);
  assert.equal(result.status, 'Warning: This leave may reduce attendance below the required percentage.');
});
