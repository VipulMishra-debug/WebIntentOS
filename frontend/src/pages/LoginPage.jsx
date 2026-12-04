import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { motion } from 'framer-motion';
import { Compass, ShieldCheck, ArrowRight, KeyRound, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const DEMO_ACCOUNTS = [
  {
    role: 'ANALYST',
    label: 'Senior Analyst (Recommended)',
    email: 'analyst@intenthub.ai',
    pass: 'Analyst@123',
    desc: 'Compare products, investigate payments, generate & export reports',
    badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  {
    role: 'VIEWER',
    label: 'Read-Only Viewer',
    email: 'viewer@intenthub.ai',
    pass: 'Viewer@123',
    desc: 'View records & test IntentGuard RBAC denial on restricted actions',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  {
    role: 'ADMIN',
    label: 'Platform Security Admin',
    email: 'admin@intenthub.ai',
    pass: 'Admin@123',
    desc: 'Full management, approval gate execution, user RBAC & security center',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
];

export default function LoginPage() {
  const { login, register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      email: 'analyst@intenthub.ai',
      password: 'Analyst@123',
      department: 'Revenue & Risk Intelligence',
    },
  });

  const onSubmit = async (values) => {
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(values.email, values.password);
      } else {
        await registerAccount(values);
      }
      navigate('/');
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (acct) => {
    setMode('login');
    setValue('email', acct.email);
    setValue('password', acct.pass);
    setError('');
    setSubmitting(true);
    try {
      await login(acct.email, acct.pass);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Demo login failed. Ensure backend and seed script are running.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 lg:p-8">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6"
      >
        {/* Left Brand & Demo Roles Column */}
        <div className="lg:col-span-6 glass-panel p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-intent-500 to-sky-500 flex items-center justify-center shadow-glow">
                <Compass className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight">WebIntentOS</h1>
                <p className="text-xs text-slate-400">IntentHub · Think in goals. Let AI handle the navigation.</p>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              Convert natural-language objectives into permission-checked, verified, auditable enterprise workflows powered by Google Gemini AI and IntentGuard RBAC.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold uppercase tracking-wider">Local Demo Role Switcher</span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                Zero-Trust RBAC
              </span>
            </div>

            <div className="space-y-2.5">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.role}
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin(acct)}
                  className="w-full text-left glass-surface p-3.5 hover:border-intent-500/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white group-hover:text-intent-300 transition">
                      {acct.label}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${acct.badge}`}>
                      {acct.role}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">{acct.desc}</div>
                  <div className="text-[11px] font-mono text-slate-500 mt-1.5">
                    {acct.email} · Click to sign in
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="lg:col-span-6 glass-panel p-7 flex flex-col justify-center space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-white">
                {mode === 'login' ? 'Sign in to IntentHub' : 'Create Viewer Account'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {mode === 'login'
                  ? 'JWT session protected by bcrypt & token revocation'
                  : 'New registrations start with least-privilege VIEWER role'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
              }}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              {mode === 'login' ? (
                <>
                  <UserPlus className="w-3.5 h-3.5" /> Register
                </>
              ) : (
                <>
                  <KeyRound className="w-3.5 h-3.5" /> Sign In
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Jordan Taylor"
                    {...register('name', { required: mode === 'register' ? 'Name is required' : false })}
                  />
                  {errors.name && <p className="text-xs text-rose-400 mt-1">{errors.name.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Department</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Enterprise Operations"
                    {...register('department')}
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Work Email</label>
              <input
                type="email"
                className="input-field"
                placeholder="name@intenthub.ai"
                {...register('email', { required: 'Email is required' })}
              />
              {errors.email && <p className="text-xs text-rose-400 mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <input
                type="password"
                className="input-field"
                placeholder="••••••••"
                {...register('password', {
                  required: 'Password is required',
                  minLength: mode === 'register' ? { value: 8, message: 'Minimum 8 characters' } : undefined,
                })}
              />
              {errors.password && <p className="text-xs text-rose-400 mt-1">{errors.password.message}</p>}
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign In to Workspace'
                : 'Create Account'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
