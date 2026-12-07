import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../lib/api';

const SLIDES = [
  { src: '/images/pm-pakistan.jpeg', caption: 'Prime Minister of Pakistan' },
  { src: '/images/ppra-team-member.webp', caption: 'PPRA Leadership' },
  { src: '/images/slide-1.jpg', caption: 'PPRA Press Briefing' },
  { src: '/images/slide-2.jpg', caption: 'PPRA PMU Executive Session' },
  { src: '/images/slide-3.jpg', caption: 'Government of Pakistan · PPRA' },
];

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % SLIDES.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    mode: 'all',
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      await login(data.email, data.password);
      showToast('Signed in successfully');
      navigate('/dashboard');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const fillDemo = (email: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', 'Admin@12345!', { shouldValidate: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Official gov.pk Top Strip */}
      <header className="bg-[#01411C] text-white border-b-4 border-[#C59B27]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/images/ppra-logo.webp"
              alt="PPRA Logo"
              className="h-10 w-10 sm:h-11 sm:w-11 object-contain rounded-md bg-white p-1 shrink-0"
            />
            <div>
              <div className="text-sm sm:text-base font-semibold tracking-tight">PPRA HRMS Solution</div>
              <div className="text-[11px] sm:text-xs text-emerald-100">
                Public Procurement Regulatory Authority · Government of Pakistan
              </div>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/10 text-emerald-50 border border-white/15">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C59B27]" />
            PMU Secure Portal
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-6xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-12">
          {/* Left Panel: Large Auto-Rotating 3s Slider & Authority Info */}
          <div className="md:col-span-7 bg-gradient-to-b from-[#01411C] to-[#006837] text-white p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-4">
            <div className="relative w-full h-72 sm:h-80 md:h-[400px] rounded-xl overflow-hidden border-2 border-[#C59B27] shadow-lg bg-white">
              {SLIDES.map((s, idx) => (
                <img
                  key={s.src}
                  src={s.src}
                  alt={s.caption}
                  className={`absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-500 ${
                    idx === slideIdx ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                />
              ))}
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
                aria-label="Previous slide"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/45 text-white hover:bg-black/70"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev + 1) % SLIDES.length)}
                aria-label="Next slide"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/45 text-white hover:bg-black/70"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 py-3 text-xs sm:text-sm font-medium text-white">
                {SLIDES[slideIdx].caption}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {SLIDES.map((s, idx) => (
                <button
                  key={s.src}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === slideIdx ? 'w-7 bg-[#C59B27]' : 'w-2 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#F3D77A]">
                Government of Pakistan
              </div>
              <div className="text-base font-semibold mt-0.5">Public Procurement Regulatory Authority</div>
              <p className="text-xs text-emerald-100/90 mt-1">
                Project Management Unit (PPRA PMU) — Human Resource &amp; Payroll Management
              </p>
            </div>
          </div>

          {/* Right Panel: Sign-In Form */}
          <div className="md:col-span-5 p-6 sm:p-8 flex flex-col justify-center">
            <div className="mb-6">
              <h1 className="text-lg sm:text-xl font-semibold text-slate-900">Sign in to PPRA HRMS Solution</h1>
              <p className="text-xs text-slate-500 mt-1">
                Enter your official credentials to access your office workspace
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  {...register('email')}
                  placeholder="name@ppra.gov.pk"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#006837]/20 focus:border-[#006837]"
                />
                {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  {...register('password')}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#006837]/20 focus:border-[#006837]"
                />
                {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#006837] text-white rounded-lg py-2.5 text-sm font-medium hover:bg-[#01411C] disabled:opacity-50 transition-colors"
              >
                <Lock className="h-4 w-4" />
                {isSubmitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-200">
              <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-2">
                Demo Accounts (Password: Admin@12345!)
              </p>
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => fillDemo('superadmin@enterprise.local')}
                  className="text-left px-2.5 py-1.5 rounded border border-slate-200 hover:bg-emerald-50/60 hover:border-[#006837]/40 flex flex-wrap justify-between gap-1"
                >
                  <span className="font-medium text-slate-700">SuperAdmin (PPRA PMU)</span>
                  <span className="text-slate-500">superadmin@enterprise.local</span>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin.isb@enterprise.local')}
                  className="text-left px-2.5 py-1.5 rounded border border-slate-200 hover:bg-emerald-50/60 hover:border-[#006837]/40 flex flex-wrap justify-between gap-1"
                >
                  <span className="font-medium text-slate-700">Admin (Office)</span>
                  <span className="text-slate-500">admin.isb@enterprise.local</span>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('employee.isb@enterprise.local')}
                  className="text-left px-2.5 py-1.5 rounded border border-slate-200 hover:bg-emerald-50/60 hover:border-[#006837]/40 flex flex-wrap justify-between gap-1"
                >
                  <span className="font-medium text-slate-700">Employee (Self-Service)</span>
                  <span className="text-slate-500">employee.isb@enterprise.local</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-3 text-center text-[11px] text-slate-500 border-t border-slate-200 bg-white">
        © {new Date().getFullYear()} PPRA HRMS Solution · Public Procurement Regulatory Authority (ppra.gov.pk)
      </footer>
    </div>
  );
}
