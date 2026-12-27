import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Calendar,
  Camera,
  ChevronDown,
  ClipboardCheck,
  FilePlus,
  FileText,
  GraduationCap,
  Headphones,
  HelpCircle,
  Home,
  UserRound,
  Maximize,
  Menu,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Tent,
  X,
  Zap,
  MapPin // 🚀 ADDED: MapPin icon for Offline Camp
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../../firebase';
import { getReadingTheme, subscribeReadingTheme, toggleReadingTheme } from '../../utils/theme';

export default function Header({ currentUser, onOpenFeedback }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authUser, setAuthUser] = useState(currentUser || null);
  const [readingTheme, setReadingTheme] = useState(() => getReadingTheme());

  useEffect(() => {
    return subscribeReadingTheme((nextTheme) => {
      setReadingTheme(nextTheme);
    });
  }, []);

  const isNightMode = readingTheme === 'night';
  const handleToggleReadingTheme = () => {
    const next = toggleReadingTheme();
    setReadingTheme(next);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setAuthUser(firebaseUser || null);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (currentUser) setAuthUser(currentUser);
  }, [currentUser]);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const studentName =
    authUser?.displayName?.split(' ')[0] ||
    authUser?.email?.split('@')[0] ||
    'Student';

  const authButtonText = authUser ? `Hi, ${studentName}` : 'Login/SignUp';

  const isActivePath = (path, exact = false) => {
    if (exact) return location.pathname === path;
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const isToolsActive = isActivePath('/tools');
  const isExpertActive = isActivePath('/live-connect');
  const isVaultActive = isActivePath('/vault');
  const isExamsActive = isActivePath('/exams') || isActivePath('/exam');
  const isResultsActive = isActivePath('/results') || isActivePath('/result');

  return (
    <>
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[110] lg:hidden">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={closeMobileMenu} />
          <aside
            aria-label="Mobile navigation"
            className="absolute right-0 top-0 h-full w-[88%] max-w-sm bg-white shadow-2xl p-5 pb-8 overflow-y-auto flex flex-col"
          >
            <div className="flex items-center justify-between mb-5 pb-4 border-b border-gray-100">
              <Link to="/" onClick={closeMobileMenu} className="flex items-center gap-2.5">
                <img src="/edufill-brand-logo.svg?v=2" alt="Edufill / Edufills Logo" title="Edufill — Edufills Student Portal" width="36" height="36" className="h-9 w-auto" />
                <span className="text-xl font-black text-gray-900">
                  Edu<span className="text-emerald-600">fills</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={closeMobileMenu}
                className="w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-blue-50 border border-emerald-100 p-3.5 mb-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-black text-emerald-700 uppercase tracking-widest mb-0.5">Eye-Care Reading Mode</p>
                <p className="text-xs font-bold text-gray-800 leading-snug">
                  {isNightMode ? 'Night Comfort Active' : 'Calm Soft Day Active'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleReadingTheme}
                aria-label={isNightMode ? 'Switch to Calm Day mode' : 'Switch to Night Comfort mode'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-black text-gray-800 shadow-sm shrink-0"
              >
                {isNightMode ? <Sun size={14} className="text-amber-500" /> : <Moon size={14} className="text-indigo-500" />}
                <span>{isNightMode ? 'Day' : 'Night'}</span>
              </button>
            </div>

            <p className="px-1 text-[11px] font-black uppercase tracking-widest text-gray-400 mb-2">Explore</p>
            <div className="space-y-1.5 mb-5">
              <MobileNavLink to="/" active={isActivePath('/', true)} onClick={closeMobileMenu} icon={<Home size={18} />} label="Home" />
              <MobileNavLink to="/live-connect" active={isExpertActive} onClick={closeMobileMenu} icon={<Headphones size={18} />} label="Live Form Expert" />
              <MobileNavLink to="/exams" active={isExamsActive} onClick={closeMobileMenu} icon={<Sparkles size={18} />} label="Latest Exams & Jobs" />
              <MobileNavLink to="/results" active={isResultsActive} onClick={closeMobileMenu} icon={<Award size={18} />} label="Latest Exam Results" />
              <MobileNavLink to="/college-predictor" active={isActivePath('/college-predictor')} onClick={closeMobileMenu} icon={<GraduationCap size={18} />} label="College Predictor" />
              <MobileNavLink to="/mock-test" active={isActivePath('/mock-test')} onClick={closeMobileMenu} icon={<ClipboardCheck size={18} />} label="Live PYQ Mock Tests" />
              <MobileNavLink to="/book-slot" active={isActivePath('/book-slot')} onClick={closeMobileMenu} icon={<Calendar size={18} />} label="Book Your Slot" />
              <MobileNavLink to="/offline-camp" active={isActivePath('/offline-camp')} onClick={closeMobileMenu} icon={<MapPin size={18} />} label="Offline Camp" />
              <MobileNavLink to="/campus-drive" active={isActivePath('/campus-drive')} onClick={closeMobileMenu} icon={<Tent size={18} />} label="Campus Drive (Institutes)" />
              <MobileNavLink to="/blogs" active={isActivePath('/blogs') || isActivePath('/blog')} onClick={closeMobileMenu} icon={<FileText size={18} />} label="Blogs & Guides" />
            </div>

            <p className="px-1 text-[11px] font-black uppercase tracking-widest text-gray-400 mb-2">Free Student Tools</p>
            <div className="grid grid-cols-2 gap-2 mb-5">
              <Link to="/tools" onClick={closeMobileMenu} className="col-span-2 flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 text-xs font-black text-emerald-800">
                <span className="flex items-center gap-2"><Zap size={15} /> All Document Tools</span>
                <span>Open →</span>
              </Link>
              <Link to="/tools/photo-date" onClick={closeMobileMenu} className="flex items-center gap-2 p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs font-bold text-gray-700">
                <Camera size={15} className="text-blue-600 shrink-0" /> Photo &amp; Date
              </Link>
              <Link to="/tools/resizer" onClick={closeMobileMenu} className="flex items-center gap-2 p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs font-bold text-gray-700">
                <Maximize size={15} className="text-emerald-600 shrink-0" /> Photo Resizer
              </Link>
              <Link to="/tools/pdf-maker" onClick={closeMobileMenu} className="flex items-center gap-2 p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs font-bold text-gray-700">
                <FilePlus size={15} className="text-rose-600 shrink-0" /> Image to PDF
              </Link>
              <Link to="/tools/pdf-compressor" onClick={closeMobileMenu} className="flex items-center gap-2 p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs font-bold text-gray-700">
                <FileText size={15} className="text-amber-600 shrink-0" /> PDF Compress
              </Link>
            </div>

            <div className="space-y-1.5 mb-5">
              <a href="https://wa.me/919752519051" target="_blank" rel="noreferrer" className="flex items-center gap-3 p-3.5 rounded-2xl bg-gray-50 font-bold text-sm text-gray-700">
                <HelpCircle size={18} className="text-emerald-600" /> WhatsApp Support
              </a>
              <MobileNavLink
                to="/feedback"
                active={isActivePath('/feedback')}
                onClick={closeMobileMenu}
                icon={<MessageSquare size={18} />}
                label="Feedback"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                closeMobileMenu();
                navigate('/vault');
              }}
              className={`mt-auto w-full text-sm font-black py-3.5 px-6 rounded-2xl flex items-center justify-center gap-2 shadow-md transition-colors ${
                isVaultActive
                  ? 'bg-emerald-50 text-emerald-700 border-2 border-emerald-500'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
              }`}
            >
              {authUser ? <ShieldCheck size={16} /> : <UserRound size={16} />}
              {authButtonText}
            </button>
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xl border-b border-gray-100 shadow-sm">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-4 md:px-8 py-2.5 sm:py-3 flex justify-between items-center gap-3">
          <Link to="/" className="flex items-center gap-2 sm:gap-3 shrink-0">
            <img src="/edufill-brand-logo.svg?v=2" alt="Edufill / Edufills Official Logo" title="Edufill — Edufills Online Form Portal" width="40" height="40" className="h-9 sm:h-10 w-auto object-contain" />
            <span className="text-xl sm:text-2xl font-black tracking-tight text-gray-900">
              Edu<span className="text-emerald-600">fills</span>
            </span>
          </Link>

          <nav className="hidden lg:flex items-center bg-white rounded-full border border-gray-100 shadow-sm px-3 py-2 gap-1">
            <ActiveNavLink to="/blogs" active={isActivePath('/blogs')} icon={<BookOpen size={16} />} label="Blogs" />

            <ActiveNavLink
              to="/exams"
              active={isActivePath('/exams') || isActivePath('/exam')}
              icon={<Sparkles size={16} />}
              label="Latest Exams"
              badge="New"
            />

            <ActiveNavLink
              to="/results"
              active={isResultsActive}
              icon={<Award size={16} />}
              label="Results"
              badge="Live"
            />

            {/* 🚀 ADDED: Offline Camp Link for Desktop Nav */}
            <ActiveNavLink 
              to="/offline-camp" 
              active={isActivePath('/offline-camp')} 
              icon={<MapPin size={16} />} 
              label="Offline Camp" 
            />

            <div className="relative group">
              <Link
                to="/tools"
                className={`relative px-4 py-2 rounded-full flex items-center gap-2 text-sm font-bold transition-colors ${
                  isToolsActive
                    ? 'bg-emerald-50 text-emerald-700 shadow-sm'
                    : 'text-gray-700 hover:bg-gray-50 hover:text-emerald-600'
                }`}
              >
                <Zap size={16} className={isToolsActive ? 'text-emerald-600' : 'text-amber-500'} /> Tools
                <ChevronDown size={14} className="group-hover:rotate-180 transition-transform" />
                {isToolsActive && <span className="absolute -bottom-2 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-emerald-500" />}
              </Link>

              <div className="absolute top-full left-0 mt-3 w-72 bg-white rounded-2xl shadow-xl border border-gray-100 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 origin-top-left scale-95 group-hover:scale-100 z-50 overflow-hidden">
                <div className="p-2 flex flex-col">
                  <ToolLink to="/tools/photo-date" icon={<Camera size={18} />} title="Name & Date Generator" desc="Auto white strip & text" color="blue" />
                  <ToolLink to="/tools/resizer" icon={<Maximize size={18} />} title="Photo & Sign Resizer" desc="Compress to exact KB" color="emerald" />
                  <ToolLink to="/tools/pdf-maker" icon={<FileText size={18} />} title="Image to PDF Maker" desc="Merge & compress" color="rose" />
                </div>
              </div>
            </div>
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            <button
              type="button"
              onClick={handleToggleReadingTheme}
              title={isNightMode ? 'Switch to Calm Day Mode' : 'Switch to Night Comfort Mode'}
              aria-label={isNightMode ? 'Switch to Calm Day Mode' : 'Switch to Night Comfort Mode'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-black text-gray-700 transition-colors"
            >
              {isNightMode ? <Sun size={14} className="text-amber-500" /> : <Moon size={14} className="text-indigo-500" />}
              <span>{isNightMode ? 'Day' : 'Night'}</span>
            </button>
            <a href="https://wa.me/919752519051" target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm font-bold text-gray-700 hover:text-emerald-600 transition-colors">
              <HelpCircle size={16} className="text-gray-500" /> Support
            </a>
            <ActiveTextLink to="/feedback" active={isActivePath('/feedback')} icon={<MessageSquare size={16} />} label="Feedback" />
            <button
              onClick={() => navigate('/vault')}
              className={`text-sm font-black py-2.5 px-5 rounded-full shadow-sm transition-colors flex items-center gap-2 border ${
                isVaultActive
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-500 ring-2 ring-emerald-100'
                  : authUser
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-emerald-600/20'
              }`}
            >
              {authUser ? <ShieldCheck size={15} /> : <UserRound size={15} />}
              {authButtonText}
            </button>
          </div>

          <div className="lg:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleReadingTheme}
              aria-label={isNightMode ? 'Switch to Calm Day Mode' : 'Switch to Night Comfort Mode'}
              className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center bg-white text-gray-700 shadow-sm"
            >
              {isNightMode ? <Sun size={17} className="text-amber-500" /> : <Moon size={17} className="text-indigo-500" />}
            </button>
            <button onClick={() => setMobileMenuOpen(true)} className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center bg-white shadow-sm" aria-label="Open menu">
              <Menu size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom quick actions for student-first UX */}
      <nav aria-label="Mobile quick actions" className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white/95 backdrop-blur-xl border-t border-gray-200/80 px-2 py-1.5 pb-[calc(0.4rem+env(safe-area-inset-bottom))] shadow-[0_-8px_25px_rgba(15,23,42,0.08)]">
        <div className="grid grid-cols-5 gap-1.5 max-w-lg mx-auto">
          <BottomTab to="/" active={isActivePath('/', true)} icon={<Home size={16} />} label="Home" />
          <BottomTab to="/exams" active={isExamsActive} icon={<Sparkles size={16} />} label="Exams" />
          <button
            type="button"
            onClick={() => navigate('/live-connect')}
            className={`rounded-xl py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-black shadow-md transition-all active:scale-95 ${
              isExpertActive
                ? 'bg-emerald-50 text-emerald-700 border-2 border-emerald-500'
                : 'bg-emerald-600 text-white'
            }`}
          >
            <Headphones size={16} />
            Expert
          </button>
          <BottomTab to="/tools" active={isToolsActive} icon={<Zap size={16} />} label="Tools" />
          <BottomTab to="/vault" active={isVaultActive} icon={<ShieldCheck size={16} />} label="Vault" />
        </div>
      </nav>
    </>
  );
}

function MobileNavLink({ to, onClick, icon, label, active = false }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={`relative flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold transition-colors ${
        active
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          : 'bg-gray-50/90 text-gray-700 border border-transparent hover:bg-gray-100'
      }`}
    >
      <span className={active ? 'text-emerald-600' : 'text-gray-500'}>{icon}</span>
      <span className="truncate">{label}</span>
      {active && <span className="ml-auto h-2 w-2 rounded-full bg-emerald-500 shrink-0" />}
    </Link>
  );
}

function BottomTab({ to, icon, label, active = false }) {
  return (
    <Link
      to={to}
      className={`rounded-xl py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-black border transition-all active:scale-95 ${
        active
          ? 'bg-emerald-50 text-emerald-700 border-emerald-500 shadow-sm'
          : 'bg-gray-50/70 text-gray-700 border-transparent hover:bg-gray-100'
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
    </Link>
  );
}

function ActiveNavLink({ to, active, icon, label, badge }) {
  return (
    <Link
      to={to}
      className={`relative px-4 py-2 rounded-full flex items-center gap-2 text-sm font-bold transition-colors ${
        active
          ? 'bg-emerald-50 text-emerald-700 shadow-sm'
          : 'text-gray-700 hover:bg-gray-50 hover:text-emerald-600'
      }`}
    >
      <span className={active ? 'text-emerald-600' : 'text-emerald-500'}>{icon}</span>
      {label}
      {badge && (
        <span className="bg-emerald-100 text-emerald-700 border border-emerald-200 text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full">
          {badge}
        </span>
      )}
      {active && <span className="absolute -bottom-2 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-emerald-500" />}
    </Link>
  );
}

function ActiveTextLink({ to, active, icon, label }) {
  return (
    <Link
      to={to}
      className={`relative flex items-center gap-2 text-sm font-bold transition-colors ${
        active ? 'text-emerald-700' : 'text-gray-700 hover:text-emerald-600'
      }`}
    >
      <span className={active ? 'text-emerald-600' : 'text-gray-500'}>{icon}</span>
      {label}
      {active && <span className="absolute -bottom-2 left-0 h-1 w-full rounded-full bg-emerald-500" />}
    </Link>
  );
}

function ToolLink({ to, icon, title, desc, color }) {
  const colorClass = {
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600',
  }[color];

  return (
    <Link to={to} className="flex items-start gap-3 p-3 hover:bg-gray-50 rounded-xl transition-colors">
      <div className={`${colorClass} p-2.5 rounded-xl shrink-0`}>{icon}</div>
      <div>
        <p className="text-sm font-black text-gray-900">{title}</p>
        <p className="text-xs font-medium text-gray-500 mt-0.5">{desc}</p>
      </div>
    </Link>
  );
}