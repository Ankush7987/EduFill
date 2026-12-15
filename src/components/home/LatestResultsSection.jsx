import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowRight,
  Award,
  Calendar,
  ExternalLink,
  Globe,
  Pin,
} from 'lucide-react';
import { getApiBaseUrl } from '../../utils/apiBase';
import {
  RESULT_CATEGORIES,
  formatResultDisplayDate,
  getStatusBadgeStyle,
  isSafeHttpsUrl,
} from '../../utils/resultHelpers';

const API_BASE = getApiBaseUrl();

export default function LatestResultsSection() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadLatestResults = async () => {
      try {
        const res = await axios.get(`${API_BASE}/api/results`, {
          params: { limit: 6, page: 1 },
          timeout: 8000,
        });
        if (active) {
          setResults(res.data?.results || []);
        }
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadLatestResults();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      id="latest-results"
      className="max-w-[1400px] mx-auto px-4 md:px-8 py-6 sm:py-10"
    >
      <div className="rounded-[1.5rem] sm:rounded-[2rem] bg-white border border-gray-100 shadow-sm p-4 sm:p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-emerald-600 mb-1.5 inline-flex items-center gap-1.5">
              <Award size={14} /> Official Result Portal Links
            </p>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-gray-950 leading-tight">
              Latest Exam Results
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 font-medium mt-1 max-w-2xl">
              Direct official links, server status notices, required credentials, and step-by-step instructions for Board, Entrance, Sarkari &amp; University exams.
            </p>
          </div>

          <Link
            to="/results"
            className="self-start md:self-auto inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-slate-900 hover:bg-emerald-600 text-white text-xs sm:text-sm font-black shadow-sm transition shrink-0"
          >
            View All Results <ArrowRight size={15} />
          </Link>
        </div>

        {/* Quick Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-5 custom-scrollbar">
          {RESULT_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
            <Link
              key={cat}
              to={`/results?category=${encodeURIComponent(cat)}`}
              className="shrink-0 px-3.5 py-1.5 rounded-full bg-gray-50 hover:bg-emerald-50 text-gray-700 hover:text-emerald-700 border border-gray-200 hover:border-emerald-200 text-xs font-bold transition"
            >
              {cat} Results
            </Link>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-44 rounded-2xl bg-gray-50 border border-gray-100 animate-pulse p-5"
              />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="rounded-2xl bg-gradient-to-br from-emerald-50/80 via-white to-blue-50/70 border border-emerald-100 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-sm sm:text-base font-black text-gray-900">
                Track Board, Entrance &amp; Sarkari Results in Real Time
              </p>
              <p className="text-xs sm:text-sm text-gray-600 font-medium max-w-xl">
                Bookmark upcoming exam results, verify active official server links, and follow step-by-step instructions on result day.
              </p>
            </div>
            <Link
              to="/results"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black shadow-md shadow-emerald-600/20 transition shrink-0"
            >
              Open Results Directory <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {results.map((item) => {
              const statusMeta = getStatusBadgeStyle(item.status);
              const detailHref = `/results/${item.slug || item._id}`;
              const primaryLink =
                (item.officialLinks || []).find((l) => l.isPrimary && isSafeHttpsUrl(l.url)) ||
                (item.officialLinks || []).find((l) => isSafeHttpsUrl(l.url));

              return (
                <article
                  key={item._id}
                  className="bg-gray-50/70 hover:bg-white rounded-2xl border border-gray-200/80 hover:border-emerald-300 hover:shadow-lg transition-all p-4 sm:p-5 flex flex-col"
                >
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-gray-200 text-[11px] font-black text-slate-700">
                        {item.category}
                      </span>
                      {item.isPinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-black">
                          <Pin size={10} /> Pinned
                        </span>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-black ${statusMeta.pill}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                      {statusMeta.label}
                    </span>
                  </div>

                  <p className="text-[11px] font-black uppercase tracking-wider text-emerald-700 mb-0.5">
                    {item.board}
                  </p>
                  <Link
                    to={detailHref}
                    className="text-base font-black text-gray-900 hover:text-emerald-700 transition-colors leading-snug mb-3 line-clamp-2"
                  >
                    {item.title}
                  </Link>

                  <div className="mt-auto pt-3 border-t border-gray-200/70 flex items-center justify-between gap-2 text-xs font-semibold text-gray-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={13} className="text-emerald-600 shrink-0" />
                      {formatResultDisplayDate(item)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 truncate max-w-[140px]">
                      <Globe size={12} className="text-blue-600 shrink-0" />
                      {item.officialSourceDomain}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <Link
                      to={detailHref}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-black transition"
                    >
                      Check Result <ArrowRight size={13} />
                    </Link>
                    {primaryLink && (item.status === 'Out Now' || item.status === 'Link Updated') && (
                      <a
                        href={primaryLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-black transition shrink-0"
                      >
                        Official <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
