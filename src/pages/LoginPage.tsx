import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../lib/api';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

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
    setValue('email', email);
    setValue('password', 'Admin@12345!');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 shadow-xs">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Enterprise RBAC</h1>
            <p className="text-xs text-slate-500">Multi-Office Employee & Access Portal</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              {...register('email')}
              placeholder="name@enterprise.local"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
            />
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              {...register('password')}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
            />
            {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-slate-900 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200">
          <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-2">
            Seeded Demo Accounts (Password: Admin@12345!)
          </p>
          <div className="grid grid-cols-1 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => fillDemo('superadmin@enterprise.local')}
              className="text-left px-2.5 py-1.5 rounded border border-slate-200 hover:bg-slate-50 flex justify-between"
            >
              <span className="font-medium text-slate-700">SuperAdmin (Global)</span>
              <span className="text-slate-500">superadmin@enterprise.local</span>
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin.isb@enterprise.local')}
              className="text-left px-2.5 py-1.5 rounded border border-slate-200 hover:bg-slate-50 flex justify-between"
            >
              <span className="font-medium text-slate-700">Admin (Islamabad)</span>
              <span className="text-slate-500">admin.isb@enterprise.local</span>
            </button>
            <button
              type="button"
              onClick={() => fillDemo('employee.isb@enterprise.local')}
              className="text-left px-2.5 py-1.5 rounded border border-slate-200 hover:bg-slate-50 flex justify-between"
            >
              <span className="font-medium text-slate-700">Employee (Islamabad)</span>
              <span className="text-slate-500">employee.isb@enterprise.local</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
