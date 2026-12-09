import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { Eye, EyeOff, ShieldAlert, KeyRound, User } from 'lucide-react';

export const Login = () => {
  const { login, error, isLoading } = useAuthStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const navigate = useNavigate();

  const appConfig = window.APP_CONFIG || {};
  const logoPath = appConfig.LOGO_PATH || '/logo.jpg';
  const appSuiteTitle = appConfig.APP_SUITE_TITLE || 'Shop Financial Management';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const success = await login(username, password);
    if (success) {
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-dark-bg grid-bg flex flex-col justify-center items-center p-4 animate-fade-in">
      <div className="w-full max-w-md bg-glass border border-white/10 rounded-3xl shadow-2xl p-8 relative overflow-hidden">
        {/* Glow decoration */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-brand-primary to-emerald-500 rounded-full shadow-[0_0_20px_rgba(34,197,94,0.8)]"></div>

        {/* Title */}
        <div className="text-center mb-8">
          <img 
            src={logoPath} 
            alt="Shop Logo" 
            className="w-14 h-14 rounded-2xl object-cover shadow-lg shadow-green-500/20 border border-white/10 mx-auto mb-3" 
          />
          <h2 className="text-2xl font-bold font-heading text-white tracking-tight">{appSuiteTitle}</h2>
          <p className="text-xs text-gray-400 mt-1">Sign in to manage transactions, staff, &amp; salaries</p>
        </div>

        {/* Error notification */}
        {error && (
          <div className="mb-5 px-4 py-3 rounded-xl bg-rose-500/10 border border-brand-danger/20 text-rose-400 text-xs flex items-center gap-2.5 animate-fade-in">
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
                placeholder="Enter username"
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
          </div>

          <button 
            type="submit" 
            disabled={isLoading || !username.trim() || !password}
            className="w-full py-2.5 bg-gradient-to-r from-brand-primary to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl text-xs font-bold font-heading shadow-lg shadow-green-500/25 transition-all duration-300 transform active:scale-98 disabled:opacity-45 disabled:cursor-not-allowed mt-4 flex items-center justify-center"
          >
            {isLoading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};
export default Login;
