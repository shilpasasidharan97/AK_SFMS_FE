import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { Eye, EyeOff, ShieldAlert, KeyRound, User, ShieldCheck } from 'lucide-react';

export const Login = () => {
  const { login, currentUser, error, isLoading } = useAuthStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const navigate = useNavigate();

  const appConfig = window.APP_CONFIG || {};
  const logoPath = appConfig.LOGO_PATH || '/favicon.png';
  const appName = appConfig.APP_NAME || 'AK';
  const appSuiteTitle = appConfig.APP_SUITE_TITLE || 'AK Expense Management';

  useEffect(() => {
    document.title = `Sign In | ${appName}`;
  }, [appName]);

  useEffect(() => {
    if (currentUser) {
      navigate('/', { replace: true });
    }
  }, [currentUser, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    const success = await login(username, password, rememberMe);
    if (success) {
      navigate('/', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-dark-bg grid-bg flex flex-col justify-center items-center p-4 animate-fade-in">
      <div className="w-full max-w-md bg-glass border border-white/10 rounded-3xl shadow-2xl p-5 sm:p-8 relative overflow-hidden">
        {/* Top accent glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-52 h-1 bg-gradient-to-r from-brand-primary to-emerald-400 rounded-full shadow-[0_0_20px_rgba(34,197,94,0.8)]"></div>

        {/* Brand Logo & Heading */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl p-1 bg-gradient-to-tr from-brand-primary/30 to-emerald-500/10 border border-white/15 shadow-lg shadow-green-500/20 mx-auto mb-4">
            <img
              src={logoPath}
              alt={`${appName} Logo`}
              className="w-full h-full rounded-xl object-cover"
            />
          </div>
          <span className="inline-block text-[10px] font-bold uppercase tracking-[0.2em] text-brand-primary bg-brand-primary/10 border border-brand-primary/20 px-2.5 py-0.5 rounded-full mb-2">
            {appName}
          </span>
          <h1 className="text-xl sm:text-2xl font-bold font-heading text-white tracking-tight leading-snug">
            {appSuiteTitle}
          </h1>
          <p className="text-xs text-gray-400 mt-1.5">
            Sign in with your account credentials to continue
          </p>
        </div>

        {/* Error notification */}
        {error && (
          <div className="mb-5 px-4 py-3 rounded-xl bg-rose-500/10 border border-brand-danger/25 text-rose-400 text-xs flex items-center gap-2.5 animate-fade-in">
            <ShieldAlert className="w-4 h-4 text-brand-danger shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="block text-[11px] font-semibold text-gray-400 mb-1.5 uppercase tracking-wider"
            >
              Username
            </label>
            <div className="relative">
              <input
                id="login-username"
                type="text"
                required
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                className="w-full text-xs bg-glass-input rounded-xl pl-9 pr-4 py-2.5 text-white"
              />
              <User className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-[11px] font-semibold text-gray-400 mb-1.5 uppercase tracking-wider"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full text-xs bg-glass-input rounded-xl pl-9 pr-10 py-2.5 text-white"
              />
              <KeyRound className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-2.5 text-gray-400 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Remember Me */}
          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-gray-400 hover:text-gray-200 select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-dark-border text-brand-primary focus:ring-brand-primary bg-slate-950"
              />
              <span>Remember me on this device</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isLoading || !username.trim() || !password}
            className="w-full py-2.5 bg-gradient-to-r from-brand-primary to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl text-xs font-bold font-heading shadow-lg shadow-green-500/25 transition-all duration-300 transform active:scale-98 disabled:opacity-45 disabled:cursor-not-allowed mt-4 flex items-center justify-center"
          >
            {isLoading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        {/* Subtle footer */}
        <div className="mt-6 pt-4 border-t border-white/5 flex flex-wrap items-center justify-center gap-1.5 text-[10px] text-gray-500 text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-brand-primary/80" />
          <span>Protected session · Encrypted password verification</span>
        </div>
      </div>
    </div>
  );
};
export default Login;
