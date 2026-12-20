import React from 'react';
import {
  Users,
  Search,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Download,
  Smartphone,
  Globe,
  RefreshCw,
  Activity,
  CheckCircle2,
  Clock,
  Flame,
  BookmarkCheck,
  CreditCard,
} from 'lucide-react';

function formatRelativeTime(iso) {
  if (!iso) return 'No recent activity';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return 'No recent activity';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return `${days}d ago`;
  return new Date(ms).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatActionLabel(action = '') {
  const clean = String(action || '').trim();
  if (!clean) return '';
  return clean.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function RegisteredUsersTab({
  allUsers = [],
  filteredRegisteredUsers = [],
  userSearchTerm,
  setUserSearchTerm,
  userPlatformFilter = 'All',
  setUserPlatformFilter,
  loadingUsers = false,
  refreshUsers,
  setSelectedStudent,
  setDocsModalOpen,
  toggleUserRole,
  deleteRegisteredUser,
  exportUsersToCSV,
}) {
  const totalUsers = allUsers.length;
  const mobileUsersCount = allUsers.filter((u) => u.sourceType === 'app' || u.sourceType === 'both').length;
  const webUsersCount = allUsers.filter((u) => u.sourceType === 'web' || u.sourceType === 'both').length;
  const activeLast7dCount = allUsers.filter((u) => {
    const ms = Date.parse(u.lastActiveAt || '');
    return !Number.isNaN(ms) && Date.now() - ms <= 7 * 86400 * 1000;
  }).length;

  const filterTabs = [
    { key: 'All', label: 'All Users', count: totalUsers },
    { key: 'app', label: 'Mobile App', count: mobileUsersCount },
    { key: 'web', label: 'Website', count: webUsersCount },
    {
      key: 'both',
      label: 'Web + App',
      count: allUsers.filter((u) => u.sourceType === 'both').length,
    },
    {
      key: 'incomplete',
      label: 'Incomplete Profile',
      count: allUsers.filter((u) => !u.isProfileComplete).length,
    },
  ];

  return (
    <div className="animate-in fade-in duration-300 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 flex items-center gap-3">
            <Users className="text-emerald-600" size={30} /> Web &amp; App Users
          </h1>
          <p className="text-gray-500 font-medium mt-1 text-sm">
            Unified real-time directory across Mobile App, Website &amp; Activity Tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          <div className="relative flex-1 min-w-[220px] lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={17} />
            <input
              type="text"
              placeholder="Search name, phone, email, device..."
              value={userSearchTerm}
              onChange={(e) => setUserSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-emerald-500 outline-none bg-white"
            />
          </div>

          {typeof refreshUsers === 'function' && (
            <button
              onClick={refreshUsers}
              disabled={loadingUsers}
              className="flex items-center gap-2 bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-xl font-bold text-sm transition-colors disabled:opacity-60"
              title="Sync Firebase Auth, Firestore & MongoDB Activity"
            >
              <RefreshCw size={16} className={loadingUsers ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">{loadingUsers ? 'Syncing...' : 'Refresh'}</span>
            </button>
          )}

          <button
            onClick={exportUsersToCSV}
            className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-colors shadow-sm active:scale-95 shrink-0"
            title="Export Users & Activity CSV"
          >
            <Download size={16} /> <span className="hidden sm:inline">Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Users size={22} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Total Users</p>
            <p className="text-2xl font-black text-gray-900">{totalUsers}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Smartphone size={22} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Mobile App</p>
            <p className="text-2xl font-black text-gray-900">{mobileUsersCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Globe size={22} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Website</p>
            <p className="text-2xl font-black text-gray-900">{webUsersCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Activity size={22} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Active (7 Days)</p>
            <p className="text-2xl font-black text-gray-900">{activeLast7dCount}</p>
          </div>
        </div>
      </div>

      {/* Platform Filter Chips */}
      {typeof setUserPlatformFilter === 'function' && (
        <div className="flex flex-wrap items-center gap-2">
          {filterTabs.map((tab) => {
            const active = userPlatformFilter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setUserPlatformFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all border ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-emerald-300'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[960px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100 text-[11px] uppercase tracking-wider text-gray-500 font-black">
              <th className="p-4">Student &amp; Platform</th>
              <th className="p-4">Contact</th>
              <th className="p-4">Qualification / Target</th>
              <th className="p-4">Activity &amp; Engagement</th>
              <th className="p-4 text-center">Vault Docs</th>
              <th className="p-4 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredRegisteredUsers.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-12 text-center text-gray-500 font-medium">
                  {loadingUsers ? 'Syncing users across Web, App & Auth...' : 'No users match the selected filter.'}
                </td>
              </tr>
            ) : (
              filteredRegisteredUsers.map((user) => {
                const docCount = user.documents ? Object.keys(user.documents).length : 0;
                const isApp = user.sourceType === 'app' || user.sourceType === 'both';
                const isWeb = user.sourceType === 'web' || user.sourceType === 'both';
                const hasValidAvatar =
                  typeof user.avatarUri === 'string' &&
                  (user.avatarUri.startsWith('https://') || user.avatarUri.startsWith('data:image/'));
                const deviceLabel =
                  Array.isArray(user.devices) && user.devices.length > 0
                    ? user.devices.map((d) => d.toUpperCase()).join(' + ')
                    : '';

                return (
                  <tr key={user.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        {hasValidAvatar ? (
                          <img
                            src={user.avatarUri}
                            alt={user.fullName || 'Student'}
                            className="w-10 h-10 rounded-full object-cover border border-emerald-200 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-black shrink-0">
                            {user.fullName?.charAt(0)?.toUpperCase() || 'S'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-gray-900 truncate max-w-[190px]">
                            {user.fullName || 'No Name'}
                          </p>
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                user.role === 'admin'
                                  ? 'bg-purple-100 text-purple-700'
                                  : 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {user.role || 'student'}
                            </span>
                            {isApp && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full">
                                <Smartphone size={10} /> App
                              </span>
                            )}
                            {isWeb && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-sky-50 text-sky-700 px-2 py-0.5 rounded-full">
                                <Globe size={10} /> Web
                              </span>
                            )}
                            {deviceLabel && (
                              <span className="text-[10px] font-semibold text-gray-400">
                                {deviceLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold text-gray-800">
                          {user.phone || <span className="text-amber-600 text-xs font-bold">Mobile Pending</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-gray-500 mt-0.5">
                        <span className="truncate max-w-[200px]">{user.email || 'No Email'}</span>
                        {user.emailVerified && (
                          <CheckCircle2 size={12} className="text-emerald-600 shrink-0" title="Email Verified" />
                        )}
                      </div>
                      <span className="inline-block mt-1 text-[10px] font-semibold text-gray-400 uppercase">
                        Via {user.signupMethod || 'email'}
                      </span>
                    </td>

                    <td className="p-4">
                      {user.qualification ? (
                        <span className="inline-block bg-blue-50 text-blue-700 text-xs font-bold px-3 py-1 rounded-lg max-w-[200px] truncate">
                          {user.qualification}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400 font-medium">Not set</span>
                      )}
                      {user.createdAt && (
                        <p className="text-[11px] text-gray-400 mt-1">
                          Joined {new Date(user.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}
                        </p>
                      )}
                    </td>

                    <td className="p-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                          <Clock size={12} className="text-emerald-600 shrink-0" />
                          <span>{formatRelativeTime(user.lastActiveAt)}</span>
                          {user.lastAction && (
                            <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-bold">
                              {formatActionLabel(user.lastAction)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 text-[11px] font-bold px-2 py-0.5 rounded-md">
                            <Activity size={10} /> {user.daysActive || 0}d active
                          </span>
                          {(user.currentStreak || 0) > 0 && (
                            <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 text-[11px] font-bold px-2 py-0.5 rounded-md">
                              <Flame size={10} /> {user.currentStreak}d streak
                            </span>
                          )}
                          {(user.formsFilledCount || 0) > 0 && (
                            <span className="bg-blue-50 text-blue-700 text-[11px] font-bold px-2 py-0.5 rounded-md">
                              {user.formsFilledCount} forms
                            </span>
                          )}
                          {(user.savedExamsCount || 0) + (user.savedResultsCount || 0) > 0 && (
                            <span className="inline-flex items-center gap-1 bg-purple-50 text-purple-700 text-[11px] font-bold px-2 py-0.5 rounded-md">
                              <BookmarkCheck size={10} /> {(user.savedExamsCount || 0) + (user.savedResultsCount || 0)} saved
                            </span>
                          )}
                          {(user.paidPaymentsCount || 0) > 0 && (
                            <span className="inline-flex items-center gap-1 bg-teal-50 text-teal-700 text-[11px] font-bold px-2 py-0.5 rounded-md">
                              <CreditCard size={10} /> {user.paidPaymentsCount} paid
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="p-4 text-center">
                      {docCount > 0 ? (
                        <button
                          onClick={() => {
                            setSelectedStudent({
                              ...user,
                              collectionName: user.sourceCollection || 'Users',
                            });
                            setDocsModalOpen(true);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                        >
                          <FileText size={14} /> View ({docCount})
                        </button>
                      ) : (
                        <span className="text-xs text-gray-400 font-medium">Empty</span>
                      )}
                    </td>

                    <td className="p-4">
                      <div className="flex justify-center gap-1.5">
                        <button
                          onClick={() => toggleUserRole(user.id, user.role)}
                          className="p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                          title={user.role === 'admin' ? 'Demote to Student' : 'Promote to Admin'}
                        >
                          {user.role === 'admin' ? <ShieldAlert size={18} /> : <ShieldCheck size={18} />}
                        </button>
                        <button
                          onClick={() => deleteRegisteredUser(user.id, user.fullName)}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete User Permanently"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
