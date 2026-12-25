const ROMAN_MAP = {
  X: 'Class 10',
  IX: 'Class 9',
  VIII: 'Class 8',
  VII: 'Class 7',
  VI: 'Class 6',
  V: 'Class 5',
  IV: 'Class 4',
  III: 'Class 3',
  II: 'Class 2',
  I: 'Class 1',
};

export function formatClassLabel(raw) {
  if (!raw) return 'Unassigned';
  const s = String(raw).trim();
  if (/^(Nursery|L\.?K\.?G|U\.?K\.?G)$/i.test(s)) {
    return s.toUpperCase().replace(/\./g, '');
  }
  const directMatch = s.match(/^Class\s+(X|IX|VIII|VII|VI|V|IV|III|II|I)(\b.*)?$/i);
  if (directMatch) {
    const numLabel = ROMAN_MAP[directMatch[1].toUpperCase()];
    return `${numLabel}${directMatch[2] || ''}`;
  }
  const bareRoman = s.match(/^(X|IX|VIII|VII|VI|V|IV|III|II|I)$/);
  if (bareRoman) {
    return ROMAN_MAP[bareRoman[1]];
  }
  if (/^\d+$/.test(s)) {
    return `Class ${s}`;
  }
  const ordinal = s.match(/^(\d+)(st|nd|rd|th)\s+Class$/i);
  if (ordinal) {
    return `Class ${ordinal[1]}`;
  }
  return s;
}

export function normalizeClassForApi(raw) {
  if (!raw) return '10';
  const s = String(raw).trim();
  if (/^nursery/i.test(s)) return 'Nursery';
  if (/^l\.?k\.?g$/i.test(s)) return 'LKG';
  if (/^u\.?k\.?g$/i.test(s)) return 'UKG';
  const m = s.match(/(\d+)/);
  if (m) return m[1];
  return s;
}

export function getCurrentAttendanceSession(date = new Date()) {
  const istStr = date.toLocaleString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  });
  const hour = parseInt(istStr.split(':')[0], 10) || 0;
  const isAfternoon = hour >= 13;
  return {
    session: isAfternoon ? 'AFTERNOON' : 'MORNING',
    label: isAfternoon ? 'Afternoon Session' : 'Morning Session',
    istHour: hour,
    isAfternoonOpen: isAfternoon,
  };
}

export function formatIstTime(date = new Date()) {
  return date.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatCurrencyInr(amount) {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN')}`;
}
