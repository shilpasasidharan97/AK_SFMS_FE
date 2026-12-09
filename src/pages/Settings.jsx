import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useFinanceStore } from '../store/financeStore';
import { useStaffStore } from '../store/staffStore';
import { EntryFormModal } from '../components/EntryFormModal';
import { UserPlus, Plus, ShieldCheck, Settings as SettingsIcon, Layers, ScrollText, UserCog, Trash2 } from 'lucide-react';

export const Settings = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { users, createUser, updateUserStatus } = useAuthStore();
  const { categories, addCategory, deleteCategory, auditLogs, fetchAuditLogs, setToast } = useFinanceStore();
  const { designations } = useStaffStore();

  const [isUserOpen, setIsUserOpen] = useState(false);
  const [isCatOpen, setIsCatOpen] = useState(false);

  // User form states
  const [uName, setUName] = useState('');
  const [uUsername, setUUsername] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uDesignation, setUDesignation] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  // Category form states
  const [catName, setCatName] = useState('');
  const [catIsFixed, setCatIsFixed] = useState(false);
  const [catAmount, setCatAmount] = useState('');

  const isOwner = currentUser?.role === 'OWNER';
  const activeDesignations = designations.filter(d => d.is_active);

  useEffect(() => {
    if (isOwner) {
      fetchAuditLogs();
    }
  }, [isOwner, fetchAuditLogs]);

  if (!isOwner) {
    return (
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Settings & Logs</h1>
          <p className="text-xs text-gray-400 mt-1">Manage personal options, view session history, and customize your dashboard.</p>
        </div>

        {/* Coming Soon Showcase */}
        <div className="bg-glass border border-dark-border rounded-3xl p-5 sm:p-8 shadow-2xl text-center space-y-6 max-w-2xl mx-auto mt-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-brand-primary/20 to-brand-primary/5 flex items-center justify-center font-bold text-brand-primary text-2xl mx-auto border border-brand-primary/20 shadow-lg animate-pulse">
            <SettingsIcon className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-bold font-heading text-white">Settings & Logs Coming Soon</h2>
            <p className="text-xs text-gray-400 max-w-md mx-auto leading-relaxed">
              We are working on bringing customization controls, session logs, and personal settings to Manager and Staff accounts. Stay tuned!
            </p>
          </div>

          {/* Planned Features grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-dark-border text-left">
            <div className="p-4 bg-white/2 border border-white/5 rounded-2xl space-y-1">
              <div className="flex items-center gap-2 font-bold text-xs text-white">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                <span>Profile Customization</span>
              </div>
              <p className="text-[10px] text-gray-400 leading-normal">Update your screen name, profile picture avatar, and contact details directly.</p>
            </div>

            <div className="p-4 bg-white/2 border border-white/5 rounded-2xl space-y-1">
              <div className="flex items-center gap-2 font-bold text-xs text-white">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                <span>Theme & Styling Options</span>
              </div>
              <p className="text-[10px] text-gray-400 leading-normal">Switch between various dark/light modes and custom system accent colors.</p>
            </div>

            <div className="p-4 bg-white/2 border border-white/5 rounded-2xl space-y-1">
              <div className="flex items-center gap-2 font-bold text-xs text-white">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                <span>Notification Preferences</span>
              </div>
              <p className="text-[10px] text-gray-400 leading-normal">Choose which calendar events, note board changes, and tasks trigger email alerts.</p>
            </div>

            <div className="p-4 bg-white/2 border border-white/5 rounded-2xl space-y-1">
              <div className="flex items-center gap-2 font-bold text-xs text-white">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                <span>Active Login Session Logs</span>
              </div>
              <p className="text-[10px] text-gray-400 leading-normal">Review your login history timestamps and IP locations to secure your account.</p>
            </div>
          </div>

          <div className="text-[8px] text-gray-500 font-medium uppercase tracking-wider pt-2">
            Consolidated security encryption enabled
          </div>
        </div>
      </div>
    );
  }

  const isUserFormValid = Boolean(
    uName.trim() &&
    uUsername.trim() &&
    uDesignation
  );

  const isCategoryFormValid = Boolean(
    catName.trim() &&
    (!catIsFixed || (String(catAmount).trim() !== '' && Number(catAmount) > 0))
  );

  const handleUserSubmit = async (e) => {
    e.preventDefault();
    if (!isUserFormValid || isCreatingUser) return;
    setIsCreatingUser(true);
    const res = await createUser({
      name: uName,
      username: uUsername,
      email: uEmail,
      designation: uDesignation,
      password: uPassword,
    });
    setIsCreatingUser(false);

    if (res.ok) {
      await fetchAuditLogs();
      setToast({
        type: 'success',
        message: `Account @${res.data.username} (${res.data.designation_name}) created successfully`,
      });
      setIsUserOpen(false);
      setUName('');
      setUUsername('');
      setUEmail('');
      setUDesignation('');
      setUPassword('');
    } else {
      setToast({ type: 'error', message: res.error || 'Failed to create user account' });
    }
  };

  const handleToggleUserStatus = async (userObj) => {
    const res = await updateUserStatus(userObj.id, !userObj.is_active);
    if (res.ok) {
      await fetchAuditLogs();
      setToast({
        type: 'success',
        message: `${!userObj.is_active ? 'Activated' : 'Deactivated'} @${userObj.username}`,
      });
    } else {
      setToast({ type: 'error', message: res.error || 'Failed to update account status' });
    }
  };

  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    await addCategory(catName, catIsFixed, Number(catAmount || 0), currentUser);
    await fetchAuditLogs();
    setIsCatOpen(false);
    setCatName('');
    setCatIsFixed(false);
    setCatAmount('');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold font-heading text-white">System Administration</h1>
        <p className="text-xs text-gray-400 mt-1">Configure expense types, manage user logins, and inspect security audit directories.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Columns: Admin Actions */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* User management card */}
          <div className="bg-glass border border-dark-border rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dark-border pb-2">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <UserCog className="w-4 h-4 text-brand-primary" />
                <span>Authorized User Logins</span>
              </h3>
              <button 
                onClick={() => setIsUserOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-primary/10 border border-brand-primary/20 hover:border-brand-primary/40 rounded-xl text-[10px] font-bold text-brand-primary transition-all duration-200"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create User</span>
              </button>
            </div>

            <div className="space-y-3 max-h-60 overflow-y-auto">
              {users.map(u => {
                const isTargetOwner = u.role === 'OWNER';
                const canToggle = u.id !== currentUser.id && (!isTargetOwner || currentUser.is_superuser);
                return (
                  <div key={u.id} className="p-3.5 bg-white/2 border border-white/5 rounded-2xl flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-xs text-white">
                          {u.name || u.username}{' '}
                          <span className="text-[10px] text-gray-400 font-normal">(@{u.username || 'no-username'})</span>
                        </span>
                        <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full ${
                          isTargetOwner
                            ? 'text-amber-400 bg-amber-500/10'
                            : 'text-brand-primary bg-brand-primary/10'
                        }`}>
                          {u.designation_name || u.role}
                        </span>
                      </div>
                      {u.email && <span className="text-[10px] text-gray-400 block font-sans">{u.email}</span>}
                    </div>
                    
                    {/* Activate/Deactivate actions */}
                    {u.id === currentUser.id ? (
                      <span className="text-[9px] text-brand-success font-bold font-sans uppercase pr-2">Your Account</span>
                    ) : canToggle ? (
                      <button 
                        onClick={() => handleToggleUserStatus(u)}
                        className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                          u.is_active 
                            ? 'bg-rose-500/10 border border-brand-danger/25 text-rose-400 hover:bg-rose-500/15' 
                            : 'bg-emerald-500/10 border border-brand-success/25 text-emerald-400 hover:bg-emerald-500/15'
                        }`}
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    ) : (
                      <span className="text-[9px] text-gray-500 font-semibold uppercase pr-2">Super Admin Managed</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Expense categories configuration */}
          <div className="bg-glass border border-dark-border rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dark-border pb-2">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-brand-primary" />
                <span>Expense Category Codes</span>
              </h3>
              <button 
                onClick={() => setIsCatOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-primary/10 border border-brand-primary/20 hover:border-brand-primary/40 rounded-xl text-[10px] font-bold text-brand-primary transition-all duration-200"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Category</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-60 overflow-y-auto">
              {categories.map(c => (
                <div key={c.id} className="p-3 bg-white/2 border border-white/5 rounded-xl flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-white">{c.name}</span>
                      {c.show_in_quick_expense && (
                        <span className="text-[8px] text-brand-primary bg-brand-primary/10 px-1.5 py-0.5 rounded font-bold uppercase">
                          Quick List
                        </span>
                      )}
                    </div>
                    <span className="text-[9px] text-gray-500">
                      {c.is_fixed ? `Fixed: ₹${Number(c.fixed_amount || 0).toLocaleString()}/mo` : 'Variable Flow'}
                    </span>
                  </div>
                  {/* Lock system categories configured in Django Super Admin */}
                  {c.is_system ? (
                    <span className="text-[8px] text-gray-500 font-bold uppercase bg-white/5 px-1.5 py-0.5 rounded">System Locked</span>
                  ) : (
                    <button 
                      onClick={async () => {
                        await deleteCategory(c.id, currentUser);
                        await fetchAuditLogs();
                      }}
                      className="p-1 text-gray-400 hover:text-brand-danger transition-colors"
                      title="Remove category"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Live Audit Logs */}
        <div className="bg-glass border border-dark-border rounded-3xl p-4 sm:p-5 shadow-xl flex flex-col justify-between lg:h-[65vh]">
          <div className="flex-1 min-h-0 flex flex-col">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2 border-b border-dark-border pb-2 mb-4 shrink-0">
              <ScrollText className="w-4 h-4 text-brand-success" />
              <span>Live Audit Trail Logs</span>
            </h3>

            <div className="space-y-3 overflow-y-auto flex-1 min-h-0 max-h-[380px] lg:max-h-none pr-1 scrollbar-thin">
              {auditLogs.length > 0 ? (
                auditLogs.map(log => (
                  <div key={log.id} className="p-2.5 bg-white/2 border border-white/5 rounded-xl text-[10px] space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-bold text-white flex items-center gap-1">
                        <span>{log.user_name}</span>
                        <span className="text-[8px] text-brand-primary bg-brand-primary/10 px-1 py-0.2 rounded font-sans uppercase font-bold">{log.user_role}</span>
                      </span>
                      <span className="text-[8px] text-gray-500 font-sans">{new Date(log.timestamp).toLocaleString()}</span>
                    </div>
                    <p className="text-gray-400 leading-normal">{log.action}</p>
                    <span className="text-[8px] text-gray-600 font-sans font-semibold uppercase">
                      {log.model_name}{log.object_id ? ` (ID: ${String(log.object_id).split('-')[0]})` : ''}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-center py-16 text-gray-500 text-xs">No entries generated. Logins or modifications populate this trail.</div>
              )}
            </div>
          </div>
          
          <div className="border-t border-dark-border pt-2 text-[8px] text-gray-500 font-medium text-center uppercase tracking-wider">
            Synced with live database ({auditLogs.length} events)
          </div>
        </div>
      </div>

      {/* User creation Modal */}
      <EntryFormModal 
        isOpen={isUserOpen}
        onClose={() => setIsUserOpen(false)}
        title="Create Login Account"
      >
        <form onSubmit={handleUserSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Full Name *</label>
            <input 
              type="text" 
              required
              value={uName}
              onChange={(e) => setUName(e.target.value)}
              placeholder="e.g. Shilpa Sasidharan"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Username *</label>
            <input 
              type="text" 
              required
              value={uUsername}
              onChange={(e) => setUUsername(e.target.value)}
              placeholder="Enter login username"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Designation (Role) *</label>
            <select 
              required
              value={uDesignation}
              onChange={(e) => setUDesignation(e.target.value)}
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
            >
              <option value="" disabled>
                {activeDesignations.length === 0 ? 'No designations configured' : 'Select designation...'}
              </option>
              {activeDesignations.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.default_role})
                </option>
              ))}
            </select>
            <p className="text-[10px] text-gray-500 mt-1">
              Access level is assigned automatically from the selected designation. Owners are registered by Super Admin.
            </p>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Email Address (Optional)</label>
            <input 
              type="email" 
              value={uEmail}
              onChange={(e) => setUEmail(e.target.value)}
              placeholder="Optional email address"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Custom Password (Optional)</label>
            <input 
              type="password" 
              value={uPassword}
              onChange={(e) => setUPassword(e.target.value)}
              placeholder="Leave blank for auto-generated password"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
            />
          </div>

          <div className="p-3.5 bg-brand-primary/10 border border-brand-primary/20 text-brand-primary text-[10px] rounded-xl flex gap-2">
            <ShieldCheck className="w-4.5 h-4.5 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block uppercase leading-none mb-1">Auto-Generated Password Policy</span>
              <span>
                If left blank, initial password is set to <span className="font-bold underline">first name (lowercase) + 12345</span> (e.g. Shilpa Sasidharan → <span className="font-mono font-bold">shilpa12345</span>). Only an irreversible hash is stored — plain passwords are never saved in the database.
              </span>
            </div>
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-5">
            <button 
              type="button"
              onClick={() => setIsUserOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={!isUserFormValid || isCreatingUser}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isCreatingUser ? 'Creating...' : 'Create Staff Account'}
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Category Creation Modal */}
      <EntryFormModal 
        isOpen={isCatOpen}
        onClose={() => setIsCatOpen(false)}
        title="Add Expense Category Code"
      >
        <form onSubmit={handleCategorySubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Category Name</label>
            <input 
              type="text" 
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Rent, Snacks, Maintenance..."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
            />
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-gray-400 font-medium">Fixed Monthly Category?</span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" 
                checked={catIsFixed}
                onChange={(e) => setCatIsFixed(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-900 border border-white/10 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-gray-400 after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-brand-primary peer-checked:after:bg-white"></div>
            </label>
          </div>

          {catIsFixed && (
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Fixed Monthly Amount (₹)</label>
              <input 
                type="number" 
                required
                min="1"
                value={catAmount}
                onChange={(e) => setCatAmount(e.target.value)}
                placeholder="20000"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          )}

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-5">
            <button 
              type="button"
              onClick={() => setIsCatOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={!isCategoryFormValid}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              Save Category Code
            </button>
          </div>
        </form>
      </EntryFormModal>
    </div>
  );
};
export default Settings;
