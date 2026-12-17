import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Check, ChevronDown, GraduationCap, Search, Users, X } from 'lucide-react';
import { DEFAULT_FEE_CATEGORIES, formatPaiseToInr } from '../utils/razorpayCheckout';

/**
 * Shared searchable Live Exam + Category + Fee Breakdown selector used across
 * Live Connect and Book Slot so students easily search all live exams and see exact category-wise pricing.
 */
export default function LiveExamPicker({
  examOptions = [],
  selectedExamTitle = '',
  selectedExamId = '',
  onSelectExam,
  categories = DEFAULT_FEE_CATEGORIES,
  selectedCategory = 'General',
  onSelectCategory,
  feeBreakdown,
  errorText = '',
  allowCustomTypedExam = true,
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const filteredExams = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return examOptions;
    return examOptions.filter((item) => {
      const hay = `${item.title || ''} ${item.conductingBody || ''} ${item.category || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [examOptions, searchTerm]);

  const selectedExamObj = useMemo(
    () =>
      examOptions.find((e) => selectedExamId && String(e.examId) === String(selectedExamId)) ||
      examOptions.find(
        (e) => selectedExamTitle && String(e.title || '').toLowerCase() === String(selectedExamTitle).toLowerCase()
      ) ||
      null,
    [examOptions, selectedExamId, selectedExamTitle]
  );

  const handleChooseExam = (item) => {
    onSelectExam?.({ title: item.title, examId: item.examId || '' });
    setOpen(false);
    setSearchTerm('');
  };

  return (
    <div className="space-y-4">
      {/* Searchable Live Exam Dropdown */}
      <div ref={containerRef} className="relative">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[11px] font-black uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
            <GraduationCap size={14} className="text-emerald-600" />
            Select Live Exam / Form
          </span>
          <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
            {examOptions.length} Live Exams
          </span>
        </div>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`w-full flex items-center justify-between gap-2 bg-white border-2 rounded-xl px-4 ${
            compact ? 'py-3' : 'py-3.5'
          } text-left transition-all ${
            errorText
              ? 'border-red-300'
              : open
                ? 'border-emerald-500 ring-4 ring-emerald-500/10'
                : 'border-gray-200 hover:border-emerald-400'
          }`}
        >
          <div className="min-w-0 flex-1">
            {selectedExamTitle ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-black text-sm text-gray-900 truncate">{selectedExamTitle}</span>
                {selectedExamObj?.category && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                    {selectedExamObj.category}
                  </span>
                )}
              </div>
            ) : (
              <span className="font-bold text-sm text-gray-400">Search &amp; choose an exam form...</span>
            )}
          </div>
          <ChevronDown
            size={18}
            className={`text-gray-500 shrink-0 transition-transform ${open ? 'rotate-180 text-emerald-600' : ''}`}
          />
        </button>

        {open && (
          <div className="absolute z-40 left-0 right-0 mt-2 bg-white rounded-2xl border border-gray-200 shadow-2xl overflow-hidden animate-in fade-in duration-150">
            <div className="p-2.5 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
              <Search size={15} className="text-gray-400 shrink-0 ml-1" />
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search NEET, JEE, SSC, MPESB, Board..."
                className="w-full bg-transparent text-xs sm:text-sm font-bold text-gray-900 outline-none placeholder:text-gray-400"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="p-1 text-gray-400 hover:text-gray-700 rounded-lg"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="max-h-64 overflow-y-auto p-1.5 space-y-1">
              {filteredExams.length === 0 ? (
                <div className="p-3 text-center space-y-2">
                  <p className="text-xs font-bold text-gray-500">
                    No live exam matches &ldquo;{searchTerm}&rdquo;.
                  </p>
                  {allowCustomTypedExam && searchTerm.trim() && (
                    <button
                      type="button"
                      onClick={() => handleChooseExam({ title: searchTerm.trim(), examId: '' })}
                      className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-black border border-emerald-200"
                    >
                      Use &ldquo;{searchTerm.trim()}&rdquo;
                    </button>
                  )}
                </div>
              ) : (
                filteredExams.map((item) => {
                  const isActive =
                    (selectedExamId && item.examId && String(selectedExamId) === String(item.examId)) ||
                    String(selectedExamTitle || '').toLowerCase() === String(item.title || '').toLowerCase();
                  const catPaise = Number(
                    item.categoryFeesPaise?.[selectedCategory] ?? item.categoryFeesPaise?.General ?? 0
                  );
                  const fillPaise = Number(item.fillupChargePaise ?? 5000);
                  const hasKnownFee = item.categoryFeesPaise && Number.isFinite(catPaise);

                  return (
                    <button
                      key={item.examId || item.title}
                      type="button"
                      onClick={() => handleChooseExam(item)}
                      className={`w-full flex items-center justify-between gap-2 text-left px-3 py-2.5 rounded-xl transition-colors ${
                        isActive ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'hover:bg-gray-50 text-gray-800'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-black text-xs sm:text-sm truncate flex items-center gap-1.5">
                          {item.title}
                        </div>
                        <div className="text-[10px] font-bold text-gray-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                          {item.conductingBody && <span>{item.conductingBody} •</span>}
                          {item.category && <span>{item.category}</span>}
                          {item.displayStatus && (
                            <span className="px-1.5 py-0.2 bg-white border border-gray-200 rounded text-[9px] text-gray-600">
                              {item.displayStatus}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0 flex items-center gap-2">
                        {hasKnownFee && (
                          <span className="text-[11px] font-black text-emerald-700 bg-emerald-100/70 px-2 py-1 rounded-lg">
                            {formatPaiseToInr(catPaise + fillPaise)}
                          </span>
                        )}
                        {isActive && <Check size={15} className="text-emerald-600" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
        {errorText && <p className="text-xs font-bold text-red-600 mt-1">{errorText}</p>}
      </div>

      {/* Category Picker Chips */}
      <div>
        <span className="text-[11px] font-black uppercase tracking-wider text-gray-500 flex items-center gap-1.5 mb-2">
          <Users size={14} className="text-emerald-600" />
          Select Your Category (For Exact Exam Fee)
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            const catFeePaise = selectedExamObj?.categoryFeesPaise?.[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory?.(cat)}
                className={`px-3 py-2.5 rounded-xl border-2 text-left transition-all ${
                  active
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                    : 'bg-white border-gray-200 text-gray-800 hover:border-emerald-300'
                }`}
              >
                <div className="text-xs font-black leading-tight">{cat}</div>
                {Number.isFinite(Number(catFeePaise)) && (
                  <div className={`text-[10px] font-bold mt-0.5 ${active ? 'text-emerald-100' : 'text-gray-500'}`}>
                    Form: {formatPaiseToInr(catFeePaise)}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Fee Breakdown Card */}
      {feeBreakdown && (
        <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200 p-4 space-y-1.5 text-xs">
          <div className="flex items-center justify-between font-black uppercase tracking-wider text-emerald-800 text-[10px]">
            <span>Transparent Fee Breakdown</span>
            <span className="bg-white px-2 py-0.5 rounded-md border border-emerald-200">
              {feeBreakdown.category}
            </span>
          </div>
          <div className="flex justify-between font-bold text-gray-700">
            <span>Exam Form Fee ({feeBreakdown.category})</span>
            <span className="font-black text-gray-900">{formatPaiseToInr(feeBreakdown.formFeePaise)}</span>
          </div>
          <div className="flex justify-between font-bold text-gray-700">
            <span>Edufills Fillup Charge</span>
            <span className="font-black text-gray-900">{formatPaiseToInr(feeBreakdown.fillupChargePaise)}</span>
          </div>
          <div className="border-t border-emerald-200 pt-2 flex justify-between text-sm font-black text-gray-950">
            <span>Total Payable</span>
            <span className="text-emerald-700">{formatPaiseToInr(feeBreakdown.totalPaise)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
