import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { Eye, EyeOff, ShieldAlert, KeyRound, User, Sparkles } from 'lucide-react';

export const Login = () => {
  const { login, error, isLoading } = useAuthStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    const success = login(username, password);
    if (success) {
      navigate('/');
    }
  };

  // Helper helper to autofill credentials for testing
  const autofill = (roleUser, rolePass) => {
    setUsername(roleUser);
    setPassword(rolePass);
  };

  return (
    <div className="min-h-screen bg-dark-bg grid-bg flex flex-col justify-center items-center p-4 animate-fade-in">
      <div className="w-full max-w-md bg-glass border border-white/10 rounded-3xl shadow-2xl p-8 relative overflow-hidden">
        {/* Glow decoration */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-brand-primary to-emerald-500 rounded-full shadow-[0_0_20px_rgba(34,197,94,0.8)]"></div>

        {/* Title */}
        <div className="text-center mb-8">
          <img 
            src="/logo.jpg" 
            alt="AK Logo" 
            className="w-14 h-14 rounded-2xl object-cover shadow-lg shadow-green-500/20 border border-white/10 mx-auto mb-3" 
          />
          <h2 className="text-2xl font-bold font-heading text-white tracking-tight">Shop Financial Management</h2>
          <p className="text-xs text-gray-400 mt-1">Log in to manage transactions, staff, & salaries</p>
        </div>

        {/* Error notification */}
        {error && (
          <div className="mb-5 px-4 py-3 rounded-xl bg-rose-500/10 border border-brand-danger/20 text-rose-400 text-xs flex items-center gap-2.5 animate-bounce">
            <ShieldAlert className="w-4 h-4 text-brand-danger shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">Username</label>
            <div className="relative">
              <input 
                type="text" 
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="owner"
                className="w-full text-xs bg-glass-input rounded-xl pl-9 pr-4 py-2.5"
              />
              <User className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">Password</label>
            <div className="relative">
              <input 
                type={showPassword ? 'text' : 'password'} 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full text-xs bg-glass-input rounded-xl pl-9 pr-10 py-2.5"
              />
              <KeyRound className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <button 
                type="button" 
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-gray-400 hover:text-white"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Remember Me */}
          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-gray-400 hover:text-gray-200">
              <input 
                type="checkbox" 
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-dark-border text-brand-primary focus:ring-brand-primary bg-slate-950"
              />
              <span>Remember me</span>
            </label>
            <span className="text-gray-500 cursor-help hover:text-brand-primary hover:underline">
              Forgot password?
            </span>
          </div>

          <button 
            type="submit" 
            disabled={isLoading}
            className="w-full py-2.5 bg-gradient-to-r from-brand-primary to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl text-xs font-bold font-heading shadow-lg shadow-green-500/25 transition-all duration-300 transform active:scale-98 disabled:opacity-50 mt-4 flex items-center justify-center"
          >
            {isLoading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        {/* Prototype Quick logins helper */}
        <div className="mt-8 border-t border-dark-border pt-6">
          <div className="flex items-center gap-1.5 text-brand-primary text-xs font-bold mb-3">
            <Sparkles className="w-4 h-4 animate-pulse" />
            <span>Prototype Quick Logs (Autofill)</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button 
              onClick={() => autofill('rahul', 'rahul1234')}
              className="px-2 py-1.5 bg-white/5 border border-dark-border hover:bg-white/10 text-[10px] font-semibold text-gray-300 rounded-lg text-center transition-colors"
            >
              Owner
            </button>
            <button 
              onClick={() => autofill('pooja', 'pooja1234')}
              className="px-2 py-1.5 bg-white/5 border border-dark-border hover:bg-white/10 text-[10px] font-semibold text-gray-300 rounded-lg text-center transition-colors"
            >
              Manager
            </button>
            <button 
              onClick={() => autofill('amit', 'amit1234')}
              className="px-2 py-1.5 bg-white/5 border border-dark-border hover:bg-white/10 text-[10px] font-semibold text-gray-300 rounded-lg text-center transition-colors"
            >
              Staff
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
export default Login;
