// Shared formatting and normalization utilities for the Edufills Agent Workspace

export const ACTIVE_STATUSES = ['Pending', 'Confirmed', 'Arrived', 'In Progress'];

export const DOCUMENT_ITEMS = [
  { key: 'profilePicUrl', label: 'Passport Photo', shortLabel: 'Photo' },
  { key: 'signatureUrl', label: 'Signature', shortLabel: 'Signature' },
  { key: 'aadharUrl', label: 'Aadhaar Card', shortLabel: 'Aadhaar' },
  { key: 'tenthUrl', label: '10th Marksheet', shortLabel: '10th' },
  { key: 'twelfthUrl', label: '12th Marksheet', shortLabel: '12th' },
  { key: 'thumbUrl', label: 'Thumb Impression', shortLabel: 'Thumb' },
  { key: 'domicileUrl', label: 'Domicile Certificate', shortLabel: 'Domicile' },
  { key: 'casteUrl', label: 'Caste Certificate', shortLabel: 'Caste' },
];

export const normalizePhone = (phone = '') => String(phone).replace(/\D/g, '').slice(-10);

export const formatPhoneDisplay = (phone = '') => {
  const clean = normalizePhone(phone);
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  const raw = String(phone || '').trim();
  return raw && raw.toUpperCase() !== 'N/A' ? raw : 'Not provided';
};

export const formatCurrency = (amount) => {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) return '₹0';
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
};

export const getTodayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const formatDateLabel = (dateStr = '') => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatSlotDisplay = (student = {}) => {
  const rawTime = String(student?.slotTime || student?.selectedSlot || '').trim();
  if (student?.liveRequestId || rawTime.toLowerCase() === 'live') {
    return 'Instant Live Session';
  }
  return rawTime && rawTime.toUpperCase() !== 'N/A' ? rawTime : 'Scheduled Slot';
};

export const formatSourceBadge = (student = {}) => {
  const inst = String(student?.institute || '').trim();
  if (inst && !/^online/i.test(inst)) return inst;
  if (student?.liveRequestId || student?.collectionName === '__backend_live_queue__') return 'Live Connect';
  if (student?.collectionName === 'Slot_Bookings') return 'Booked Slot';
  return 'Online Portal';
};

export const formatStatusMeta = (status = 'Pending') => {
  switch (status) {
    case 'Completed':
      return {
        label: 'Filled & Done',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500',
      };
    case 'Confirmed':
      return {
        label: 'Slot Claimed',
        badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
        dotClass: 'bg-blue-500',
      };
    case 'Arrived':
      return {
        label: 'At Desk',
        badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        dotClass: 'bg-indigo-500',
      };
    case 'In Progress':
      return {
        label: 'Filling Form',
        badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
        dotClass: 'bg-violet-500',
      };
    case 'Absent':
    case 'Cancelled':
      return {
        label: status === 'Absent' ? 'Absent' : 'Cancelled',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
        dotClass: 'bg-rose-500',
      };
    default:
      return {
        label: 'Pending',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        dotClass: 'bg-amber-500',
      };
  }
};

export const getStudentTokenClean = (student = {}) => {
  const token = String(student?.tokenNumber || '').trim();
  if (!token || token.toUpperCase() === 'N/A') return '';
  return token;
};

export const getStudentAppNumberClean = (student = {}) => {
  const num = String(student?.applicationNumber || '').trim();
  if (!num || num.toUpperCase() === 'N/A') return '';
  return num;
};

export const isImageUrl = (url = '') => {
  const lower = String(url || '').toLowerCase();
  if (lower.startsWith('data:image/')) return true;
  if (lower.startsWith('edufills-vault://private/image/')) return true;
  if (lower.startsWith('edufills-vault://private/raw/') || lower.includes('.pdf') || lower.includes('/raw/upload')) return false;
  return /\.(png|jpe?g|webp|gif|bmp|avif)(\?|#|$)/i.test(lower) || lower.includes('cloudinary');
};

export const buildDailyTrendData = (students = [], days = 7) => {
  const out = [];
  const base = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const iso = `${y}-${m}-${day}`;
    const label = d.toLocaleDateString('en-IN', { weekday: 'short' });

    const dayRows = students.filter((s) => {
      const sDate = String(s?.slotDate || s?.selectedDate || '').slice(0, 10);
      return sDate === iso;
    });

    out.push({
      date: iso,
      day: label,
      completed: dayRows.filter((s) => s?.status === 'Completed').length,
      total: dayRows.length,
      revenue: dayRows.reduce(
        (sum, s) => (String(s?.paymentStatus || '').toLowerCase() === 'paid' ? sum + Number(s?.paymentAmount || 0) : sum),
        0
      ),
    });
  }
  return out;
};

export const exportStudentsCsv = (students = [], filename = 'edufills-agent-report.csv') => {
  const headers = [
    'Token',
    'Candidate Name',
    'Mobile',
    'Exam',
    'Category',
    'Institute / Source',
    'Date',
    'Slot',
    'Status',
    'Payment Status',
    'Amount (INR)',
    'Application Number',
  ];

  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const rows = students.map((s) => [
    getStudentTokenClean(s),
    s?.fullName || '',
    formatPhoneDisplay(s?.mobile),
    s?.exam || '',
    s?.category || 'General',
    formatSourceBadge(s),
    s?.slotDate || s?.selectedDate || '',
    formatSlotDisplay(s),
    s?.status || 'Pending',
    s?.paymentStatus || 'Due',
    Number(s?.paymentAmount || 0),
    getStudentAppNumberClean(s),
  ]);

  const csv = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};
