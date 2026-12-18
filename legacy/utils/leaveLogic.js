function calculateLeaveDays(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  if (end < start) return 0;
  const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
  return diff > 0 ? diff : 0;
}

function normalizeReason(reason = '') {
  return String(reason)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|a|an|i|have|has|due|to|of|and|for|from|my|am|is|are|with|cannot|can't|attend|college|class|because|as|on|in|at|it|this|that|suffering|suffered|suffers|feeling)\b/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(word => {
      const synonyms = {
        sick: 'fever',
        unwell: 'fever',
        ill: 'fever',
        vomiting: 'fever',
        headache: 'fever',
        body: 'fever',
        feverish: 'fever',
        appointment: 'medical',
        doctor: 'medical',
        treatment: 'medical',
        emergency: 'emergency',
        family: 'family',
        marriage: 'family',
        function: 'function',
        exam: 'exam',
        cannot: 'cannot'
      };
      return synonyms[word] || word;
    })
    .join(' ')
    .trim();
}

function reasonMatchScore(reasonA, reasonB) {
  const a = normalizeReason(reasonA);
  const b = normalizeReason(reasonB);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const aWords = new Set(a.split(' '));
  const bWords = new Set(b.split(' '));
  const overlap = [...aWords].filter(word => bWords.has(word)).length;
  const keywordBonus = [...aWords].some(word => bWords.has(word)) ? 0.45 : 0;
  const base = overlap / Math.max(aWords.size, bWords.size || 1);
  const substringBoost = a.includes(b) || b.includes(a) ? 0.25 : 0;
  return Math.min(1, Number((base + keywordBonus + substringBoost).toFixed(2)));
}

function getLeaveBalance({ totalAllowed = 0, approvedLeaves = [] }) {
  const leaveTaken = (approvedLeaves || []).reduce((total, value) => total + Number(value || 0), 0);
  const total = Number(totalAllowed || 0);
  return {
    totalAllowed: total,
    leaveTaken,
    remaining: Math.max(total - leaveTaken, 0)
  };
}

function getRiskLevel({ attendance = 100, adverseEvents = 0 }) {
  if (attendance < 60 || adverseEvents >= 4) return 'HIGH';
  if (attendance < 80 || adverseEvents >= 2) return 'MEDIUM';
  return 'LOW';
}

function getAttendanceImpact(currentAttendance, leaveDays) {
  const current = Number(currentAttendance || 0);
  const days = Number(leaveDays || 0);
  const expected = Math.max(0, current - days);
  const status = expected < 80 || current - days < 80
    ? 'Warning: This leave may reduce attendance below the required percentage.'
    : 'Attendance remains within the required policy.';
  return {
    current,
    expected,
    status
  };
}

module.exports = {
  calculateLeaveDays,
  normalizeReason,
  reasonMatchScore,
  getLeaveBalance,
  getRiskLevel,
  getAttendanceImpact
};
