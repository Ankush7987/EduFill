import React, { useState, useEffect, useRef } from 'react';
import { Upload, Trash2, Search, Database, FileText, Loader2, AlertCircle, RefreshCw, Filter, AlertTriangle, Sparkles, Plus, Edit, Save, X, Lock, LogOut, GraduationCap, Activity, Download, ChevronDown, MapPin, CheckCircle2, ShieldAlert, GitMerge, Copy, Replace, ShieldCheck, FileJson } from 'lucide-react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { getApiBaseUrl } from '../utils/apiBase';
import { generateCollegeDatabasePdf } from '../utils/collegePdfExport';
import CollegeCutoffsManager from '../components/admin/CollegeCutoffsManager';

// 🚀 FIXED: Added custom SEO component for noindex feature
import SEO from '../components/SEO';

const API_BASE_URL = getApiBaseUrl();
const TOKEN_STORAGE_KEY = 'edufill_college_admin_token';

// 🌟 DYNAMIC STATE & DISTRICT DATA
const stateDistricts = {
  "Andhra Pradesh": ["Visakhapatnam", "Vijayawada", "Guntur", "Nellore", "Kurnool", "Kadapa"],
  "Assam": ["Guwahati", "Dibrugarh", "Silchar", "Jorhat", "Tezpur", "Kamrup "],
  "Bihar": ["Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Darbhanga", "Nalanda"],
  "Chhattisgarh": ["Raipur", "Bhilai", "Bilaspur", "Jagdalpur", "Korba"],
  "Delhi": ["New Delhi", "North Delhi", "South Delhi", "East Delhi", "West Delhi", "Central Delhi"],
  "Gujarat": ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Jamnagar"],
  "Haryana": ["Gurugram", "Faridabad", "Panipat", "Ambala", "Rohtak", "Hisar"],
  "Himachal Pradesh": ["Shimla", "Mandi", "Dharamshala", "Solan", "Bilaspur"],
  "Jammu & Kashmir": ["Srinagar", "Jammu", "Anantnag", "Baramulla", "Samba"],
  "Jharkhand": ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro", "Hazaribagh", "Deoghar"],
  "Karnataka": ["Bengaluru", "Mysuru", "Mangaluru", "Hubli", "Belagavi", "Gulbarga", "Kalaburagi"],
  "Kerala": ["Thiruvananthapuram", "Kochi", "Kozhikode", "Thrissur", "Kollam"],
  "Madhya Pradesh": ["Bhopal", "Indore", "Gwalior", "Jabalpur", "Ujjain", "Rewa"],
  "Maharashtra": ["Mumbai", "Pune", "Nagpur", "Nashik", "Aurangabad", "Thane"],
  "Odisha": ["Bhubaneswar", "Cuttack", "Rourkela", "Berhampur", "Sambalpur", "khordha"],
  "Punjab": ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda"],
  "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner"],
  "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tiruvallur"],
  "Telangana": ["Hyderabad", "Warangal", "Nizamabad", "Karimnagar", "Yadadri Bhuvanagiri"],
  "Uttar Pradesh": ["Lucknow", "Kanpur", "Varanasi", "Agra", "Prayagraj", "Meerut", "Gorakhpur", "Raebareli", "Aligarh"],
  "Uttarakhand": ["Dehradun", "Haridwar", "Roorkee", "Haldwani", "Rishikesh"],
  "West Bengal": ["Kolkata", "Howrah", "Darjeeling", "Siliguri", "Asansol", "Burdwan", "Nadia", "Purba Bardhaman"],
  "Manipur": ["Imphal", "Thoubal", "Bishnupur", "Churachandpur", "Senapati", "Imphal West"],
  "Puducherry": ["Puducherry", "Karaikal", "Mahe", "Yanam"]
};

// 🌟 PREMIUM UI COMPONENT: Custom Searchable Dropdown
const SearchableDropdown = ({ label, value, onChange, options, placeholder, required, disabled }) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = options.filter(opt => opt.toLowerCase().includes((value || '').toLowerCase()));

  return (
    <div className="relative" ref={wrapperRef}>
      <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1">{label}</label>
      <div className={`flex items-center w-full border-2 border-gray-200 focus-within:border-indigo-600 rounded-xl px-3 py-2 bg-white transition-colors ${disabled ? 'opacity-60 bg-gray-50 cursor-not-allowed' : ''}`}>
        <input
          type="text"
          required={required}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          disabled={disabled}
          placeholder={placeholder}
          className="w-full outline-none font-medium text-sm text-gray-800 bg-transparent disabled:cursor-not-allowed"
          autoComplete="off"
        />
        <ChevronDown size={16} className={`text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180 text-indigo-600' : ''} cursor-pointer`} onClick={() => !disabled && setIsOpen(!isOpen)} />
      </div>

      {isOpen && !disabled && (
        <div className="absolute z-[60] w-full mt-2 bg-white border border-gray-100 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.1)] max-h-48 overflow-y-auto custom-scrollbar py-1 left-0">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt, idx) => (
              <div
                key={idx}
                className="px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer transition-colors flex items-center gap-2"
                onClick={() => {
                  onChange(opt);
                  setIsOpen(false);
                }}
              >
                <MapPin size={14} className="text-gray-400 shrink-0" /> <span className="truncate">{opt}</span>
              </div>
            ))
          ) : (
            <div className="px-4 py-3 text-sm text-gray-400 italic text-center">No exact match found</div>
          )}
        </div>
      )}
    </div>
  );
};

const ADMIN_EMAILS = [
  'admin@edufill.com',
  'officialankush84ya@gmail.com',
  'ankushchaurasiya8@gmail.com',
];

export default function AdminDashboard() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [adminToken, setAdminToken] = useState(() => sessionStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [authMode, setAuthMode] = useState('firebase');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user || null);
      if (!user) {
        setIsFirebaseAdmin(false);
        setAuthReady(true);
        return;
      }

      let verifiedAdmin = false;
      try {
        const email = String(user.email || '').trim().toLowerCase();
        if (email && ADMIN_EMAILS.includes(email)) {
          verifiedAdmin = true;
        }
        if (!verifiedAdmin) {
          const tokenResult = await user.getIdTokenResult().catch(() => null);
          const claims = tokenResult?.claims || {};
          if (claims.admin === true || claims.role === 'admin') {
            verifiedAdmin = true;
          }
        }
        if (!verifiedAdmin) {
          const userDoc = await getDoc(doc(db, 'Users', user.uid)).catch(() => null);
          if (userDoc?.exists() && userDoc.data()?.role === 'admin') {
            verifiedAdmin = true;
          }
        }
      } catch {
        verifiedAdmin = false;
      }

      setIsFirebaseAdmin(verifiedAdmin);
      if (!verifiedAdmin && !sessionStorage.getItem(TOKEN_STORAGE_KEY)) {
        setLoginError('This signed-in account does not have Admin privileges.');
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const isAuthenticated = Boolean((firebaseUser && isFirebaseAdmin) || adminToken);

  const getAuthHeaders = async (extra = {}) => {
    if (auth.currentUser && isFirebaseAdmin) {
      const idToken = await auth.currentUser.getIdToken();
      return { ...extra, Authorization: `Bearer ${idToken}` };
    }
    if (adminToken) {
      return { ...extra, Authorization: `Bearer ${adminToken}` };
    }
    throw new Error('Admin session missing. Please sign in again.');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      if (authMode === 'token') {
        const cleanToken = tokenInput.trim();
        if (!cleanToken) throw new Error('Please enter your Admin API token.');
        const verifyRes = await fetch(`${API_BASE_URL}/api/colleges/admin-search?exam=NEET`, {
          headers: { Authorization: `Bearer ${cleanToken}` },
        });
        if (!verifyRes.ok) {
          const errBody = await verifyRes.json().catch(() => ({}));
          throw new Error(errBody.message || errBody.error || 'Invalid Admin API token.');
        }
        sessionStorage.setItem(TOKEN_STORAGE_KEY, cleanToken);
        setAdminToken(cleanToken);
        setTokenInput('');
      } else {
        await signInWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
        setPasswordInput('');
      }
    } catch (err) {
      setLoginError(err?.message || 'Access denied. Please check your admin credentials.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem('edufill_admin_auth');
    setAdminToken('');
    setPasswordInput('');
    setDataError('');
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
  };
  
  const [adminWorkspace, setAdminWorkspace] = useState('cutoffs_5yr'); // 'cutoffs_5yr' | 'legacy_pdf'
  const [activeExamMode, setActiveExamMode] = useState('NEET'); 

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState('');
  const [pdfPreviewData, setPdfPreviewData] = useState(null);
  const [resolutionMode, setResolutionMode] = useState('merge_higher');
  const [committingPdf, setCommittingPdf] = useState(false);

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportStatusMsg, setExportStatusMsg] = useState('');

  const [dupScanReport, setDupScanReport] = useState(null);
  const [scanningDuplicates, setScanningDuplicates] = useState(false);
  const [cleaningDuplicatesNow, setCleaningDuplicatesNow] = useState(false);
  
  const [colleges, setColleges] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState('');
  
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [isDeletingBulk, setIsDeletingBulk] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentEditId, setCurrentEditId] = useState(null);
  const [isSavingData, setIsSavingData] = useState(false); 
  
  const [formData, setFormData] = useState({
    name: '', state: '', district: '', course: 'MBBS', exam: 'NEET',
    cutoffs: { General: '', OBC: '', EWS: '', SC: '', ST: '' }
  });

  const fetchColleges = async () => {
    setLoadingData(true);
    setDataError('');
    try {
      const url = new URL(`${API_BASE_URL}/api/colleges/admin-search`);
      if (searchTerm) url.searchParams.append("search", searchTerm);
      if (activeFilter !== 'All') url.searchParams.append("filter", activeFilter);
      url.searchParams.append("exam", activeExamMode); 

      const headers = await getAuthHeaders();
      const response = await fetch(url, { headers });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || data.error || `Request failed (${response.status})`);
      }

      setColleges(data.colleges || []); 
      setTotalRecords(data.totalFound || 0); 
    } catch (error) {
      console.error("Error fetching data:", error);
      setColleges([]);
      setTotalRecords(0);
      setDataError(
        error?.message === 'Failed to fetch'
          ? `Cannot reach backend at ${API_BASE_URL}. Ensure backend server is running.`
          : error?.message || 'Failed to load colleges from MongoDB.'
      );
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      const delaySearch = setTimeout(() => { fetchColleges(); }, 500); 
      return () => clearTimeout(delaySearch);
    }
  }, [searchTerm, activeFilter, activeExamMode, isAuthenticated]);

  const clearBackendCache = async () => {
    try {
      const headers = await getAuthHeaders();
      await fetch(`${API_BASE_URL}/api/colleges/clear-cache`, { method: "POST", headers });
    } catch (e) {
      console.error("Cache Clear Error:", e);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return alert("Pehle ek PDF file select karein!");
    setUploading(true);
    setUploadMessage('');
    const uploadData = new FormData();
    uploadData.append('pdf', file);
    uploadData.append('exam', activeExamMode);

    try {
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/api/colleges/upload-pdf/preview`, {
        method: "POST",
        headers,
        body: uploadData,
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.success) {
        setPdfPreviewData(result);
        setResolutionMode('merge_higher');
        setUploadMessage(`PDF analyzed: ${result.stats?.uniqueExtracted || 0} unique colleges found (${result.stats?.conflictCount || 0} already in DB). Choose import option.`);
      } else {
        setUploadMessage("❌ Error: " + (result.error || result.message || "PDF analysis failed"));
      }
    } catch (error) {
      setUploadMessage("❌ " + (error?.message || "Server se connect nahi ho paya."));
    } finally {
      setUploading(false);
    }
  };

  const handleCommitPdfUpload = async () => {
    if (!pdfPreviewData?.parseId) return;
    setCommittingPdf(true);
    try {
      const headers = await getAuthHeaders({ "Content-Type": "application/json" });
      const response = await fetch(`${API_BASE_URL}/api/colleges/upload-pdf/commit`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          parseId: pdfPreviewData.parseId,
          resolutionMode,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.success) {
        setUploadMessage(`✅ ${result.message}`);
        setPdfPreviewData(null);
        setFile(null);
        await fetchColleges();
      } else {
        alert("Commit failed: " + (result.error || result.message || response.status));
      }
    } catch (error) {
      alert("Error saving PDF data: " + error.message);
    } finally {
      setCommittingPdf(false);
    }
  };

  const handleDiscardPdfUpload = async () => {
    const parseId = pdfPreviewData?.parseId;
    setPdfPreviewData(null);
    setUploadMessage('Upload cancelled — database untouched.');
    if (!parseId) return;
    try {
      const headers = await getAuthHeaders({ "Content-Type": "application/json" });
      await fetch(`${API_BASE_URL}/api/colleges/upload-pdf/commit`, {
        method: "POST",
        headers,
        body: JSON.stringify({ parseId, resolutionMode: 'cancel' }),
      });
    } catch {}
  };

  const handleDownloadDatabasePdf = async (scope = 'all') => {
    setIsExportingPdf(true);
    setExportStatusMsg('');
    try {
      const url = new URL(`${API_BASE_URL}/api/colleges/export`);
      url.searchParams.append('scope', scope);
      if (scope === 'filtered') {
        url.searchParams.append('exam', activeExamMode);
        if (activeFilter !== 'All') url.searchParams.append('filter', activeFilter);
        if (searchTerm) url.searchParams.append('search', searchTerm);
      }

      const headers = await getAuthHeaders();
      const response = await fetch(url, { headers });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        throw new Error(result.error || result.message || `Export failed (${response.status})`);
      }

      const list = result.colleges || [];
      if (list.length === 0) {
        alert('Database me export karne ke liye koi college record nahi mila.');
        return;
      }

      const scopeLabel =
        scope === 'filtered'
          ? `${activeExamMode} (${activeFilter}${searchTerm ? ` • Search: ${searchTerm}` : ''})`
          : 'Complete Database (All Exams)';

      const info = generateCollegeDatabasePdf({ colleges: list, scopeLabel });
      setExportStatusMsg(`✅ Downloaded ${info.count} colleges across ${info.totalPages} pages (${info.fileName})`);
      setTimeout(() => setExportStatusMsg(''), 6000);
    } catch (error) {
      alert('PDF Download Failed: ' + (error?.message || 'Unknown error'));
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleCSVUpload = async (e) => {
    e.preventDefault();
    if (!file) return alert("Please select a CSV file!");
    setUploading(true); setUploadMessage('Parsing CSV Data...');

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target.result;
        const lines = text.split('\n').filter(line => line.trim().length > 0);
        if (lines.length < 2) throw new Error("CSV is empty or missing data.");

        const collegesData = [];
        for (let i = 1; i < lines.length; i++) {
          const row = lines[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(item => item.replace(/^"|"$/g, '').trim());
          if (row.length >= 4 && row[0] !== '') {
            collegesData.push({
              name: row[0], state: row[1] || 'India', district: row[2] || '', course: row[3],
              cutoffs: {
                General: parseFloat(row[4]) || 0, 
                OBC: parseFloat(row[5]) || 0, 
                EWS: parseFloat(row[6]) || 0, 
                SC: parseFloat(row[7]) || 0, 
                ST: parseFloat(row[8]) || 0,
              }
            });
          }
        }

        setUploadMessage(`Importing ${collegesData.length} records to Database...`);
        const headers = await getAuthHeaders({ "Content-Type": "application/json" });
        const response = await fetch(`${API_BASE_URL}/api/colleges/bulk-add`, {
          method: "POST", headers,
          body: JSON.stringify({ exam: activeExamMode, colleges: collegesData })
        });
        
        const result = await response.json();
        if (response.ok) {
          setUploadMessage(`✅ ${result.message}`); 
          setFile(null); 
          await clearBackendCache(); 
          fetchColleges();
        } else {
          throw new Error(result.error || result.message || 'CSV upload failed');
        }

      } catch (err) { 
        setUploadMessage("❌ Error: " + err.message); 
      } finally { 
        setUploading(false); 
      }
    };
    reader.readAsText(file);
  };

  const downloadSampleCSV = () => {
    const csvContent = "Name,State,District,Course,General (%),OBC (%),EWS (%),SC (%),ST (%)\n\"Holkar Science College, Indore\",Madhya Pradesh,Indore,B.Sc,88.5,85.0,84.0,78.5,75.0\n\"Hindu College, Delhi\",Delhi,New Delhi,B.A,98.0,96.5,96.0,92.0,90.0\nChrist University,Karnataka,Bengaluru,BBA,92.5,0,0,0,0";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "Edufills_12th_Sample_Format.csv";
    link.click();
  };

  const handleDelete = async (id, name) => {
    if (window.confirm(`Kya aap sach me "${name}" ko delete karna chahte hain?`)) {
      try {
        const headers = await getAuthHeaders();
        const response = await fetch(`${API_BASE_URL}/api/colleges/delete/${id}`, { method: "DELETE", headers });
        if (response.ok) {
          await clearBackendCache();
          fetchColleges(); 
        } else {
          const errBody = await response.json().catch(() => ({}));
          alert("Delete failed: " + (errBody.message || errBody.error || response.status));
        }
      } catch (error) {
        alert("Delete error: " + error.message);
      }
    }
  };

  const handleBulkDelete = async () => {
    if (totalRecords === 0) return alert("Delete karne ke liye koi data nahi hai!");
    
    let warningMsg = `⚠️ DANGER ZONE ⚠️\n\nKya aap sach me in ${totalRecords} colleges ko HAMESHA ke liye delete karna chahte hain?\n\nFilters applied:\n- Exam: ${activeExamMode}\n- Course: ${activeFilter}\n- Search: ${searchTerm || 'None'}`;
    
    if (window.confirm(warningMsg)) {
      setIsDeletingBulk(true);
      try {
        const headers = await getAuthHeaders({ "Content-Type": "application/json" });
        const response = await fetch(`${API_BASE_URL}/api/colleges/bulk-delete`, {
          method: "POST",
          headers,
          body: JSON.stringify({ filter: activeFilter, search: searchTerm, exam: activeExamMode })
        });
        if (response.ok) {
          alert(`✅ Successfully deleted ${totalRecords} records!`);
          await clearBackendCache();
          fetchColleges(); 
        } else {
          const errBody = await response.json().catch(() => ({}));
          alert("Bulk delete failed: " + (errBody.message || errBody.error || response.status));
        }
      } catch (error) {
        alert("Bulk delete fail ho gaya: " + error.message);
      } finally {
        setIsDeletingBulk(false);
      }
    }
  };

  const handleCleanDuplicates = async () => {
    setScanningDuplicates(true);
    try {
      const headers = await getAuthHeaders({ "Content-Type": "application/json" });
      const response = await fetch(`${API_BASE_URL}/api/colleges/clean-duplicates`, {
        method: "POST",
        headers,
        body: JSON.stringify({ dryRun: true }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || result.error || "Failed to scan duplicates.");
      }

      if (!result.redundantCount || result.redundantCount === 0) {
        alert(`✅ ${result.message}`);
        return;
      }

      setDupScanReport(result);
    } catch (error) {
      alert("Scan Error: " + error.message);
    } finally {
      setScanningDuplicates(false);
    }
  };

  const handleConfirmCleanDuplicates = async () => {
    setCleaningDuplicatesNow(true);
    try {
      const headers = await getAuthHeaders({ "Content-Type": "application/json" });
      const response = await fetch(`${API_BASE_URL}/api/colleges/clean-duplicates`, {
        method: "POST",
        headers,
        body: JSON.stringify({ dryRun: false }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || result.error || "Failed to clean duplicates.");
      }
      setDupScanReport(null);
      alert(`✅ ${result.message}`);
      await fetchColleges();
    } catch (error) {
      alert("Clean Error: " + error.message);
    } finally {
      setCleaningDuplicatesNow(false);
    }
  };

  const openAddModal = () => {
    setIsEditing(false);
    setCurrentEditId(null);
    setFormData({ 
        name: '', state: '', district: '', exam: activeExamMode, 
        course: activeExamMode === 'NEET' ? 'MBBS' : 'B.Sc', 
        cutoffs: { General: '', OBC: '', EWS: '', SC: '', ST: '' } 
    });
    setIsModalOpen(true);
  };

  const openEditModal = (col) => {
    setIsEditing(true);
    setCurrentEditId(col.id);
    setFormData({
      name: col.name,
      state: col.state || '',
      district: col.district || '',
      exam: col.exam || 'NEET',
      course: col.course || 'MBBS',
      cutoffs: {
        General: col.cutoffs?.General || '',
        OBC: col.cutoffs?.OBC || '',
        EWS: col.cutoffs?.EWS || '',
        SC: col.cutoffs?.SC || '',
        ST: col.cutoffs?.ST || ''
      }
    });
    setIsModalOpen(true);
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    setIsSavingData(true); 
    try {
      const url = isEditing ? `${API_BASE_URL}/api/colleges/edit/${currentEditId}` : `${API_BASE_URL}/api/colleges/add`;
      const method = isEditing ? "PUT" : "POST";
      
      const payload = {
        ...formData,
        cutoffs: {
            General: parseFloat(formData.cutoffs.General) || 0,
            OBC: parseFloat(formData.cutoffs.OBC) || 0,
            EWS: parseFloat(formData.cutoffs.EWS) || 0,
            SC: parseFloat(formData.cutoffs.SC) || 0,
            ST: parseFloat(formData.cutoffs.ST) || 0,
        }
      };

      const headers = await getAuthHeaders({ "Content-Type": "application/json" });
      const response = await fetch(url, {
        method: method,
        headers,
        body: JSON.stringify(payload) 
      });

      if (response.ok) {
        await clearBackendCache();
        await fetchColleges();
        setIsModalOpen(false); 
      } else {
        const err = await response.json();
        alert("Operation failed: " + (err.error || err.message || response.status));
      }
    } catch (error) {
      alert("Error saving data: " + error.message);
    } finally {
      setIsSavingData(false);
    }
  };

  const filterOptions = activeExamMode === 'NEET' 
    ? ["All", "MBBS", "BDS", "B.Sc. Nursing", "AIIMS"] 
    : ["All", "B.Sc", "B.A", "B.Com", "BCA", "BBA", "B.Tech"];

  if (!authReady) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4 font-sans">
        <Loader2 className="animate-spin text-indigo-600" size={32} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4 font-sans">
        
        <SEO title="Admin Login | Edufills Secure Access" url="/admin-secret-panel" noindex={true} />
        
        <div className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-md animate-in zoom-in-95 duration-300">
          <div className="w-20 h-20 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <Lock size={40} />
          </div>
          <h2 className="text-3xl font-black text-center text-gray-900 mb-2">Restricted Area</h2>
          <p className="text-center text-gray-500 font-medium mb-6">
            Sign in with your Edufills Admin account or Admin API token to access the Control Room.
          </p>

          <div className="grid grid-cols-2 gap-2 bg-gray-100 p-1 rounded-2xl mb-5">
            <button
              type="button"
              onClick={() => { setAuthMode('firebase'); setLoginError(''); }}
              className={`py-2 rounded-xl text-xs font-black transition ${authMode === 'firebase' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500'}`}
            >
              Firebase Admin
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('token'); setLoginError(''); }}
              className={`py-2 rounded-xl text-xs font-black transition ${authMode === 'token' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500'}`}
            >
              Admin Token
            </button>
          </div>
          
          <form onSubmit={handleLogin} className="space-y-4">
            {authMode === 'firebase' ? (
              <>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-4 py-3 outline-none transition-colors font-semibold text-sm"
                  placeholder="Admin Email (e.g. admin@edufill.com)"
                  required
                />
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-4 py-3 outline-none transition-colors font-semibold text-sm"
                  placeholder="Password"
                  required
                />
              </>
            ) : (
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-4 py-3 outline-none transition-colors text-center font-bold tracking-wider text-sm"
                placeholder="Paste Admin API Token"
                required
              />
            )}
            {loginError && (
              <div className="bg-red-50 text-red-600 text-sm font-bold p-3 rounded-xl text-center flex items-center justify-center gap-2">
                <AlertCircle size={16}/> {loginError}
              </div>
            )}
            <button type="submit" disabled={loggingIn} className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-black py-4 rounded-xl shadow-lg transition-transform active:scale-95 text-base flex items-center justify-center gap-2">
              {loggingIn && <Loader2 size={18} className="animate-spin" />}
              {loggingIn ? 'Verifying...' : 'Unlock Control Room'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-10 font-sans relative">
      
      <SEO title="Edufills Admin Control Room" url="/admin-secret-panel" noindex={true} />

      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* HEADER */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div>
            <h1 className="text-3xl font-black text-gray-900 flex items-center gap-3">
              <Database className="text-blue-600" size={32} />
              Edufills Control Room
            </h1>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="bg-blue-50 text-blue-700 px-4 py-2 rounded-lg font-bold border border-blue-100">
              Results: {totalRecords} 
            </div>
            <button
              type="button"
              onClick={() => handleDownloadDatabasePdf('all')}
              disabled={isExportingPdf}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 shadow-md transition-all"
              title="Download entire MongoDB college database as a formatted PDF"
            >
              {isExportingPdf ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
              <span>{isExportingPdf ? 'Generating PDF...' : 'Download All Data PDF'}</span>
            </button>
            <button onClick={openAddModal} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 shadow-md transition-all">
              <Plus size={18} /> Add
            </button>
            <button onClick={handleLogout} className="bg-red-50 hover:bg-red-100 text-red-600 px-4 py-2 rounded-lg font-bold flex items-center gap-2 border border-red-200 transition-all">
              <LogOut size={18} /> Logout
            </button>
          </div>
        </div>

        {exportStatusMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl font-bold text-sm flex items-center gap-2">
            <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
            <span>{exportStatusMsg}</span>
          </div>
        )}

        {/* Workspace Switcher */}
        <div className="flex bg-white rounded-2xl shadow-sm border border-gray-200 p-1.5 gap-2">
          <button
            type="button"
            onClick={() => setAdminWorkspace('cutoffs_5yr')}
            className={`flex-1 py-3 px-4 rounded-xl font-black text-sm sm:text-base flex items-center justify-center gap-2 transition-all ${
              adminWorkspace === 'cutoffs_5yr'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <FileJson size={18} /> 5-Year Predictor Cutoffs (JSON &amp; Matrix)
          </button>
          <button
            type="button"
            onClick={() => setAdminWorkspace('legacy_pdf')}
            className={`flex-1 py-3 px-4 rounded-xl font-black text-sm sm:text-base flex items-center justify-center gap-2 transition-all ${
              adminWorkspace === 'legacy_pdf'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <FileText size={18} /> Legacy MCC PDF &amp; CSV Manager
          </button>
        </div>

        {adminWorkspace === 'cutoffs_5yr' ? (
          <CollegeCutoffsManager apiBaseUrl={API_BASE_URL} getAuthHeaders={getAuthHeaders} />
        ) : (
        <>
        {/* 🌟 EXAM MODE TABS */}
        <div className="flex bg-white rounded-2xl shadow-sm border p-2 mb-2">
            <button onClick={() => {setActiveExamMode('NEET'); setActiveFilter('All'); setFile(null); setUploadMessage('');}} className={`flex-1 py-3 font-black text-lg rounded-xl flex items-center justify-center gap-2 transition-all ${activeExamMode === 'NEET' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-100'}`}>
                <Activity size={20}/> NEET (Medical) Data
            </button>
            <button onClick={() => {setActiveExamMode('12th'); setActiveFilter('All'); setFile(null); setUploadMessage('');}} className={`flex-1 py-3 font-black text-lg rounded-xl flex items-center justify-center gap-2 transition-all ${activeExamMode === '12th' ? 'bg-purple-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-100'}`}>
                <GraduationCap size={20}/> 12th Board (UG) Data
            </button>
        </div>

        {/* FILTERS & BUTTONS PANEL */}
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 custom-scrollbar">
            <Filter size={18} className="text-gray-400 mr-2 shrink-0" />
            {filterOptions.map(filter => (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter)}
                className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                  activeFilter === filter ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleDownloadDatabasePdf('filtered')}
              disabled={isExportingPdf || totalRecords === 0}
              className="bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 font-bold px-4 py-2 rounded-xl transition-colors flex items-center gap-2 disabled:opacity-50"
              title="Download only currently filtered records as PDF"
            >
              <Download size={18} />
              <span className="hidden md:inline">Export Filtered PDF</span>
            </button>

            <button 
              onClick={handleCleanDuplicates} disabled={isDeletingBulk || scanningDuplicates}
              className="bg-purple-50 hover:bg-purple-600 text-purple-600 hover:text-white border border-purple-200 font-bold px-4 py-2 rounded-xl transition-colors flex items-center gap-2 disabled:opacity-60"
            >
              {scanningDuplicates ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
              <span className="hidden md:inline">{scanningDuplicates ? 'Scanning...' : 'Clean Duplicates'}</span>
            </button>

            {totalRecords > 0 && (
              <button 
                onClick={handleBulkDelete} disabled={isDeletingBulk}
                className="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 font-bold px-4 py-2 rounded-xl transition-colors flex items-center gap-2"
                title={`Delete all ${totalRecords} results currently shown in the table`}
              >
                {isDeletingBulk ? <Loader2 size={18} className="animate-spin" /> : <AlertTriangle size={18} />}
                <span>Delete All Listed ({totalRecords})</span>
              </button>
            )}
          </div>
        </div>

        {/* MAIN LAYOUT */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          
          {/* 🌟 DYNAMIC UPLOAD PANEL */}
          <div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-sm border h-fit">
            <h2 className="text-lg font-bold mb-1">{activeExamMode === 'NEET' ? 'Upload MCC / Cutoff PDF' : 'Upload CSV / Excel'}</h2>
            {activeExamMode === 'NEET' && (
              <p className="text-xs text-gray-500 font-medium mb-4 leading-relaxed">
                Supports MCC Allotment PDFs &amp; Cutoff tables (up to 50 MB). Auto-detects States, prevents duplicates, and asks before overwriting existing colleges.
              </p>
            )}
            
            {activeExamMode === '12th' && (
                <button onClick={downloadSampleCSV} className="w-full mb-4 bg-green-50 text-green-700 hover:bg-green-100 font-bold py-2 rounded-lg text-xs flex justify-center items-center gap-1 border border-green-200 transition-colors">
                    <Download size={14}/> Download Sample Format
                </button>
            )}

            <form onSubmit={activeExamMode === 'NEET' ? handleUpload : handleCSVUpload} className="space-y-4">
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:bg-gray-50 transition-colors relative">
                <input 
                    type="file" 
                    accept={activeExamMode === 'NEET' ? ".pdf" : ".csv"} 
                    onChange={(e) => setFile(e.target.files[0])} 
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                />
                <div className="flex flex-col items-center gap-2 text-gray-500">
                  <Upload size={32} className={file ? "text-green-500" : "text-gray-400"} />
                  <span className="font-medium text-sm break-all">{file ? file.name : (activeExamMode === 'NEET' ? "Drop MCC PDF here" : "Drop CSV file here")}</span>
                </div>
              </div>
              <button type="submit" disabled={!file || uploading} className={`w-full text-white font-bold py-3 rounded-xl flex justify-center items-center gap-2 disabled:bg-gray-400 ${activeExamMode === '12th' ? 'bg-purple-600 hover:bg-purple-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}>
                {uploading ? <Loader2 className="animate-spin" size={20}/> : (activeExamMode === '12th' ? <Database size={20}/> : <Upload size={20}/>)}
                {uploading ? (activeExamMode === 'NEET' ? 'Analyzing PDF...' : 'Processing...') : (activeExamMode === 'NEET' ? 'Scan & Upload PDF' : 'Upload Data')}
              </button>
            </form>
            
            {uploadMessage && (
              <div className={`mt-4 p-3 rounded-lg text-sm font-bold flex items-start gap-2 ${uploadMessage.includes('❌') ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>
                <AlertCircle size={16} className="shrink-0 mt-0.5" /> <p>{uploadMessage}</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-3 bg-white rounded-2xl shadow-sm border h-[650px] flex flex-col">
            <div className="p-4 border-b flex gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                  type="text" 
                  placeholder={`Search ${activeExamMode} college...`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border focus:border-blue-500 outline-none text-sm font-medium"
                />
              </div>
              <button onClick={() => { clearBackendCache(); fetchColleges(); }} className="p-2.5 border rounded-xl hover:bg-gray-50 transition-colors">
                <RefreshCw size={18} className={loadingData ? "animate-spin text-blue-500" : "text-gray-600"} />
              </button>
            </div>
            
            <div className="flex-1 overflow-auto p-0 custom-scrollbar">
              {loadingData ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 gap-3">
                  <Loader2 className="animate-spin text-blue-500" size={32} />
                  <p className="font-bold">Searching Database...</p>
                </div>
              ) : dataError ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 gap-3">
                  <AlertCircle className="text-red-500" size={36} />
                  <p className="font-black text-gray-900 text-sm max-w-md">{dataError}</p>
                  <button
                    type="button"
                    onClick={fetchColleges}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black"
                  >
                    Retry
                  </button>
                </div>
              ) : colleges.length === 0 ? (
                <div className="h-full flex items-center justify-center text-gray-400 font-bold">No data found for this search.</div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                    <tr>
                      <th className="py-3 px-4 text-xs font-black text-gray-500 uppercase">College</th>
                      <th className="py-3 px-2 text-xs font-black text-blue-600 text-center uppercase">Gen</th>
                      <th className="py-3 px-2 text-xs font-black text-green-600 text-center uppercase">OBC</th>
                      <th className="py-3 px-2 text-xs font-black text-purple-600 text-center uppercase">EWS</th>
                      <th className="py-3 px-2 text-xs font-black text-orange-600 text-center uppercase">SC</th>
                      <th className="py-3 px-2 text-xs font-black text-red-600 text-center uppercase">ST</th>
                      <th className="py-3 px-4 text-xs font-black text-gray-500 uppercase text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {colleges.map((col) => (
                      <tr key={col.id} className="hover:bg-blue-50/30 group transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-bold text-gray-800 text-sm">{col.name}</p>
                          <p className="text-[11px] text-gray-500 font-medium">{col.course} • {col.state} {col.district ? `(${col.district})` : ''}</p>
                        </td>
                        <td className="py-3 px-2 text-center font-bold text-sm text-gray-700">{col.cutoffs?.General || '-'}{activeExamMode==='12th'&&col.cutoffs?.General?'%':''}</td>
                        <td className="py-3 px-2 text-center font-bold text-sm text-gray-700">{col.cutoffs?.OBC || '-'}{activeExamMode==='12th'&&col.cutoffs?.OBC?'%':''}</td>
                        <td className="py-3 px-2 text-center font-bold text-sm text-gray-700">{col.cutoffs?.EWS || '-'}{activeExamMode==='12th'&&col.cutoffs?.EWS?'%':''}</td>
                        <td className="py-3 px-2 text-center font-bold text-sm text-gray-700">{col.cutoffs?.SC || '-'}{activeExamMode==='12th'&&col.cutoffs?.SC?'%':''}</td>
                        <td className="py-3 px-2 text-center font-bold text-sm text-gray-700">{col.cutoffs?.ST || '-'}{activeExamMode==='12th'&&col.cutoffs?.ST?'%':''}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button onClick={() => openEditModal(col)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg mr-1 transition-colors" title="Edit College">
                            <Edit size={18} />
                          </button>
                          <button onClick={() => handleDelete(col.id, col.name)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete College">
                            <Trash2 size={18} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {/* ========================================== */}
      {/* 🌟 ADD / EDIT MODAL FOR BOTH EXAMS */}
      {/* ========================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className={`p-5 text-white flex justify-between items-center ${formData.exam === '12th' ? 'bg-purple-600' : 'bg-indigo-600'}`}>
              <h3 className="font-black text-xl flex items-center gap-2">
                {isEditing ? <Edit size={20}/> : <Plus size={20}/>} 
                {isEditing ? 'Edit Data' : 'Add New Data'} ({formData.exam})
              </h3>
              <button onClick={() => !isSavingData && setIsModalOpen(false)} disabled={isSavingData} className="hover:bg-white/20 p-1.5 rounded-lg transition-colors disabled:opacity-50">
                <X size={20} />
              </button>
            </div>
            
            {/* 🚀 FIXED: Loading Overlay inside Modal during Save */}
            {isSavingData ? (
               <div className="p-16 flex flex-col items-center justify-center text-center">
                 <Loader2 size={48} className={`animate-spin mb-4 ${formData.exam === '12th' ? 'text-purple-600' : 'text-indigo-600'}`} />
                 <h3 className="text-xl font-black text-gray-800 mb-2">Saving Data...</h3>
                 <p className="text-sm font-bold text-gray-500 uppercase tracking-widest">Please do not close this window</p>
               </div>
            ) : (
            <form onSubmit={handleModalSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1">College Name *</label>
                <input required type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-3 py-2 outline-none font-medium text-sm text-gray-800" placeholder="e.g. AIIMS Delhi" />
              </div>

              <div className="flex gap-4">
                <div className="flex-1 min-w-[120px]">
                  <SearchableDropdown 
                    label="State *" 
                    value={formData.state} 
                    onChange={(val) => setFormData({...formData, state: val, district: ''})} 
                    options={Object.keys(stateDistricts)} 
                    placeholder="Search State" 
                    required={true} 
                  />
                </div>
                <div className="flex-1 min-w-[120px]">
                  <SearchableDropdown 
                    label="District" 
                    value={formData.district} 
                    onChange={(val) => setFormData({...formData, district: val})} 
                    options={stateDistricts[formData.state] || []} 
                    placeholder="Search District" 
                    disabled={!formData.state}
                  />
                </div>
                <div className="flex-[1.5] min-w-[150px]">
                  <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1">Course</label>
                  <select value={formData.course} onChange={e => setFormData({...formData, course: e.target.value})} className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-3 py-2.5 outline-none font-medium text-sm text-gray-800 bg-white">
                    {formData.exam === '12th' ? (
                        <> <option>B.Sc</option><option>B.A</option><option>B.Com</option><option>BCA</option><option>BBA</option><option>B.Tech</option> </>
                    ) : (
                        <> <option>MBBS</option><option>BDS</option><option>B.Sc. Nursing</option> </>
                    )}
                  </select>
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                 <p className="text-xs font-bold text-gray-500 mb-3 text-center uppercase tracking-wider">CUTOFF ({formData.exam === '12th' ? 'PERCENTAGE %' : 'AIR RANK'})</p>
                 <div className="grid grid-cols-3 gap-3">
                    {['General', 'OBC', 'EWS', 'SC', 'ST'].map(cat => (
                      <div key={cat}>
                        <label className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">{cat}</label>
                        <input type="number" step={formData.exam === '12th' ? "0.01" : "1"} value={formData.cutoffs[cat]} onChange={e => setFormData({...formData, cutoffs: {...formData.cutoffs, [cat]: e.target.value}})} className="w-full border border-gray-300 focus:border-indigo-600 rounded-lg p-2 text-sm font-bold mt-1 outline-none" placeholder={formData.exam === '12th' ? "e.g. 85.5" : "e.g. 1500"} />
                      </div>
                    ))}
                 </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 rounded-xl transition-colors">Cancel</button>
                <button type="submit" className={`flex-[2] text-white font-bold py-3 rounded-xl transition-colors flex justify-center items-center gap-2 shadow-md ${formData.exam === '12th' ? 'bg-purple-600 hover:bg-purple-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}>
                  <Save size={18} /> Save {formData.exam} Data
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 🌟 PDF CONFLICT DETECTION & IMPORT DECISION MODAL */}
      {/* ========================================== */}
      {pdfPreviewData && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-slate-900 text-white px-6 py-5 flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider mb-2">
                  <FileText size={13} /> {pdfPreviewData.detectedFormat || 'MCC PDF'}
                </div>
                <h3 className="text-xl font-black">PDF Extraction Review &amp; Conflict Check</h3>
                <p className="text-xs text-slate-300 font-medium mt-1">
                  File: {pdfPreviewData.fileName} • {pdfPreviewData.stats?.totalPages || 0} pages • {pdfPreviewData.stats?.matchedRows || 0} raw rows parsed
                </p>
              </div>
              <button
                type="button"
                disabled={committingPdf}
                onClick={handleDiscardPdfUpload}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar">
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-center">
                  <p className="text-[11px] font-black uppercase text-slate-500">Unique Extracted</p>
                  <p className="text-2xl font-black text-slate-900 mt-1">{pdfPreviewData.stats?.uniqueExtracted || 0}</p>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center">
                  <p className="text-[11px] font-black uppercase text-emerald-700">Brand New Colleges</p>
                  <p className="text-2xl font-black text-emerald-700 mt-1">{pdfPreviewData.stats?.newCount || 0}</p>
                </div>
                <div className={`border rounded-2xl p-4 text-center ${pdfPreviewData.hasConflicts ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'}`}>
                  <p className={`text-[11px] font-black uppercase ${pdfPreviewData.hasConflicts ? 'text-amber-700' : 'text-slate-500'}`}>Already in Database</p>
                  <p className={`text-2xl font-black mt-1 ${pdfPreviewData.hasConflicts ? 'text-amber-700' : 'text-slate-700'}`}>{pdfPreviewData.stats?.conflictCount || 0}</p>
                </div>
                <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 text-center">
                  <p className="text-[11px] font-black uppercase text-indigo-700">Cutoffs Changed</p>
                  <p className="text-2xl font-black text-indigo-700 mt-1">{pdfPreviewData.stats?.valueChangedCount || 0}</p>
                </div>
              </div>

              {/* Conflict Strategy Picker */}
              {pdfPreviewData.hasConflicts ? (
                <div className="bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="text-amber-600 shrink-0 mt-0.5" size={22} />
                    <div>
                      <h4 className="font-black text-gray-900 text-base">
                        {pdfPreviewData.stats.conflictCount} colleges already MongoDB me maujood hain — Aap kya karna chahte hain?
                      </h4>
                      <p className="text-xs font-medium text-gray-600 mt-1">
                        Aapke priceless database ko protect karne ke liye neeche se ek option select karein:
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        id: 'merge_higher',
                        title: 'Smart Merge (Recommended)',
                        desc: 'Purana & Naya data safely merge karega — no duplicates, sirf higher/missing cutoffs & state update honge.',
                        icon: GitMerge,
                        badge: 'No Duplicate',
                      },
                      {
                        id: 'replace',
                        title: 'Replace Existing Data',
                        desc: 'Jo colleges already database me hain unka data naye PDF ke data se REPLACE / overwrite kar dega.',
                        icon: Replace,
                        badge: 'Overwrite Matched',
                      },
                      {
                        id: 'keep_existing',
                        title: 'Keep Old Data Only',
                        desc: 'Purana data 100% safe rakhega — jo already present hai use skip karke sirf brand-new colleges add honge.',
                        icon: ShieldCheck,
                        badge: 'Skip Existing',
                      },
                      {
                        id: 'allow_duplicates',
                        title: 'Allow Duplicates (Chalega)',
                        desc: 'Saare extracted records ko alag entries ki tarah insert kar dega, bhale hi duplicate ban jaye.',
                        icon: Copy,
                        badge: 'Keep Both',
                      },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const selected = resolutionMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setResolutionMode(opt.id)}
                          className={`text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3 ${
                            selected
                              ? 'border-indigo-600 bg-white shadow-md ring-2 ring-indigo-500/20'
                              : 'border-gray-200 bg-white/80 hover:border-indigo-300'
                          }`}
                        >
                          <div className={`p-2 rounded-xl shrink-0 ${selected ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
                            <Icon size={18} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-black text-sm text-gray-900">{opt.title}</span>
                              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${selected ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-600'}`}>
                                {opt.badge}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600 font-medium mt-1 leading-relaxed">{opt.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
                  <CheckCircle2 className="text-emerald-600 shrink-0" size={22} />
                  <div>
                    <h4 className="font-black text-emerald-900 text-sm">Zero Duplicates Detected!</h4>
                    <p className="text-xs text-emerald-700 font-medium">
                      All {pdfPreviewData.stats?.newCount || 0} extracted colleges are brand new to your database. Ready for clean import.
                    </p>
                  </div>
                </div>
              )}

              {/* Conflicting Records Preview Table */}
              {pdfPreviewData.conflicts?.length > 0 && (
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 mb-2">
                    Existing vs New PDF Comparison (Showing first {Math.min(25, pdfPreviewData.conflicts.length)} of {pdfPreviewData.stats?.conflictCount})
                  </h4>
                  <div className="border border-gray-200 rounded-2xl overflow-hidden max-h-60 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-100 sticky top-0 text-gray-600 uppercase font-black">
                        <tr>
                          <th className="py-2.5 px-3">College &amp; Course</th>
                          <th className="py-2.5 px-3">Existing DB (Gen / OBC / EWS / SC / ST)</th>
                          <th className="py-2.5 px-3">New PDF (Gen / OBC / EWS / SC / ST)</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {pdfPreviewData.conflicts.slice(0, 25).map((pair, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-gray-900">{pair.incoming.name}</div>
                              <div className="text-[11px] text-gray-500">{pair.incoming.course} • {pair.incoming.state}</div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-gray-700">
                              {['General', 'OBC', 'EWS', 'SC', 'ST'].map((k) => pair.existing.cutoffs?.[k] || '-').join(' / ')}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">
                              {['General', 'OBC', 'EWS', 'SC', 'ST'].map((k) => pair.incoming.cutoffs?.[k] || '-').join(' / ')}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${pair.hasDiff ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>
                                {pair.hasDiff ? 'Changed' : 'Identical'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="p-5 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row justify-end gap-3">
              <button
                type="button"
                disabled={committingPdf}
                onClick={handleDiscardPdfUpload}
                className="px-6 py-3 rounded-xl border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-bold text-sm"
              >
                Cancel / Discard
              </button>
              <button
                type="button"
                disabled={committingPdf}
                onClick={handleCommitPdfUpload}
                className="px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg"
              >
                {committingPdf ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                {committingPdf ? 'Saving to MongoDB...' : 'Confirm & Apply to Database'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 🌟 SMART DUPLICATE CLEANUP PREVIEW MODAL */}
      {/* ========================================== */}
      {dupScanReport && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-purple-700 text-white px-6 py-5 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-black flex items-center gap-2">
                  <Sparkles size={20} /> Smart Duplicate Merger Preview
                </h3>
                <p className="text-xs text-purple-100 mt-1">
                  Scanned {dupScanReport.totalScanned} MongoDB records safely without deleting anything yet.
                </p>
              </div>
              <button
                type="button"
                disabled={cleaningDuplicatesNow}
                onClick={() => setDupScanReport(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 custom-scrollbar">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-50 border rounded-2xl p-4 text-center">
                  <p className="text-[11px] font-black uppercase text-slate-500">Total Scanned</p>
                  <p className="text-2xl font-black text-slate-900 mt-1">{dupScanReport.totalScanned}</p>
                </div>
                <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 text-center">
                  <p className="text-[11px] font-black uppercase text-purple-700">Duplicate Groups</p>
                  <p className="text-2xl font-black text-purple-700 mt-1">{dupScanReport.duplicateGroupsCount}</p>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center">
                  <p className="text-[11px] font-black uppercase text-amber-800">Extra Rows To Clean</p>
                  <p className="text-2xl font-black text-amber-800 mt-1">{dupScanReport.redundantCount}</p>
                </div>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs font-bold text-emerald-900">
                Safety Guarantee: Cleaning duplicates will MERGE all best category cutoffs (Gen, OBC, EWS, SC, ST) and States into one clean record per college before removing redundant copies. Zero cutoff loss.
              </div>

              {dupScanReport.sampleGroups?.length > 0 && (
                <div className="border border-gray-200 rounded-2xl overflow-hidden max-h-60 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-gray-100 sticky top-0 font-black uppercase text-gray-600">
                      <tr>
                        <th className="py-2.5 px-3">Surviving College</th>
                        <th className="py-2.5 px-3 text-center">Copies</th>
                        <th className="py-2.5 px-3">Merged Cutoffs (Gen/OBC/EWS/SC/ST)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {dupScanReport.sampleGroups.map((g, i) => (
                        <tr key={i}>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-gray-900">{g.keptName}</div>
                            <div className="text-[11px] text-gray-500">{g.exam} • {g.course} • {g.state}</div>
                          </td>
                          <td className="py-2.5 px-3 text-center font-black text-purple-700">{g.duplicateCount}x</td>
                          <td className="py-2.5 px-3 font-mono text-gray-700">
                            {['General', 'OBC', 'EWS', 'SC', 'ST'].map((k) => g.mergedCutoffs?.[k] || '-').join(' / ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="p-5 bg-gray-50 border-t flex justify-end gap-3">
              <button
                type="button"
                disabled={cleaningDuplicatesNow}
                onClick={() => setDupScanReport(null)}
                className="px-6 py-3 rounded-xl border bg-white hover:bg-gray-100 font-bold text-sm text-gray-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={cleaningDuplicatesNow}
                onClick={handleConfirmCleanDuplicates}
                className="px-7 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white font-black text-sm flex items-center gap-2 shadow-lg"
              >
                {cleaningDuplicatesNow ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                {cleaningDuplicatesNow ? 'Merging & Cleaning...' : `Merge & Clean ${dupScanReport.redundantCount} Duplicates`}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}