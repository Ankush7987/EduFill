import React, { useMemo } from 'react';
import {
  Users,
  Clock,
  CheckCircle2,
  IndianRupee,
  Zap,
  CalendarDays,
  ArrowRight,
  Layers,
  CheckCircle,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ACTIVE_STATUSES,
  buildDailyTrendData,
  formatCurrency,
  formatPhoneDisplay,
  formatSlotDisplay,
  formatSourceBadge,
  formatStatusMeta,
} from './agentFormatters';

export default function AgentOverviewTab({
  assignedStudents,
  liveRequests,
  slotRequests,
  isOnlineAgent,
  isLiveOnline,
  setActiveTab,
  onOpenStudent,
  onAcceptLiveRequest,
  acceptingId,
}) {
  const activeQueue = useMemo(
    () => assignedStudents.filter((s) => ACTIVE_STATUSES.includes(s?.status)),
    [assignedStudents]
  );
  const completedForms = useMemo(
    () => assignedStudents.filter((s) => s?.status === 'Completed'),
    [assignedStudents]
  );
  const totalCollection = useMemo(
    () =>
      assignedStudents.reduce(
        (sum, s) =>
          String(s?.paymentStatus || '').toLowerCase() === 'paid'
            ? sum + Number(s?.paymentAmount || 0)
            : sum,
        0
      ),
    [assignedStudents]
  );

  const trendData = useMemo(() => buildDailyTrendData(assignedStudents, 7), [assignedStudents]);

  const kpis = [
    {
      label: 'Active Queue',
      value: activeQueue.length,
      sub: 'Assigned & awaiting submission',
      icon: Clock,
      accent: 'text-amber-600 bg-amber-50 border-amber-100',
      onClick: () => setActiveTab('active'),
    },
    {
      label: 'Open Slot Pool',
      value: slotRequests.length,
      sub: 'Available for experts to claim',
      icon: CalendarDays,
      accent: 'text-blue-600 bg-blue-50 border-blue-100',
      onClick: () => setActiveTab('slots'),
    },
    {
      label: 'Forms Completed',
      value: completedForms.length,
      sub: `${assignedStudents.length} total handled`,
      icon: CheckCircle2,
      accent: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      onClick: () => setActiveTab('history'),
    },
    {
      label: 'Fee Collection',
      value: formatCurrency(totalCollection),
      sub: 'Verified counter & online fees',
      icon: IndianRupee,
      accent: 'text-indigo-600 bg-indigo-50 border-indigo-100',
      onClick: () => setActiveTab('history'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Bento Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="text-left bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md hover:border-slate-300 transition-all group"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                    {card.label}
                  </p>
                  <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5 tracking-tight">
                    {card.value}
                  </p>
                </div>
                <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${card.accent}`}>
                  <Icon size={20} />
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-500">
                <span className="truncate">{card.sub}</span>
                <ArrowRight size={14} className="text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Bento Grid: Activity Chart + Needs Attention */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 7-Day Activity & Productivity Chart */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <TrendingUp size={18} className="text-emerald-600" />
                7-Day Processing Activity
              </h3>
              <p className="text-xs font-medium text-slate-500 mt-0.5">
                Forms handled and completed over the last 7 days
              </p>
            </div>
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              Live Synced
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="agentCompletedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="agentTotalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: 'none',
                    borderRadius: '12px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 700,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Total Forms"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  fill="url(#agentTotalGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  fill="url(#agentCompletedGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Immediate Action Spotlight */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Layers size={18} className="text-indigo-600" /> Priority Attention
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab('active')}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800"
            >
              View Queue →
            </button>
          </div>

          {/* Incoming Live Offer Spotlight */}
          {isOnlineAgent && isLiveOnline && liveRequests.length > 0 && (
            <div className="rounded-xl bg-gradient-to-r from-indigo-900 to-slate-900 text-white p-4 space-y-3 shadow-md">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/30 px-2.5 py-0.5 rounded-full">
                  <Zap size={11} /> Incoming Live Request
                </span>
                <span className="text-xs font-bold text-indigo-200">{liveRequests[0]?.category || 'General'}</span>
              </div>
              <div>
                <p className="font-black text-base truncate">{liveRequests[0]?.name || 'Student'}</p>
                <p className="text-xs text-slate-300 font-medium truncate mt-0.5">
                  {liveRequests[0]?.exam} • {formatPhoneDisplay(liveRequests[0]?.mobile)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onAcceptLiveRequest(liveRequests[0])}
                  disabled={acceptingId === liveRequests[0]?.id}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                >
                  <CheckCircle size={14} />
                  {acceptingId === liveRequests[0]?.id ? 'Accepting...' : 'Accept Now'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('live')}
                  className="px-3.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold py-2.5 rounded-xl transition-colors"
                >
                  Open Desk
                </button>
              </div>
            </div>
          )}

          {/* Active Queue Snapshot */}
          {activeQueue.length > 0 ? (
            <div className="space-y-2.5">
              {activeQueue.slice(0, 3).map((student) => {
                const st = formatStatusMeta(student?.status);
                return (
                  <button
                    key={`${student?.collectionName}_${student?.id}`}
                    type="button"
                    onClick={() => onOpenStudent(student)}
                    className="w-full text-left p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-white hover:border-emerald-300 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-sm text-slate-900 truncate">{student?.fullName}</p>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${st.badgeClass}`}>
                          {st.label}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-500 truncate mt-1">
                        {student?.exam} • {formatSlotDisplay(student)} • {formatSourceBadge(student)}
                      </p>
                    </div>
                    <ArrowRight size={15} className="text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 flex flex-col items-center justify-center text-center">
              <Users size={24} className="text-slate-300 mb-2" />
              <p className="text-sm font-bold text-slate-700">No active forms right now</p>
              <p className="text-xs text-slate-500 mt-1">
                {slotRequests.length > 0
                  ? `${slotRequests.length} booked slot(s) waiting in the Slot Pool.`
                  : isOnlineAgent
                    ? 'Toggle Live Online to start receiving instant requests.'
                    : 'Claim a slot from Slot Pool or add a Walk-in.'}
              </p>
              {slotRequests.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('slots')}
                  className="mt-3 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl"
                >
                  Open Slot Pool ({slotRequests.length})
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
