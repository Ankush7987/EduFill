import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Globe,
  Link2,
  Loader2,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import AutoNotificationCard from './AutoNotificationCard';
import {
  parseResultJsonForForm,
  RESULT_SAMPLE_JSON_STRING,
} from './resultJsonHelper';

const CATEGORIES = ['Board', 'Entrance', 'Sarkari', 'University', 'State'];
const STATUSES = ['Expected', 'Out Now', 'Server Slow', 'Link Updated'];
const CREDENTIAL_PRESETS = [
  'Roll Number',
  'Date of Birth',
  'Application Number',
  'Registration Number',
  'Hall Ticket Number',
  'Password',
  'Captcha',
];

const slugify = (val = '') =>
  String(val || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');

function extractHttpsHost(rawUrl = '') {
  try {
    const parsed = new URL(String(rawUrl).trim());
    if (parsed.protocol !== 'https:') return '';
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function validateHttpsUrl(rawUrl = '') {
  const clean = String(rawUrl || '').trim();
  if (!clean) return 'URL is required.';
  if (/^\s*javascript:/i.test(clean)) return 'javascript: URLs are not allowed.';
  if (/^\s*http:\/\//i.test(clean)) return 'Only https:// official URLs are allowed.';
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return 'URL must start with https://';
    if (!parsed.hostname || !parsed.hostname.includes('.')) return 'Enter a valid official domain.';
    return '';
  } catch {
    return 'Malformed URL. Must be a valid https:// link.';
  }
}

function createInitialForm(initialData = null) {
  if (!initialData) {
    return {
      title: '',
      slug: '',
      board: '',
      category: 'Board',
      status: 'Expected',
      resultDate: '',
      tentativeDateText: '',
      officialLinks: [{ label: 'Server 1 (Official)', url: '', isPrimary: true, isWorking: true }],
      requiredCredentials: ['Roll Number', 'Date of Birth'],
      stepsToCheck: ['Visit the official result portal link below.', 'Enter your Roll Number / Credentials and submit to view your scorecard.'],
      shortNote: '',
      isPinned: false,
      isPublished: false,
    };
  }

  return {
    title: initialData.title || '',
    slug: initialData.slug || '',
    board: initialData.board || '',
    category: initialData.category || 'Board',
    status: initialData.status || 'Expected',
    resultDate: initialData.resultDate ? new Date(initialData.resultDate).toISOString().split('T')[0] : '',
    tentativeDateText: initialData.tentativeDateText || '',
    officialLinks:
      Array.isArray(initialData.officialLinks) && initialData.officialLinks.length > 0
        ? initialData.officialLinks.map((l, idx) => ({
            label: l.label || `Server ${idx + 1}`,
            url: l.url || '',
            isPrimary: Boolean(l.isPrimary),
            isWorking: l.isWorking !== false,
          }))
        : [{ label: 'Server 1 (Official)', url: '', isPrimary: true, isWorking: true }],
    requiredCredentials: Array.isArray(initialData.requiredCredentials) ? initialData.requiredCredentials : [],
    stepsToCheck:
      Array.isArray(initialData.stepsToCheck) && initialData.stepsToCheck.length > 0
        ? initialData.stepsToCheck
        : [''],
    shortNote: initialData.shortNote || '',
    isPinned: Boolean(initialData.isPinned),
    isPublished: Boolean(initialData.isPublished),
  };
}

export default function ResultFormModal({ isOpen, onClose, initialData, onSave, saving }) {
  const [form, setForm] = useState(() => createInitialForm(initialData));
  const [slugEditedManually, setSlugEditedManually] = useState(Boolean(initialData?.slug));
  const [customCredential, setCustomCredential] = useState('');
  const [errors, setErrors] = useState({});
  const [sendAutoNotification, setSendAutoNotification] = useState(false);
  const [autoSuggested, setAutoSuggested] = useState(false);
  const [manualChoice, setManualChoice] = useState(null);
  const [jsonInput, setJsonInput] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [jsonSuccess, setJsonSuccess] = useState('');
  const [copiedSample, setCopiedSample] = useState(false);
  const [showJsonPanel, setShowJsonPanel] = useState(true);
  const jsonFileInputRef = useRef(null);

  const initialPublished = Boolean(initialData?._id && initialData?.isPublished);
  const initialStatus = initialData?.status || 'Expected';
  const initialDate = initialData?.resultDate
    ? new Date(initialData.resultDate).toISOString().split('T')[0]
    : '';

  useEffect(() => {
    if (isOpen) {
      setForm(createInitialForm(initialData));
      setSlugEditedManually(Boolean(initialData?.slug));
      setCustomCredential('');
      setErrors({});
      setSendAutoNotification(false);
      setAutoSuggested(false);
      setManualChoice(null);
      setJsonInput('');
      setJsonError('');
      setJsonSuccess('');
      setCopiedSample(false);
    }
  }, [isOpen, initialData]);

  // Smart auto-suggestion for Send Auto-Notification
  useEffect(() => {
    if (!isOpen) return;
    if (!form.isPublished) {
      setSendAutoNotification(false);
      setAutoSuggested(false);
      return;
    }

    if (manualChoice !== null) return;

    if (!initialPublished) {
      setSendAutoNotification(true);
      setAutoSuggested(false);
      return;
    }

    const majorChanged = form.status !== initialStatus || form.resultDate !== initialDate;
    if (majorChanged) {
      setSendAutoNotification(true);
      setAutoSuggested(true);
    } else {
      setSendAutoNotification(false);
      setAutoSuggested(false);
    }
  }, [
    isOpen,
    form.isPublished,
    form.status,
    form.resultDate,
    initialPublished,
    initialStatus,
    initialDate,
    manualChoice,
  ]);

  const primaryDomainPreview = useMemo(() => {
    const primary = form.officialLinks.find((l) => l.isPrimary) || form.officialLinks[0];
    return extractHttpsHost(primary?.url) || initialData?.officialSourceDomain || 'Auto-extracted from primary URL';
  }, [form.officialLinks, initialData?.officialSourceDomain]);

  if (!isOpen) return null;

  const handleApplyJson = (rawTextOverride = null) => {
    const sourceText = typeof rawTextOverride === 'string' ? rawTextOverride : jsonInput;
    setJsonError('');
    setJsonSuccess('');
    const result = parseResultJsonForForm(sourceText, form);
    if (!result.ok) {
      setJsonError(result.error);
      return;
    }
    setForm(result.form);
    if (result.hasExplicitSlug) {
      setSlugEditedManually(true);
    }
    setErrors({});
    setJsonSuccess('All fields auto-filled from JSON! Review details below and click Save.');
  };

  const handleJsonFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setJsonInput(content);
      handleApplyJson(content);
    };
    reader.onerror = () => {
      setJsonError('Could not read the selected JSON file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopySampleJson = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(RESULT_SAMPLE_JSON_STRING);
      } else {
        const ta = document.createElement('textarea');
        ta.value = RESULT_SAMPLE_JSON_STRING;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopiedSample(true);
      setTimeout(() => setCopiedSample(false), 2500);
    } catch {
      setJsonError('Copy failed. Please select and copy the sample JSON manually.');
    }
  };

  const handleTitleChange = (val) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      ...(slugEditedManually ? {} : { slug: slugify(val) }),
    }));
  };

  const updateLinkRow = (idx, field, value) => {
    setForm((prev) => {
      const nextLinks = prev.officialLinks.map((row, i) => {
        if (field === 'isPrimary') {
          return { ...row, isPrimary: i === idx };
        }
        return i === idx ? { ...row, [field]: value } : row;
      });
      return { ...prev, officialLinks: nextLinks };
    });
  };

  const addLinkRow = () => {
    setForm((prev) => ({
      ...prev,
      officialLinks: [
        ...prev.officialLinks,
        { label: `Server ${prev.officialLinks.length + 1}`, url: '', isPrimary: prev.officialLinks.length === 0, isWorking: true },
      ],
    }));
  };

  const removeLinkRow = (idx) => {
    setForm((prev) => {
      const filtered = prev.officialLinks.filter((_, i) => i !== idx);
      if (filtered.length > 0 && !filtered.some((l) => l.isPrimary)) {
        filtered[0].isPrimary = true;
      }
      return {
        ...prev,
        officialLinks: filtered.length ? filtered : [{ label: 'Server 1', url: '', isPrimary: true, isWorking: true }],
      };
    });
  };

  const toggleCredential = (cred) => {
    setForm((prev) => {
      const exists = prev.requiredCredentials.includes(cred);
      return {
        ...prev,
        requiredCredentials: exists
          ? prev.requiredCredentials.filter((c) => c !== cred)
          : [...prev.requiredCredentials, cred],
      };
    });
  };

  const addCustomCredential = () => {
    const clean = customCredential.trim();
    if (!clean) return;
    if (!form.requiredCredentials.includes(clean)) {
      setForm((prev) => ({ ...prev, requiredCredentials: [...prev.requiredCredentials, clean] }));
    }
    setCustomCredential('');
  };

  const updateStep = (idx, val) => {
    setForm((prev) => ({
      ...prev,
      stepsToCheck: prev.stepsToCheck.map((s, i) => (i === idx ? val : s)),
    }));
  };

  const moveStep = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= form.stepsToCheck.length) return;
    setForm((prev) => {
      const copy = [...prev.stepsToCheck];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return { ...prev, stepsToCheck: copy };
    });
  };

  const validateAndSubmit = async (publishState) => {
    const nextErrors = {};
    if (!form.title.trim()) nextErrors.title = 'Exam result title is required.';
    if (!form.board.trim()) nextErrors.board = 'Board / Authority is required.';
    if (!form.slug.trim()) nextErrors.slug = 'Slug is required.';

    const linkErrors = [];
    form.officialLinks.forEach((link, idx) => {
      const msg = validateHttpsUrl(link.url);
      if (msg) linkErrors[idx] = msg;
    });
    if (linkErrors.some(Boolean)) nextErrors.links = linkErrors;

    if (form.officialLinks.length === 0) {
      nextErrors.linksGlobal = 'At least one official https:// link is required.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    const primary = form.officialLinks.find((l) => l.isPrimary) || form.officialLinks[0];
    const officialSourceDomain = extractHttpsHost(primary?.url);
    const effectivePublish = typeof publishState === 'boolean' ? publishState : form.isPublished;
    const effectiveAutoNotify = !effectivePublish
      ? false
      : manualChoice !== null
        ? manualChoice
        : !initialPublished
          ? true
          : sendAutoNotification;

    await onSave({
      ...form,
      title: form.title.trim(),
      slug: slugify(form.slug || form.title),
      board: form.board.trim(),
      resultDate: form.resultDate || null,
      tentativeDateText: form.tentativeDateText.trim(),
      officialSourceDomain,
      officialLinks: form.officialLinks.map((l, idx) => ({
        label: l.label.trim() || `Server ${idx + 1}`,
        url: l.url.trim(),
        isPrimary: Boolean(l.isPrimary),
        isWorking: l.isWorking !== false,
      })),
      stepsToCheck: form.stepsToCheck.map((s) => s.trim()).filter(Boolean),
      shortNote: form.shortNote.trim(),
      isPublished: effectivePublish,
      sendAutoNotification: effectiveAutoNotify,
    });
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm">
      <div className="bg-white rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg sm:text-xl font-black">
              {initialData?._id ? 'Edit Exam Result' : 'Add New Exam Result'}
            </h2>
            <p className="text-xs text-slate-300 font-medium mt-0.5">
              Official Link + In-App Browser mode (Edufills Web &amp; App sync)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Form */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 bg-[#F8FAFC]">
          {/* Quick JSON Auto-Fill + Side-by-Side Sample Format */}
          <section className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-gradient-to-r from-emerald-50 to-slate-50 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Code2 size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-gray-900">Quick JSON Auto-Fill</h3>
                  <p className="text-[11px] font-semibold text-gray-500">
                    Paste JSON on the left to auto-fill all fields below, or copy the Sample JSON format on the right.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowJsonPanel((prev) => !prev)}
                className="text-xs font-black text-emerald-700 hover:text-emerald-900 bg-white border border-emerald-200 px-3 py-1.5 rounded-xl"
              >
                {showJsonPanel ? 'Hide JSON Box' : 'Show JSON Box'}
              </button>
            </div>

            {showJsonPanel && (
              <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                {/* Left: Paste JSON & Auto-Fill */}
                <div className="flex flex-col space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-gray-700">
                      Paste Exam Result JSON
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        ref={jsonFileInputRef}
                        type="file"
                        accept=".json,application/json"
                        onChange={handleJsonFileUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => jsonFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-[11px] font-black text-slate-700 hover:text-emerald-700 bg-slate-100 hover:bg-emerald-50 border border-slate-200 px-2.5 py-1 rounded-lg"
                      >
                        <Upload size={12} /> Upload .json
                      </button>
                      {jsonInput.trim().length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setJsonInput('');
                            setJsonError('');
                            setJsonSuccess('');
                          }}
                          className="text-[11px] font-black text-gray-500 hover:text-red-600 px-2 py-1"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <textarea
                    rows={11}
                    value={jsonInput}
                    onChange={(e) => {
                      setJsonInput(e.target.value);
                      if (jsonError) setJsonError('');
                      if (jsonSuccess) setJsonSuccess('');
                    }}
                    placeholder={'Paste your Exam Result JSON here...\nExample:\n{\n  "title": "CBSE Class 12th Board Result 2026",\n  "board": "CBSE",\n  "category": "Board",\n  ...\n}'}
                    spellCheck={false}
                    className="flex-1 w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 bg-slate-50/70 px-3.5 py-3 text-xs font-mono text-gray-900 outline-none resize-y min-h-[220px]"
                  />

                  {jsonError && (
                    <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-red-700">
                      <AlertCircle size={14} className="shrink-0 mt-0.5" />
                      <span>{jsonError}</span>
                    </div>
                  )}

                  {jsonSuccess && (
                    <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800">
                      <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
                      <span>{jsonSuccess}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleApplyJson()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm"
                    >
                      <Sparkles size={14} /> Auto-Fill All Fields
                    </button>
                    <span className="text-[11px] font-semibold text-gray-400">
                      Accepts raw JSON or ```json``` block
                    </span>
                  </div>
                </div>

                {/* Right: Copyable Sample JSON Format */}
                <div className="flex flex-col space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-gray-700">
                      Sample JSON Format
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setJsonInput(RESULT_SAMPLE_JSON_STRING);
                          setJsonError('');
                          setJsonSuccess('');
                        }}
                        className="text-[11px] font-black text-emerald-700 hover:underline px-2 py-1"
                      >
                        Load into Paste Box
                      </button>
                      <button
                        type="button"
                        onClick={handleCopySampleJson}
                        className={`inline-flex items-center gap-1.5 text-[11px] font-black px-3 py-1.5 rounded-lg border transition-colors ${
                          copiedSample
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-900 hover:bg-black text-white border-slate-900'
                        }`}
                      >
                        {copiedSample ? <Check size={12} /> : <Copy size={12} />}
                        {copiedSample ? 'Copied JSON!' : 'Copy JSON Format'}
                      </button>
                    </div>
                  </div>

                  <pre className="flex-1 rounded-xl bg-slate-950 text-emerald-300 border border-slate-800 p-3.5 text-[11px] leading-relaxed font-mono overflow-auto max-h-[275px] select-all">
                    {RESULT_SAMPLE_JSON_STRING}
                  </pre>

                  <p className="text-[11px] font-semibold text-gray-500">
                    Categories: <span className="font-bold text-gray-700">{CATEGORIES.join(', ')}</span> • Statuses:{' '}
                    <span className="font-bold text-gray-700">{STATUSES.join(', ')}</span>
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* Core Details */}
          <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-gray-700">1. Core Result Info</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-black text-gray-700 mb-1.5">
                  Result Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="e.g., CBSE Class 12th Board Result 2026"
                  className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-bold outline-none"
                />
                {errors.title && <p className="text-xs font-bold text-red-600 mt-1">{errors.title}</p>}
              </div>

              <div>
                <label className="block text-xs font-black text-gray-700 mb-1.5">
                  Slug <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugEditedManually(true);
                    setForm((prev) => ({ ...prev, slug: slugify(e.target.value) }));
                  }}
                  placeholder="cbse-class-12th-board-result-2026"
                  className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-bold outline-none font-mono"
                />
                {errors.slug && <p className="text-xs font-bold text-red-600 mt-1">{errors.slug}</p>}
              </div>

              <div>
                <label className="block text-xs font-black text-gray-700 mb-1.5">
                  Board / Authority <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.board}
                  onChange={(e) => setForm((prev) => ({ ...prev, board: e.target.value }))}
                  placeholder="e.g., CBSE, NTA, SSC, MPBSE"
                  className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-bold outline-none"
                />
                {errors.board && <p className="text-xs font-bold text-red-600 mt-1">{errors.board}</p>}
              </div>

              <div>
                <label className="block text-xs font-black text-gray-700 mb-1.5">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-bold outline-none bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-gray-700 mb-1.5">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                  className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-bold outline-none bg-white"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-gray-700 mb-1.5">
                  Result Date {['Out Now', 'Link Updated'].includes(form.status) && <span className="text-emerald-600">(Recommended)</span>}
                </label>
                <input
                  type="date"
                  value={form.resultDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, resultDate: e.target.value }))}
                  className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-bold outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-700 mb-1.5">
                  Tentative Date Text {form.status === 'Expected' && <span className="text-amber-600">(For Expected)</span>}
                </label>
                <input
                  type="text"
                  value={form.tentativeDateText}
                  onChange={(e) => setForm((prev) => ({ ...prev, tentativeDateText: e.target.value }))}
                  placeholder="e.g., Expected May 2027"
                  className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-bold outline-none"
                />
              </div>
            </div>
          </section>

          {/* Official Links Builder */}
          <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-gray-700 flex items-center gap-2">
                  <Link2 size={16} className="text-emerald-600" /> 2. Official Links Builder
                </h3>
                <p className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 mt-1.5 inline-flex items-center gap-1.5">
                  <ShieldAlert size={13} /> Add ONLY official .gov.in, .nic.in, or .ac.in HTTPS links.
                </p>
              </div>
              <button
                type="button"
                onClick={addLinkRow}
                className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs font-black self-start"
              >
                <Plus size={14} /> Add Server Link
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              <Globe size={15} className="text-emerald-600 shrink-0" />
              <span>Auto-Extracted Primary Source Domain:</span>
              <span className="font-mono font-black text-slate-900">{primaryDomainPreview}</span>
            </div>

            {errors.linksGlobal && <p className="text-xs font-bold text-red-600">{errors.linksGlobal}</p>}

            <div className="space-y-3">
              {form.officialLinks.map((row, idx) => (
                <div key={idx} className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-[180px_1fr_auto] gap-3 items-start">
                    <div>
                      <label className="block text-[11px] font-black text-gray-500 mb-1">Server Label</label>
                      <input
                        type="text"
                        value={row.label}
                        onChange={(e) => updateLinkRow(idx, 'label', e.target.value)}
                        placeholder="Server 1"
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black text-gray-500 mb-1">Official HTTPS URL</label>
                      <input
                        type="url"
                        value={row.url}
                        onChange={(e) => updateLinkRow(idx, 'url', e.target.value)}
                        placeholder="https://cbseresults.nic.in/..."
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-emerald-500 font-mono"
                      />
                      {errors.links?.[idx] && (
                        <p className="text-[11px] font-bold text-red-600 mt-1 flex items-center gap-1">
                          <AlertCircle size={12} /> {errors.links[idx]}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 md:pt-5">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-gray-700 cursor-pointer">
                        <input
                          type="radio"
                          name="primaryOfficialLink"
                          checked={row.isPrimary}
                          onChange={() => updateLinkRow(idx, 'isPrimary', true)}
                          className="accent-emerald-600"
                        />
                        Primary
                      </label>
                      <label className="flex items-center gap-1.5 text-xs font-bold text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.isWorking}
                          onChange={(e) => updateLinkRow(idx, 'isWorking', e.target.checked)}
                          className="accent-emerald-600"
                        />
                        Working
                      </label>
                      {form.officialLinks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLinkRow(idx)}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                          title="Remove link"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Required Credentials */}
          <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-gray-700">3. Required Credentials</h3>

            <div className="flex flex-wrap gap-2">
              {CREDENTIAL_PRESETS.map((preset) => {
                const active = form.requiredCredentials.includes(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => toggleCredential(preset)}
                    className={`px-3 py-1.5 rounded-full text-xs font-black border transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-300'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {preset}
                  </button>
                );
              })}
            </div>

            {form.requiredCredentials.filter((c) => !CREDENTIAL_PRESETS.includes(c)).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {form.requiredCredentials
                  .filter((c) => !CREDENTIAL_PRESETS.includes(c))
                  .map((custom) => (
                    <span
                      key={custom}
                      className="inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1 rounded-full text-xs font-black"
                    >
                      {custom}
                      <button type="button" onClick={() => toggleCredential(custom)} className="hover:text-red-600">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={customCredential}
                onChange={(e) => setCustomCredential(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomCredential();
                  }
                }}
                placeholder="Add custom credential (e.g., School Code)"
                className="flex-1 rounded-xl border border-gray-300 px-3.5 py-2 text-xs font-bold outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={addCustomCredential}
                className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-black hover:bg-black"
              >
                Add Tag
              </button>
            </div>
          </section>

          {/* Steps To Check */}
          <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-wider text-gray-700">4. How to Check (Steps)</h3>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, stepsToCheck: [...prev.stepsToCheck, ''] }))}
                className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl"
              >
                <Plus size={14} /> Add Step
              </button>
            </div>

            <div className="space-y-2.5">
              {form.stepsToCheck.map((step, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-slate-900 text-white text-xs font-black flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={step}
                    onChange={(e) => updateStep(idx, e.target.value)}
                    placeholder={`Step ${idx + 1}...`}
                    className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-xs font-bold outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => moveStep(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-900 disabled:opacity-30"
                    title="Move up"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveStep(idx, 1)}
                    disabled={idx === form.stepsToCheck.length - 1}
                    className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-900 disabled:opacity-30"
                    title="Move down"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        stepsToCheck: prev.stepsToCheck.filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                    title="Remove step"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Notice & Visibility */}
          <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-gray-700">5. Notice &amp; Visibility</h3>

            <div>
              <label className="block text-xs font-black text-gray-700 mb-1.5">
                Short Note (Result-Day Server Notice / Advisory)
              </label>
              <textarea
                rows={3}
                value={form.shortNote}
                onChange={(e) => setForm((prev) => ({ ...prev, shortNote: e.target.value }))}
                placeholder="e.g., Official Server 1 is slow due to heavy traffic. Try Server 2 or check after 10 minutes."
                className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-xs font-bold outline-none resize-none"
              />
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2.5 text-sm font-bold text-gray-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPinned}
                  onChange={(e) => setForm((prev) => ({ ...prev, isPinned: e.target.checked }))}
                  className="w-4 h-4 accent-emerald-600"
                />
                Pin to Top (Home &amp; Results List)
              </label>

              <label className="inline-flex items-center gap-2.5 text-sm font-bold text-gray-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setForm((prev) => ({ ...prev, isPublished: checked }));
                    if (checked && !initialPublished && manualChoice === null) {
                      setSendAutoNotification(true);
                    }
                  }}
                  className="w-4 h-4 accent-emerald-600"
                />
                Published (Visible to Users)
              </label>
            </div>

            <AutoNotificationCard
              checked={sendAutoNotification}
              isPublished={form.isPublished}
              autoSuggested={autoSuggested}
              onChange={(val) => {
                setManualChoice(val);
                setSendAutoNotification(val);
              }}
              helperText="Notify mobile app users when this result is Out Now or Link Updated (users who saved this result receive a priority alert)."
            />
          </section>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-white border-t border-gray-200 flex flex-wrap items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl border border-gray-300 text-xs font-black text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => validateAndSubmit(false)}
            className="px-5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-black disabled:opacity-60"
          >
            Save as Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => validateAndSubmit(true)}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md flex items-center gap-2 disabled:opacity-60"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
            {saving ? 'Saving...' : 'Save & Publish'}
          </button>
        </div>
      </div>
    </div>
  );
}
