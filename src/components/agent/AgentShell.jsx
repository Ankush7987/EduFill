import React, { useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Zap,
  CalendarDays,
  Layers,
  CheckCircle2,
  Search,
  Radio,
  Coffee,
  CheckCircle,
  PlusCircle,
  LogOut,
  Globe,
  MapPin,
  X,
  UserCheck,
} from 'lucide-react';

export default function AgentShell({
  activeTab,
  setActiveTab,
  agentData,
  isOnlineAgent,
  isLiveOnline,
  onToggleLive,
  onToggleBreak,
  onOpenWalkIn,
  onLogout,
  searchTerm,
  setSearchTerm,
  badges,
  actionNotice,
  clearNotice,
  children,
}) {
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navItems = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      badge: null,
    },
    ...(isOnlineAgent
      ? [
          {
            id: 'live',
            label: 'Live Desk',
            icon: Zap,
            badge: badges.liveOffers > 0 ? badges.liveOffers : null,
            badgeTone: 'bg-amber-500 text-white animate-pulse',
            liveDot: isLiveOnline,
          },
        ]
      : []),
    {
      id: 'slots',
      label: 'Slot Pool',
      icon: CalendarDays,
      badge: badges.openSlots > 0 ? badges.openSlots : null,
      badgeTone: 'bg-blue-600 text-white',
    },
    {
      id: 'active',
      label: 'Active Queue',
      icon: Layers,
      badge: badges.activeQueue > 0 ? badges.activeQueue : null,
      badgeTone: 'bg-emerald-600 text-white',
    },
    {
      id: 'history',
      label: 'Completed',
      icon: CheckCircle2,
      badge: badges.completed > 0 ? badges.completed : null,
      badgeTone: 'bg-slate-200 text-slate-700',
    },
  ];

  const handleSearchChange = (val) => {
    setSearchTerm(val);
    if (val.trim() && !['active', 'history'].includes(activeTab)) {
      setActiveTab('active');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-slate-900 flex flex-col lg:flex-row font-sans selection:bg-emerald-100">
      {/* Desktop Left Command Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0B1220] text-slate-200 border-r border-slate-800/80 sticky top-0 h-screen">
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm overflow-hidden shrink-0">
            <img src="/edufill-brand-logo.svg?v=2" alt="Edufills" className="h-6 w-auto object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-black text-lg text-white tracking-tight">
                Edu<span className="text-emerald-400">Fill</span>
              </span>
              <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Pro
              </span>
            </div>
            <p className="text-[11px] font-semibold text-slate-400 truncate">
              {isOnlineAgent ? 'Online Expert Desk' : agentData?.institute || 'Camp Workspace'}
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          <p className="px-3 pb-1.5 pt-1 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
            Workspace
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon size={17} className={active ? 'text-emerald-400 shrink-0' : 'text-slate-400 shrink-0'} />
                  <span className="truncate">{item.label}</span>
                  {item.liveDot && (
                    <span className="relative flex h-2 w-2 ml-0.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                  )}
                </span>
                {item.badge !== null && (
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${item.badgeTone}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Agent Identity Footer Card */}
        <div className="p-3.5 border-t border-white/10 space-y-2.5">
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-black flex items-center justify-center shrink-0">
              {(agentData?.name || 'E').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black text-white truncate">{agentData?.name || 'Agent'}</p>
              <p className="text-[10px] font-semibold text-slate-400 flex items-center gap-1 truncate mt-0.5">
                {isOnlineAgent ? (
                  <>
                    <Globe size={10} className="text-blue-400 shrink-0" /> Online Expert
                  </>
                ) : (
                  <>
                    <MapPin size={10} className="text-emerald-400 shrink-0" /> {agentData?.institute || 'Camp Desk'}
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 border border-white/5 transition-colors"
          >
            <LogOut size={14} /> Sign Out Terminal
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Command Bar */}
        <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            {/* Mobile brand + context */}
            <div className="flex items-center gap-2.5 lg:hidden min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center shrink-0">
                <UserCheck size={17} className="text-emerald-400" />
              </div>
              <div className="min-w-0">
                <p className="font-black text-sm text-slate-900 truncate leading-none">
                  {agentData?.name || 'Agent'}
                </p>
                <p className="text-[10px] font-bold text-slate-500 truncate mt-1">
                  {isOnlineAgent ? 'Online Expert' : agentData?.institute || 'Camp'}
                </p>
              </div>
            </div>

            {/* Global Command Search */}
            <div className="relative flex-1 max-w-md hidden sm:block">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search student, mobile, token, exam, or app no... (/)"
                className="w-full bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200/80 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 rounded-xl py-2 pl-10 pr-8 text-xs sm:text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Top Action Controls */}
            <div className="flex items-center gap-2 shrink-0">
              {isOnlineAgent ? (
                <button
                  type="button"
                  onClick={() => onToggleLive(!isLiveOnline)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition-all border ${
                    isLiveOnline
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800 shadow-sm'
                  }`}
                >
                  {isLiveOnline ? (
                    <>
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                      </span>
                      <span>Live Online</span>
                      <span className="text-[10px] text-emerald-600/80 hidden md:inline">• Switch Offline</span>
                    </>
                  ) : (
                    <>
                      <Radio size={14} />
                      <span>Go Live</span>
                    </>
                  )}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onToggleBreak}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black border transition-all ${
                      !agentData?.onBreak
                        ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                        : 'bg-emerald-600 text-white border-emerald-600'
                    }`}
                  >
                    {!agentData?.onBreak ? <Coffee size={14} /> : <CheckCircle size={14} />}
                    <span className="hidden sm:inline">{!agentData?.onBreak ? 'Break' : 'Resume'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenWalkIn}
                    className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-xl text-xs font-black shadow-sm transition-all active:scale-95"
                  >
                    <PlusCircle size={14} /> Walk-in
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onLogout}
                className="lg:hidden p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200"
                title="Sign Out"
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>

          {/* Mobile Tab Strip */}
          <div className="lg:hidden px-3 py-2 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto bg-white">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border transition-all ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  <Icon size={13} />
                  <span>{item.label}</span>
                  {item.badge !== null && (
                    <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-white/20">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {actionNotice && (
            <div className="bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-md font-bold text-xs sm:text-sm flex items-center justify-between gap-3 animate-in fade-in">
              <span className="flex items-center gap-2">
                <CheckCircle size={17} /> {actionNotice}
              </span>
              <button type="button" onClick={clearNotice} className="text-white/80 hover:text-white">
                <X size={15} />
              </button>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
