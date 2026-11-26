import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { CheckCircle2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { loginSchema } from '@sr-learn/shared';
import { Alert } from '../components/ui/Alert';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../lib/api';

export function LoginPage() {
  const { user, isLoading, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/student'} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your credentials');
      return;
    }

    setIsSubmitting(true);
    try {
      const authenticatedUser = await login(parsed.data);
      navigate(authenticatedUser.role === 'ADMIN' ? '/admin' : '/student', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F1F5F9] lg:flex-row">
      {/* Left Brand Panel */}
      <div className="flex flex-col justify-between border-b border-[#CBD5E1] bg-[#F0F9FF] px-8 py-10 lg:w-5/12 lg:border-r lg:border-b-0 lg:px-14 lg:py-14">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0284C7] text-base font-bold text-white shadow-xs">
            SR
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-[#0F172A]">SR Learn</p>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0284C7]">
              SR CODE LABS
            </p>
          </div>
        </div>

        <div className="my-10 space-y-5 lg:my-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#BAE6FD] bg-white px-3.5 py-1 text-xs font-semibold text-[#0284C7]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Internship & Training Platform</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
            Structured internship training, built for{' '}
            <span className="text-[#0284C7]">real engineering growth</span>.
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-[#64748B]">
            Access your assigned internship track, video lessons, assessments, tasks, milestone
            projects, and verifiable certificates in one unified workspace.
          </p>
          <div className="grid gap-2.5 pt-2 text-xs font-medium text-[#1E293B]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#0284C7]" />
              <span>Track-aligned curriculum & hands-on milestones</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#0284C7]" />
              <span>Mentor feedback & verifiable completion certificates</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#64748B]">
          &copy; {new Date().getFullYear()} SR CODE LABS. Accounts are provisioned by
          administrators.
        </p>
      </div>

      {/* Right Login Form */}
      <div className="flex flex-1 items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-md rounded-2xl border border-[#CBD5E1] bg-white p-8 shadow-sm">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Sign in to SR Learn
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Enter the credentials provided by your SR CODE LABS administrator.
            </p>
          </div>

          {error ? (
            <div className="mt-5">
              <Alert variant="error" message={error} />
            </div>
          ) : null}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#1E293B]">
                Email address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@srcodelabs.com"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white py-2.5 pr-4 pl-10 text-sm text-[#1E293B] placeholder-[#94A3B8] outline-none transition focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#1E293B]">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white py-2.5 pr-4 pl-10 text-sm text-[#1E293B] placeholder-[#94A3B8] outline-none transition focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0369A1] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
