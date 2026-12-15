import React from 'react';
import { Bell, BellOff, Sparkles } from 'lucide-react';

/**
 * Reusable smart "Send Auto-Notification" checkbox card for Exams & Exam Results forms/modals.
 */
export default function AutoNotificationCard({
  checked,
  onChange,
  isPublished,
  autoSuggested = false,
  helperText,
  disabledReason = 'Notifications are only sent when published.',
}) {
  const isDisabled = !isPublished;

  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        isDisabled
          ? 'bg-gray-50 border-gray-200 opacity-80'
          : checked
            ? 'bg-emerald-50/70 border-emerald-200'
            : 'bg-white border-gray-200'
      }`}
    >
      <label
        className={`flex items-start gap-3 ${
          isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        <input
          type="checkbox"
          checked={isDisabled ? false : Boolean(checked)}
          disabled={isDisabled}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded accent-emerald-600 shrink-0 disabled:cursor-not-allowed"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-black text-gray-900">
              {isDisabled || !checked ? (
                <BellOff size={15} className="text-gray-400" />
              ) : (
                <Bell size={15} className="text-emerald-600" />
              )}
              Send Auto-Notification
            </span>

            {!isDisabled && autoSuggested && checked && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-black">
                <Sparkles size={10} />
                Auto-checked because status/date changed — uncheck to skip
              </span>
            )}
          </div>

          <p className="mt-1 text-xs font-semibold text-gray-600 leading-relaxed">
            {isDisabled ? disabledReason : helperText}
          </p>
        </div>
      </label>
    </div>
  );
}
