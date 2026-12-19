export const MARKS_TO_RANK_TABLE = [
  { score: 720, rank: 50 }, { score: 715, rank: 220 }, { score: 710, rank: 800 },
  { score: 705, rank: 1400 }, { score: 700, rank: 2200 }, { score: 695, rank: 3200 },
  { score: 690, rank: 4500 }, { score: 685, rank: 6500 }, { score: 680, rank: 9500 },
  { score: 675, rank: 11500 }, { score: 670, rank: 14000 }, { score: 660, rank: 21000 },
  { score: 650, rank: 29000 }, { score: 640, rank: 39000 }, { score: 630, rank: 50000 },
  { score: 620, rank: 62000 }, { score: 610, rank: 75000 }, { score: 600, rank: 89000 },
  { score: 590, rank: 104000 }, { score: 580, rank: 120000 }, { score: 570, rank: 138000 },
  { score: 560, rank: 157000 }, { score: 550, rank: 178000 }, { score: 540, rank: 200000 },
  { score: 530, rank: 225000 }, { score: 500, rank: 300000 }, { score: 450, rank: 480000 },
  { score: 400, rank: 680000 }, { score: 350, rank: 920000 }, { score: 300, rank: 1150000 },
  { score: 200, rank: 1650000 }, { score: 100, rank: 2200000 }, { score: 0, rank: 2500000 },
];

export const NEET_TOTAL_APPEARED_BASELINE = 2350000;

export function calculateEstimatedRankFromMarks(score) {
  const s = Number(score);
  if (!Number.isFinite(s) || s <= 0) return 2500000;
  if (s >= 720) return 50;
  for (let i = 0; i < MARKS_TO_RANK_TABLE.length - 1; i++) {
    const hi = MARKS_TO_RANK_TABLE[i];
    const lo = MARKS_TO_RANK_TABLE[i + 1];
    if (s <= hi.score && s >= lo.score) {
      const scoreDiff = hi.score - lo.score;
      const rankDiff = lo.rank - hi.rank;
      const scoreDrop = hi.score - s;
      return Math.round(hi.rank + (scoreDrop / scoreDiff) * rankDiff);
    }
  }
  return 1000000;
}

export function calculateEstimatedRankFromPercentile(percentile) {
  const p = Number(percentile);
  if (!Number.isFinite(p) || p <= 0) return NEET_TOTAL_APPEARED_BASELINE;
  if (p >= 100) return 1;
  return Math.max(1, Math.round(((100 - p) / 100) * NEET_TOTAL_APPEARED_BASELINE));
}

export const STATE_DISTRICTS = {
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore', 'Kurnool', 'Kadapa'],
  'Assam': ['Guwahati', 'Dibrugarh', 'Silchar', 'Jorhat', 'Tezpur'],
  'Bihar': ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur', 'Darbhanga', 'Nalanda'],
  'Chhattisgarh': ['Raipur', 'Bhilai', 'Bilaspur', 'Jagdalpur', 'Korba'],
  'Delhi': ['New Delhi', 'North Delhi', 'South Delhi', 'East Delhi', 'West Delhi', 'Central Delhi'],
  'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Bhavnagar', 'Jamnagar'],
  'Haryana': ['Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Rohtak', 'Hisar'],
  'Himachal Pradesh': ['Shimla', 'Mandi', 'Dharamshala', 'Solan', 'Bilaspur'],
  'Jammu & Kashmir': ['Srinagar', 'Jammu', 'Anantnag', 'Baramulla', 'Samba'],
  'Jharkhand': ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro', 'Hazaribagh', 'Deoghar'],
  'Karnataka': ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubli', 'Belagavi', 'Gulbarga'],
  'Kerala': ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Thrissur', 'Kollam'],
  'Madhya Pradesh': ['Bhopal', 'Indore', 'Gwalior', 'Jabalpur', 'Ujjain', 'Rewa'],
  'Maharashtra': ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Aurangabad', 'Thane'],
  'Manipur': ['Imphal', 'Thoubal', 'Bishnupur', 'Churachandpur', 'Senapati'],
  'Odisha': ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Berhampur', 'Sambalpur'],
  'Puducherry': ['Puducherry', 'Karaikal', 'Mahe', 'Yanam'],
  'Punjab': ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda'],
  'Rajasthan': ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer', 'Bikaner'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem'],
  'Telangana': ['Hyderabad', 'Warangal', 'Nizamabad', 'Karimnagar'],
  'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Varanasi', 'Agra', 'Prayagraj', 'Meerut', 'Gorakhpur'],
  'Uttarakhand': ['Dehradun', 'Haridwar', 'Roorkee', 'Haldwani', 'Rishikesh'],
  'West Bengal': ['Kolkata', 'Howrah', 'Darjeeling', 'Siliguri', 'Asansol', 'Burdwan'],
};

export const CATEGORY_OPTIONS = [
  { value: 'General', label: 'General (UR)' },
  { value: 'OBC', label: 'OBC-NCL' },
  { value: 'EWS', label: 'EWS' },
  { value: 'SC', label: 'SC' },
  { value: 'ST', label: 'ST' },
];

export const DEFAULT_NEET_COURSES = ['All', 'MBBS', 'BDS', 'B.Sc. Nursing', 'AIIMS'];
export const DEFAULT_BOARD_COURSES = ['All', 'B.Sc', 'B.A', 'B.Com', 'BBA', 'BCA', 'B.Tech'];

export function mergeCoursesList(exam, dbCourses = []) {
  const base = exam === '12th' ? DEFAULT_BOARD_COURSES : DEFAULT_NEET_COURSES;
  const set = new Set(base);
  for (const c of dbCourses) {
    if (c && typeof c === 'string') set.add(c.trim());
  }
  return Array.from(set);
}

export function mergeStatesList(dbStates = []) {
  const set = new Set(Object.keys(STATE_DISTRICTS));
  for (const s of dbStates) {
    if (s && typeof s === 'string' && s !== 'India') set.add(s.trim());
  }
  return ['All India (Any State)', ...Array.from(set).sort()];
}
