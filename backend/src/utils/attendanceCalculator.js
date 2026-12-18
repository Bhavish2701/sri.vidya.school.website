/**
 * Universal School EMS Attendance Calculation Utility
 *
 * Formula:
 *   Attendance % = (Attended Classes or Days / Total Classes or Days) × 100
 *
 * Zero-Record Rule:
 *   If total === 0 (or invalid), returns percentage: null (never NaN, Infinity, or fake defaults).
 *
 * @param {number} attendedCount
 * @param {number} totalCount
 * @returns {{ attended: number, total: number, percentage: number | null }}
 */
function calculateAttendancePercentage(attendedCount = 0, totalCount = 0) {
  const total = Math.max(0, Number(totalCount) || 0);
  const attended = Math.max(0, Math.min(total, Number(attendedCount) || 0));

  if (total === 0) {
    return {
      attended: 0,
      total: 0,
      percentage: null,
    };
  }

  return {
    attended,
    total,
    percentage: Math.round((attended / total) * 100),
  };
}

/**
 * Resolve June 1 – May 31 academic year bounds.
 * If academicYearStr is omitted/invalid, derives from referenceDate:
 *   June–Dec => YYYY-(YYYY+1), Jan–May => (YYYY-1)-YYYY.
 */
function getAcademicYearBounds(academicYearStr = '', referenceDate = new Date()) {
  const m = /^(\d{4})-(\d{4})$/.exec(String(academicYearStr || '').trim());
  let startYear;
  let endYear;

  if (m) {
    startYear = parseInt(m[1], 10);
    endYear = parseInt(m[2], 10);
  } else {
    const ref = new Date(referenceDate);
    const yr = ref.getUTCFullYear();
    const mon = ref.getUTCMonth(); // 0=Jan .. 11=Dec
    if (mon >= 5) {
      startYear = yr;
      endYear = yr + 1;
    } else {
      startYear = yr - 1;
      endYear = yr;
    }
  }

  const startDate = new Date(Date.UTC(startYear, 5, 1, 0, 0, 0, 0)); // June 1
  const endDate = new Date(Date.UTC(endYear, 4, 31, 23, 59, 59, 999)); // May 31

  return {
    academicYear: `${startYear}-${endYear}`,
    startYear,
    endYear,
    startDate,
    endDate,
    label: `June ${startYear} – May ${endYear}`,
  };
}

const PRESENT_STATUSES = new Set(['PRESENT', 'LATE', 'HALF_DAY']);
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * Group attendance records by month within the June–May academic year window,
 * progressively up through the current month (capped at May of endYear).
 * Returns exact cumulative totals summed from the monthly rows.
 */
function buildMonthlyAttendanceBreakdown(records = [], { academicYear = '', enrolmentDate = null, now = new Date() } = {}) {
  const bounds = getAcademicYearBounds(academicYear, now);
  const enrolStart = enrolmentDate
    ? new Date(Date.UTC(new Date(enrolmentDate).getUTCFullYear(), new Date(enrolmentDate).getUTCMonth(), new Date(enrolmentDate).getUTCDate(), 0, 0, 0, 0))
    : null;

  const effectiveStart = enrolStart && enrolStart > bounds.startDate ? enrolStart : bounds.startDate;
  const filtered = (Array.isArray(records) ? records : []).filter((r) => {
    if (!r || !r.date) return false;
    const d = new Date(r.date);
    return d >= effectiveStart && d <= bounds.endDate;
  });

  if (filtered.length === 0) {
    return {
      academicYear: bounds.academicYear,
      academicYearLabel: bounds.label,
      startDate: bounds.startDate,
      endDate: bounds.endDate,
      monthlyBreakdown: [],
      attended: 0,
      total: 0,
      absent: 0,
      percentage: null,
    };
  }

  const byMonth = new Map();
  for (const r of filtered) {
    const d = new Date(r.date);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    if (!byMonth.has(key)) byMonth.set(key, { workingDays: 0, presentDays: 0 });
    const bucket = byMonth.get(key);
    bucket.workingDays += 1;
    if (PRESENT_STATUSES.has(String(r.status || '').toUpperCase())) {
      bucket.presentDays += 1;
    }
  }

  // Build progressive month list from first recorded/start month up to min(now, endDate)
  const sortedKeys = Array.from(byMonth.keys()).sort();
  const firstParts = sortedKeys[0].split('-').map(Number);
  const cursor = new Date(Date.UTC(firstParts[0], firstParts[1] - 1, 1));
  const nowMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const endMonthStart = new Date(Date.UTC(bounds.endYear, 4, 1)); // May endYear
  const capDate = nowMonthStart < endMonthStart ? nowMonthStart : endMonthStart;
  const lastRecordedParts = sortedKeys[sortedKeys.length - 1].split('-').map(Number);
  const lastRecordedMonth = new Date(Date.UTC(lastRecordedParts[0], lastRecordedParts[1] - 1, 1));
  const finalMonth = lastRecordedMonth > capDate ? lastRecordedMonth : capDate;

  const monthlyBreakdown = [];
  let sumWorking = 0;
  let sumPresent = 0;

  while (cursor <= finalMonth) {
    const y = cursor.getUTCFullYear();
    const mIdx = cursor.getUTCMonth();
    const key = `${y}-${String(mIdx + 1).padStart(2, '0')}`;
    const bucket = byMonth.get(key) || { workingDays: 0, presentDays: 0 };
    if (bucket.workingDays > 0 || byMonth.has(key)) {
      const calc = calculateAttendancePercentage(bucket.presentDays, bucket.workingDays);
      const absentDays = Math.max(0, calc.total - calc.attended);
      sumWorking += calc.total;
      sumPresent += calc.attended;
      monthlyBreakdown.push({
        monthKey: key,
        monthLabel: `${MONTH_NAMES[mIdx]} ${y}`,
        workingDays: calc.total,
        presentDays: calc.attended,
        absentDays,
        percentage: calc.percentage,
      });
    }
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  const cumulative = calculateAttendancePercentage(sumPresent, sumWorking);

  return {
    academicYear: bounds.academicYear,
    academicYearLabel: bounds.label,
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    monthlyBreakdown,
    attended: cumulative.attended,
    total: cumulative.total,
    absent: Math.max(0, cumulative.total - cumulative.attended),
    percentage: cumulative.percentage,
  };
}

module.exports = {
  calculateAttendancePercentage,
  getAcademicYearBounds,
  buildMonthlyAttendanceBreakdown,
};
