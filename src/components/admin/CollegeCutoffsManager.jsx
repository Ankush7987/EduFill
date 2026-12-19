import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit,
  ExternalLink,
  FileJson,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';

const YEARS = [2026, 2025, 2024, 2023, 2022];
const CATEGORIES = ['General', 'OBC', 'EWS', 'SC', 'ST'];
const QUOTAS = ['Home State', 'All India', 'Deemed / Paid', 'NRI', 'Management'];

export const SAMPLE_COLLEGE_CUTOFF_JSON = [
  {
    collegeName: 'Mahatma Gandhi Memorial Medical College (MGM)',
    state: 'Madhya Pradesh',
    district: 'Indore',
    city: 'Indore',
    examName: 'NEET',
    officialWebsiteUrl: 'https://www.mgmmcindore.in',
    yearlyCutoffs: [
      {
        year: 2026,
        categoryCutoffs: [
          { category: 'General', quota: 'Home State', openingRank: 1800, closingRank: 6500, closingMarks: 642 },
        ],
      },
      {
        year: 2025,
        categoryCutoffs: [
          { category: 'General', quota: 'Home State', openingRank: 1950, closingRank: 6800, closingMarks: 638 },
        ],
      },
      {
        year: 2024,
        categoryCutoffs: [
          { category: 'General', quota: 'Home State', openingRank: 2100, closingRank: 7100, closingMarks: 632 },
        ],
      },
      {
        year: 2023,
        categoryCutoffs: [
          { category: 'General', quota: 'Home State', openingRank: 2200, closingRank: 7400, closingMarks: 626 },
        ],
      },
      {
        year: 2022,
        categoryCutoffs: [
          { category: 'General', quota: 'Home State', openingRank: 2400, closingRank: 7800, closingMarks: 618 },
        ],
      },
    ],
  },
];

function isValidHttpUrl(url) {
  const s = String(url || '').trim();
  if (!/^https?:\/\/.+/i.test(s)) return false;
  try {
    const parsed = new URL(s);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function computeClientPreviewMetrics(yearlyCutoffs = []) {
  const rows = [];
  for (const yrObj of yearlyCutoffs) {
    const entries = Array.isArray(yrObj?.categoryCutoffs) ? yrObj.categoryCutoffs : [];
    const chosen =
      entries.find(
        (e) =>
          String(e.category || '').toLowerCase() === 'general' &&
          /home\s*state/i.test(String(e.quota || ''))
      ) ||
      entries.find((e) => String(e.category || '').toLowerCase() === 'general') ||
      entries[0];
    if (chosen && (Number(chosen.closingRank) > 0 || Number(chosen.closingMarks) > 0)) {
      rows.push({
        year: Number(yrObj.year),
        closingRank: Number(chosen.closingRank) || 0,
        closingMarks: Number(chosen.closingMarks) || 0,
      });
    }
  }
  const ranks = rows.map((r) => r.closingRank).filter((v) => v > 0);
  const marks = rows.map((r) => r.closingMarks).filter((v) => v > 0);
  const avgRank = ranks.length ? Math.round(ranks.reduce((a, b) => a + b, 0) / ranks.length) : 0;
  const avgMarks = marks.length
    ? Number((marks.reduce((a, b) => a + b, 0) / marks.length).toFixed(1))
    : 0;

  let trend = 'STABLE';
  if (rows.length >= 2) {
    const desc = [...rows].sort((a, b) => b.year - a.year);
    const split = Math.max(1, Math.floor(desc.length / 2));
    const recentRanks = desc.slice(0, split).map((r) => r.closingRank).filter((v) => v > 0);
    const olderRanks = desc.slice(split).map((r) => r.closingRank).filter((v) => v > 0);
    if (recentRanks.length && olderRanks.length) {
      const rAvg = recentRanks.reduce((a, b) => a + b, 0) / recentRanks.length;
      const oAvg = olderRanks.reduce((a, b) => a + b, 0) / olderRanks.length;
      const delta = (rAvg - oAvg) / Math.max(1, oAvg);
      if (delta <= -0.04) trend = 'TOUGHER';
      else if (delta >= 0.04) trend = 'EASIER';
    }
  }
  return { avgRank, avgMarks, trend };
}

function TrendBadge({ trend }) {
  if (trend === 'TOUGHER') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-50 text-rose-700 border border-rose-200">
        <TrendingUp size={12} /> TOUGHER
      </span>
    );
  }
  if (trend === 'EASIER') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
        <TrendingDown size={12} /> EASIER
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-100 text-slate-700 border border-slate-200">
      <Minus size={12} /> STABLE
    </span>
  );
}

function buildEmptyYearMatrix(existingYearly = []) {
  const map = new Map();
  for (const yrObj of existingYearly) {
    if (yrObj?.year) {
      map.set(Number(yrObj.year), Array.isArray(yrObj.categoryCutoffs) ? yrObj.categoryCutoffs : []);
    }
  }
  return YEARS.map((yr) => ({
    year: yr,
    categoryCutoffs:
      map.get(yr)?.length > 0
        ? map.get(yr).map((c) => ({
            category: c.category || 'General',
            quota: c.quota || 'Home State',
            openingRank: String(c.openingRank || ''),
            closingRank: String(c.closingRank || ''),
            closingMarks: String(c.closingMarks || ''),
          }))
        : [],
  }));
}

export default function CollegeCutoffsManager({ apiBaseUrl, getAuthHeaders }) {
  const [colleges, setColleges] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [examFilter, setExamFilter] = useState('All');
  const [stateFilter, setStateFilter] = useState('All');
  const [trendFilter, setTrendFilter] = useState('ALL');

  // JSON upload states
  const [jsonFile, setJsonFile] = useState(null);
  const [uploadingJson, setUploadingJson] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState(null); // { type: 'ok' | 'err', text: '', details?: [] }

  // Edit/Add Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [savingModal, setSavingModal] = useState(false);
  const [activeYearTab, setActiveYearTab] = useState(2026);
  const [formState, setFormState] = useState({
    collegeName: '',
    state: '',
    district: '',
    city: '',
    examName: 'NEET',
    officialWebsiteUrl: '',
    yearlyCutoffs: buildEmptyYearMatrix(),
  });

  const fetchCutoffs = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const url = new URL(`${apiBaseUrl}/api/colleges/cutoffs`);
      if (searchTerm.trim()) url.searchParams.append('search', searchTerm.trim());
      if (examFilter !== 'All') url.searchParams.append('examName', examFilter);
      if (stateFilter !== 'All') url.searchParams.append('state', stateFilter);
      if (trendFilter !== 'ALL') url.searchParams.append('trend', trendFilter);
      url.searchParams.append('limit', '800');

      const headers = await getAuthHeaders();
      const res = await fetch(url, { headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || `Failed (${res.status})`);
      }
      setColleges(data.colleges || []);
      setTotalRecords(data.totalFound || 0);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to load 5-year college cutoffs.');
      setColleges([]);
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, getAuthHeaders, searchTerm, examFilter, stateFilter, trendFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCutoffs();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchCutoffs]);

  const handleDownloadSampleJson = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_COLLEGE_CUTOFF_JSON, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'Edufills_CollegeCutoffs_Sample_2022_2026.json';
    link.click();
  };

  const handleBulkJsonSubmit = async (e) => {
    e.preventDefault();
    if (!jsonFile) {
      setUploadFeedback({ type: 'err', text: 'Please select a .json file first.' });
      return;
    }

    setUploadingJson(true);
    setUploadFeedback(null);

    try {
      const text = await jsonFile.text();
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('Invalid JSON syntax. Please check commas, quotes, or brackets.');
      }

      const list = Array.isArray(parsed) ? parsed : parsed?.colleges;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error('JSON file must contain a non-empty array of college objects.');
      }

      // Chunk in batches of 350 so huge files never exceed backend 2mb body cap
      const CHUNK_SIZE = 350;
      let totalInserted = 0;
      let totalUpdated = 0;
      let totalProcessed = 0;

      for (let i = 0; i < list.length; i += CHUNK_SIZE) {
        const chunk = list.slice(i, i + CHUNK_SIZE);
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const res = await fetch(`${apiBaseUrl}/api/colleges/bulk-json`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ colleges: chunk }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          setUploadFeedback({
            type: 'err',
            text: data.error || data.message || `Upload failed at batch ${Math.floor(i / CHUNK_SIZE) + 1}`,
            details: Array.isArray(data.errors) ? data.errors : [],
          });
          return;
        }
        totalInserted += Number(data.insertedCount || 0);
        totalUpdated += Number(data.updatedCount || 0);
        totalProcessed += Number(data.totalProcessed || 0);
      }

      setUploadFeedback({
        type: 'ok',
        text: `Processed ${totalProcessed} colleges cleanly — Added: ${totalInserted}, Updated Existing: ${totalUpdated}.`,
      });
      setJsonFile(null);
      await fetchCutoffs();
    } catch (err) {
      setUploadFeedback({ type: 'err', text: err?.message || 'JSON upload failed.' });
    } finally {
      setUploadingJson(false);
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setActiveYearTab(2026);
    setFormState({
      collegeName: '',
      state: '',
      district: '',
      city: '',
      examName: 'NEET',
      officialWebsiteUrl: 'https://',
      yearlyCutoffs: YEARS.map((yr) => ({
        year: yr,
        categoryCutoffs: [
          { category: 'General', quota: 'Home State', openingRank: '', closingRank: '', closingMarks: '' },
        ],
      })),
    });
    setModalOpen(true);
  };

  const openEditModal = (col) => {
    setEditingId(col.id);
    setActiveYearTab(2026);
    setFormState({
      collegeName: col.collegeName || '',
      state: col.state || '',
      district: col.district || '',
      city: col.city || '',
      examName: col.examName || 'NEET',
      officialWebsiteUrl: col.officialWebsiteUrl || '',
      yearlyCutoffs: buildEmptyYearMatrix(col.yearlyCutoffs || []),
    });
    setModalOpen(true);
  };

  const updateYearCategoryRow = (year, rowIdx, field, val) => {
    setFormState((prev) => ({
      ...prev,
      yearlyCutoffs: prev.yearlyCutoffs.map((yrObj) => {
        if (yrObj.year !== year) return yrObj;
        const nextRows = yrObj.categoryCutoffs.map((row, idx) =>
          idx === rowIdx ? { ...row, [field]: val } : row
        );
        return { ...yrObj, categoryCutoffs: nextRows };
      }),
    }));
  };

  const addYearCategoryRow = (year) => {
    setFormState((prev) => ({
      ...prev,
      yearlyCutoffs: prev.yearlyCutoffs.map((yrObj) =>
        yrObj.year === year
          ? {
              ...yrObj,
              categoryCutoffs: [
                ...yrObj.categoryCutoffs,
                { category: 'General', quota: 'Home State', openingRank: '', closingRank: '', closingMarks: '' },
              ],
            }
          : yrObj
      ),
    }));
  };

  const removeYearCategoryRow = (year, rowIdx) => {
    setFormState((prev) => ({
      ...prev,
      yearlyCutoffs: prev.yearlyCutoffs.map((yrObj) =>
        yrObj.year === year
          ? {
              ...yrObj,
              categoryCutoffs: yrObj.categoryCutoffs.filter((_, idx) => idx !== rowIdx),
            }
          : yrObj
      ),
    }));
  };

  const modalPreview = useMemo(() => {
    const normalized = formState.yearlyCutoffs
      .map((yrObj) => ({
        year: yrObj.year,
        categoryCutoffs: yrObj.categoryCutoffs
          .map((c) => ({
            category: c.category,
            quota: c.quota,
            openingRank: Number(c.openingRank) || 0,
            closingRank: Number(c.closingRank) || 0,
            closingMarks: Number(c.closingMarks) || 0,
          }))
          .filter((c) => c.closingRank > 0 || c.closingMarks > 0),
      }))
      .filter((y) => y.categoryCutoffs.length > 0);
    return computeClientPreviewMetrics(normalized);
  }, [formState.yearlyCutoffs]);

  const handleSaveModal = async (e) => {
    e.preventDefault();
    if (!isValidHttpUrl(formState.officialWebsiteUrl)) {
      alert('Official Website URL must start with http:// or https://');
      return;
    }

    const cleanedYearly = formState.yearlyCutoffs
      .map((yrObj) => ({
        year: yrObj.year,
        categoryCutoffs: yrObj.categoryCutoffs
          .map((c) => ({
            category: c.category,
            quota: c.quota,
            openingRank: Math.max(0, Number(c.openingRank) || 0),
            closingRank: Math.max(0, Number(c.closingRank) || 0),
            closingMarks: Math.max(0, Number(c.closingMarks) || 0),
          }))
          .filter((c) => c.closingRank > 0 || c.closingMarks > 0),
      }))
      .filter((y) => y.categoryCutoffs.length > 0);

    if (cleanedYearly.length === 0) {
      alert('Please enter closing rank or closing marks for at least one year (2022–2026).');
      return;
    }

    setSavingModal(true);
    try {
      const payload = {
        collegeName: formState.collegeName.trim(),
        state: formState.state.trim(),
        district: formState.district.trim(),
        city: formState.city.trim(),
        examName: formState.examName.trim() || 'NEET',
        officialWebsiteUrl: formState.officialWebsiteUrl.trim(),
        yearlyCutoffs: cleanedYearly,
      };

      const url = editingId
        ? `${apiBaseUrl}/api/colleges/cutoffs/${editingId}`
        : `${apiBaseUrl}/api/colleges/cutoffs`;
      const method = editingId ? 'PUT' : 'POST';

      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || `Save failed (${res.status})`);
      }

      setModalOpen(false);
      await fetchCutoffs();
    } catch (err) {
      alert('Save Error: ' + (err?.message || 'Unable to save college cutoff'));
    } finally {
      setSavingModal(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}" and all its 2022–2026 cutoff records permanently?`)) {
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${apiBaseUrl}/api/colleges/cutoffs/${id}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || `Delete failed (${res.status})`);
      }
      await fetchCutoffs();
    } catch (err) {
      alert('Delete failed: ' + (err?.message || 'Unknown error'));
    }
  };

  const activeYearObj = formState.yearlyCutoffs.find((y) => y.year === activeYearTab) || {
    year: activeYearTab,
    categoryCutoffs: [],
  };

  const availableStates = useMemo(() => {
    const s = new Set(colleges.map((c) => c.state).filter(Boolean));
    return ['All', ...Array.from(s).sort()];
  }, [colleges]);

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {['All', 'NEET', '12th Board Marks', 'JEE Main'].map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setExamFilter(ex)}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                examFilter === ex
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {ex}
            </button>
          ))}
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="bg-gray-100 border border-gray-200 rounded-xl px-3 py-2 text-xs font-black text-gray-700 outline-none max-w-[180px]"
          >
            {availableStates.map((st) => (
              <option key={st} value={st}>
                {st === 'All' ? 'All States' : st}
              </option>
            ))}
          </select>
          <select
            value={trendFilter}
            onChange={(e) => setTrendFilter(e.target.value)}
            className="bg-gray-100 border border-gray-200 rounded-xl px-3 py-2 text-xs font-black text-gray-700 outline-none"
          >
            <option value="ALL">All Trends</option>
            <option value="TOUGHER">Trend: TOUGHER</option>
            <option value="EASIER">Trend: EASIER</option>
            <option value="STABLE">Trend: STABLE</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 px-3.5 py-2 rounded-xl text-xs font-black">
            {totalRecords} Colleges in 5-Yr DB
          </span>
          <button
            type="button"
            onClick={openAddModal}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm"
          >
            <Plus size={16} /> Add 5-Yr College
          </button>
        </div>
      </div>

      {/* Main Grid: JSON Bulk Upload Panel + Clean Table */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* JSON Upload Column */}
        <div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-fit space-y-4">
          <div>
            <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
              <FileJson size={19} className="text-indigo-600" />
              JSON Bulk Upload (2022–2026)
            </h2>
            <p className="text-xs text-gray-500 font-medium mt-1 leading-relaxed">
              Re-uploading updates existing colleges automatically via upsert without duplicates. Auto-computes 5-Year Avg &amp; Trend.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadSampleJson}
            className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-black py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download size={15} /> Download Sample JSON
          </button>

          <form onSubmit={handleBulkJsonSubmit} className="space-y-3">
            <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:bg-gray-50 transition-colors relative">
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => setJsonFile(e.target.files?.[0] || null)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <div className="flex flex-col items-center gap-2 text-gray-500">
                <Upload size={28} className={jsonFile ? 'text-emerald-600' : 'text-gray-400'} />
                <span className="font-bold text-xs break-all">
                  {jsonFile ? jsonFile.name : 'Drop .json file here or click'}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={!jsonFile || uploadingJson}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 text-white font-black py-3 rounded-xl text-sm flex items-center justify-center gap-2 shadow-sm"
            >
              {uploadingJson ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
              {uploadingJson ? 'Validating & Upserting...' : 'Upload & Upsert JSON'}
            </button>
          </form>

          {uploadFeedback && (
            <div
              className={`p-3.5 rounded-xl text-xs font-bold border space-y-1.5 ${
                uploadFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <div className="flex items-start gap-2">
                {uploadFeedback.type === 'ok' ? (
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                )}
                <span>{uploadFeedback.text}</span>
              </div>
              {uploadFeedback.details?.length > 0 && (
                <ul className="list-disc pl-5 text-[11px] space-y-0.5 font-semibold">
                  {uploadFeedback.details.slice(0, 5).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Clean Structured Table */}
        <div className="lg:col-span-3 bg-white rounded-2xl shadow-sm border border-gray-100 h-[650px] flex flex-col">
          <div className="p-4 border-b border-gray-100 flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={17} />
              <input
                type="text"
                placeholder="Search college name, district, city, exam..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 focus:border-indigo-500 outline-none text-sm font-semibold"
              />
            </div>
            <button
              type="button"
              onClick={fetchCutoffs}
              className="p-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
              title="Refresh"
            >
              <RefreshCw size={18} className={loading ? 'animate-spin text-indigo-600' : 'text-gray-600'} />
            </button>
          </div>

          <div className="flex-1 overflow-auto custom-scrollbar">
            {loading ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 gap-3">
                <Loader2 size={32} className="animate-spin text-indigo-600" />
                <p className="text-sm font-bold">Loading 5-Year Cutoff Records...</p>
              </div>
            ) : errorMsg ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-3">
                <AlertCircle size={36} className="text-rose-500" />
                <p className="text-sm font-bold text-gray-900">{errorMsg}</p>
                <button
                  type="button"
                  onClick={fetchCutoffs}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black"
                >
                  Retry
                </button>
              </div>
            ) : colleges.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center text-gray-500">
                <FileJson size={40} className="text-gray-300 mb-3" />
                <p className="font-black text-gray-800 text-base">No 5-Year Cutoff Records Yet</p>
                <p className="text-xs mt-1 max-w-md">
                  Download the Sample JSON or upload your `.json` file on the left to populate 2022–2026 cutoffs.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                  <tr>
                    <th className="py-3 px-4 text-[11px] font-black uppercase text-gray-500">College Name</th>
                    <th className="py-3 px-3 text-[11px] font-black uppercase text-gray-500">State / City</th>
                    <th className="py-3 px-3 text-[11px] font-black uppercase text-gray-500">Exam</th>
                    <th className="py-3 px-3 text-[11px] font-black uppercase text-gray-500">5-Yr Avg Cutoff</th>
                    <th className="py-3 px-3 text-[11px] font-black uppercase text-gray-500">Trend</th>
                    <th className="py-3 px-3 text-[11px] font-black uppercase text-gray-500">Official URL</th>
                    <th className="py-3 px-4 text-[11px] font-black uppercase text-gray-500 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {colleges.map((col) => (
                    <tr key={col.id} className="hover:bg-indigo-50/30 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-gray-900 leading-snug">{col.collegeName}</p>
                        <p className="text-[11px] text-gray-500 font-semibold mt-0.5">
                          {(col.yearlyCutoffs || []).length} Years Loaded
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-xs font-semibold text-gray-700">
                        <div className="text-indigo-700 font-black">{col.state || '—'}</div>
                        <div>{col.city || col.district || '—'}</div>
                        {col.district && col.city && col.district !== col.city && (
                          <div className="text-gray-400">{col.district} Dist.</div>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-black">
                          {col.examName}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-bold text-xs text-gray-900">
                        <div>Rank: {col.averageCutoff?.rank > 0 ? col.averageCutoff.rank.toLocaleString('en-IN') : '—'}</div>
                        <div className="text-emerald-700">
                          Marks: {col.averageCutoff?.marks > 0 ? col.averageCutoff.marks : '—'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <TrendBadge trend={col.trend} />
                      </td>
                      <td className="py-3.5 px-3">
                        {isValidHttpUrl(col.officialWebsiteUrl) ? (
                          <a
                            href={col.officialWebsiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline max-w-[150px] truncate"
                            title={col.officialWebsiteUrl}
                          >
                            Visit <ExternalLink size={12} />
                          </a>
                        ) : (
                          <span className="text-xs text-gray-400">Invalid URL</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(col)}
                          className="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg mr-1 transition-colors"
                          title="Edit 5-Year Cutoffs"
                        >
                          <Edit size={17} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(col.id, col.collegeName)}
                          className="p-2 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete College"
                        >
                          <Trash2 size={17} />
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

      {/* Add / Edit 5-Year CollegeCutoff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black flex items-center gap-2">
                  {editingId ? <Edit size={18} /> : <Plus size={18} />}
                  {editingId ? 'Edit College & 5-Year Cutoffs' : 'Add College (2022–2026 Cutoffs)'}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Saving automatically recalculates 5-Year Average &amp; Competition Trend.
                </p>
              </div>
              <button
                type="button"
                disabled={savingModal}
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-black uppercase text-gray-500 mb-1">
                    College Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.collegeName}
                    onChange={(e) => setFormState((p) => ({ ...p, collegeName: e.target.value }))}
                    placeholder="e.g. Mahatma Gandhi Memorial Medical College (MGM)"
                    className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-3.5 py-2.5 text-sm font-semibold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-gray-500 mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    value={formState.state}
                    onChange={(e) => setFormState((p) => ({ ...p, state: e.target.value }))}
                    placeholder="e.g. Madhya Pradesh"
                    className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-3.5 py-2.5 text-sm font-semibold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-gray-500 mb-1">
                    District
                  </label>
                  <input
                    type="text"
                    value={formState.district}
                    onChange={(e) => setFormState((p) => ({ ...p, district: e.target.value }))}
                    placeholder="e.g. Indore"
                    className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-3.5 py-2.5 text-sm font-semibold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-gray-500 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={formState.city}
                    onChange={(e) => setFormState((p) => ({ ...p, city: e.target.value }))}
                    placeholder="e.g. Indore"
                    className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-3.5 py-2.5 text-sm font-semibold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-gray-500 mb-1">
                    Exam Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.examName}
                    onChange={(e) => setFormState((p) => ({ ...p, examName: e.target.value }))}
                    placeholder="e.g. NEET"
                    className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-3.5 py-2.5 text-sm font-semibold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-gray-500 mb-1">
                    Official Website URL (http/https) *
                  </label>
                  <input
                    required
                    type="url"
                    value={formState.officialWebsiteUrl}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, officialWebsiteUrl: e.target.value }))
                    }
                    placeholder="https://www.collegewebsite.in"
                    className="w-full border-2 border-gray-200 focus:border-indigo-600 rounded-xl px-3.5 py-2.5 text-sm font-semibold outline-none"
                  />
                </div>
              </div>

              {/* Live Auto-Calculation Preview Banner */}
              <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-bold text-indigo-950">
                  Live Auto-Calculated Preview:
                  <span className="ml-2 font-black">
                    Avg Rank: {modalPreview.avgRank > 0 ? modalPreview.avgRank.toLocaleString('en-IN') : '—'}
                  </span>
                  <span className="ml-3 font-black">
                    Avg Marks: {modalPreview.avgMarks > 0 ? modalPreview.avgMarks : '—'}
                  </span>
                </div>
                <TrendBadge trend={modalPreview.trend} />
              </div>

              {/* Year Tabs 2026..2022 */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black uppercase text-gray-500">
                    Year-wise Category &amp; Quota Cutoffs
                  </span>
                  <button
                    type="button"
                    onClick={() => addYearCategoryRow(activeYearTab)}
                    className="text-xs font-black text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <Plus size={14} /> Add Category Row ({activeYearTab})
                  </button>
                </div>

                <div className="flex gap-2 mb-3 overflow-x-auto">
                  {YEARS.map((yr) => {
                    const count =
                      formState.yearlyCutoffs.find((y) => y.year === yr)?.categoryCutoffs.length || 0;
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setActiveYearTab(yr)}
                        className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                          activeYearTab === yr
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {yr}
                        <span className="opacity-75">({count})</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                  {activeYearObj.categoryCutoffs.length === 0 ? (
                    <div className="text-center py-6 text-xs text-gray-500 font-semibold">
                      No rows added for {activeYearTab}. Click &ldquo;Add Category Row&rdquo; above.
                    </div>
                  ) : (
                    activeYearObj.categoryCutoffs.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-white p-3 rounded-xl border border-gray-200 items-end"
                      >
                        <div>
                          <label className="text-[10px] font-black uppercase text-gray-400">Category</label>
                          <select
                            value={row.category}
                            onChange={(e) =>
                              updateYearCategoryRow(activeYearTab, rIdx, 'category', e.target.value)
                            }
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold mt-0.5"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase text-gray-400">Quota</label>
                          <select
                            value={row.quota}
                            onChange={(e) =>
                              updateYearCategoryRow(activeYearTab, rIdx, 'quota', e.target.value)
                            }
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold mt-0.5"
                          >
                            {QUOTAS.map((q) => (
                              <option key={q} value={q}>{q}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase text-gray-400">Open Rank</label>
                          <input
                            type="number"
                            min="0"
                            value={row.openingRank}
                            onChange={(e) =>
                              updateYearCategoryRow(activeYearTab, rIdx, 'openingRank', e.target.value)
                            }
                            placeholder="e.g. 1800"
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold mt-0.5"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase text-gray-400">Close Rank</label>
                          <input
                            type="number"
                            min="0"
                            value={row.closingRank}
                            onChange={(e) =>
                              updateYearCategoryRow(activeYearTab, rIdx, 'closingRank', e.target.value)
                            }
                            placeholder="e.g. 6500"
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold mt-0.5"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase text-gray-400">Close Marks</label>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={row.closingMarks}
                            onChange={(e) =>
                              updateYearCategoryRow(activeYearTab, rIdx, 'closingMarks', e.target.value)
                            }
                            placeholder="e.g. 642"
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold mt-0.5"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => removeYearCategoryRow(activeYearTab, rIdx)}
                            className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                            title="Remove row"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={savingModal}
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-gray-200 bg-white font-bold text-sm text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingModal}
                  className="px-7 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-black text-sm flex items-center gap-2 shadow-md"
                >
                  {savingModal ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  {savingModal ? 'Saving...' : 'Save & Recalculate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
