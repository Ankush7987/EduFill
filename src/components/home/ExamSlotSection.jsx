import React from 'react';
import { ArrowRight, MapPin } from 'lucide-react';

export default function ExamSlotSection({ exams, onOpenExamPage }) {
  return (
    <section className="max-w-[1400px] mx-auto px-4 md:px-8 py-6 sm:py-10">
      <div className="rounded-[1.5rem] sm:rounded-[2rem] bg-white border border-gray-100 shadow-sm p-4 sm:p-5 md:p-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 sm:gap-4 mb-5 sm:mb-7">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-emerald-600 mb-1.5">
              Fast Exam Application
            </p>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-gray-950 leading-tight">
              Book Your Slot by Exam or Institute
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 font-medium max-w-xl">
            Select your target entrance exam or college admission form to view dates, required documents, and book a slot.
          </p>
        </div>

        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5">
          {exams.map((exam) => {
            const isFormLive =
              exam.isLive === true ||
              exam.live === true ||
              exam.status === 'Live' ||
              exam.status === 'Active' ||
              exam.isActive === true;

            return (
              <article
                key={exam.id}
                onClick={() => onOpenExamPage(exam)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') onOpenExamPage(exam);
                }}
                className="relative bg-gray-50 hover:bg-white rounded-[1.25rem] sm:rounded-[1.5rem] p-4 sm:p-5 border border-gray-100 hover:border-emerald-200 hover:shadow-lg transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 flex flex-col"
              >
                <div className="flex items-start justify-between gap-2 mb-3 sm:mb-4">
                  <div className={`w-11 h-11 sm:w-14 sm:h-14 rounded-2xl ${exam.lightBg} ${exam.textColor} flex items-center justify-center shrink-0`}>
                    {exam.icon}
                  </div>

                  {isFormLive && (
                    <div className="flex items-center gap-1.5 bg-red-50 border border-red-100 px-2.5 py-1 rounded-full shadow-sm shrink-0">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                      </span>
                      <span className="text-[10px] font-black text-red-600 uppercase tracking-widest">
                        Live
                      </span>
                    </div>
                  )}
                </div>

                <p className={`text-[10px] uppercase tracking-widest font-black mb-1 ${exam.textColor}`}>
                  {exam.tag}
                </p>
                <h3 className="text-base sm:text-lg font-black text-gray-950 leading-tight mb-2">{exam.title}</h3>

                <p className="hidden sm:block text-xs text-gray-500 font-medium leading-relaxed mb-4 line-clamp-3">{exam.desc}</p>

                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-500 mb-3 mt-auto">
                  <MapPin size={13} className="text-emerald-500 shrink-0" />
                  <span>Camp &amp; Online Slot</span>
                </div>

                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpenExamPage(exam);
                  }}
                  className="text-emerald-600 font-black text-xs sm:text-sm inline-flex items-center gap-1.5 hover:text-emerald-700"
                >
                  Apply / View Details <ArrowRight size={14} />
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
