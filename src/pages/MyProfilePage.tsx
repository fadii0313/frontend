import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { EmployeeDetail } from '../types/api';

const selfSchema = z.object({
  phoneNumber: z
    .string()
    .min(7, 'Min 7 characters')
    .max(20, 'Max 20 characters')
    .regex(/^[0-9+\-\s()]{7,20}$/, 'Valid phone number (7-20 digits)'),
  currentAddress: z.string().min(5, 'Min 5 characters').max(400, 'Max 400 characters'),
});

type SelfForm = z.infer<typeof selfSchema>;

export function MyProfilePage() {
  const { showToast } = useToast();
  const qc = useQueryClient();

  const { data: profile, isLoading, error } = useQuery({
    queryKey: ['my-profile'],
    queryFn: async () => (await api.get<EmployeeDetail>('/employees/me')).data,
    retry: false,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SelfForm>({ mode: 'all', resolver: zodResolver(selfSchema) });

  useEffect(() => {
    if (profile) {
      reset({ phoneNumber: profile.phoneNumber, currentAddress: profile.currentAddress });
    }
  }, [profile, reset]);

  const mutation = useMutation({
    mutationFn: (payload: SelfForm) => api.put<EmployeeDetail>('/employees/me', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-profile'] });
      showToast('Contact information updated');
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  if (isLoading) return <div className="text-sm text-slate-500">Loading profile...</div>;
  if (error || !profile) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
        No employee record is linked to your user account.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <div className="h-14 w-14 rounded-full border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 text-base font-semibold text-slate-600">
          {profile.profilePhotoUrl ? (
            <img src={profile.profilePhotoUrl} alt={profile.fullName} className="h-full w-full object-cover" />
          ) : (
            profile.fullName.charAt(0).toUpperCase()
          )}
        </div>
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{profile.fullName}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {profile.employeeCode} · {profile.designationName} ({profile.departmentName})
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
            Employment & Compensation Summary
          </h2>
          <dl className="grid grid-cols-2 gap-y-2.5 text-xs">
            <dt className="text-slate-500">Office</dt>
            <dd className="text-slate-900 font-medium">{profile.officeName}</dd>
            <dt className="text-slate-500">Official Email</dt>
            <dd className="text-slate-900">{profile.officialEmail}</dd>
            <dt className="text-slate-500">CNIC</dt>
            <dd className="text-slate-900 font-mono">{profile.cnic}</dd>
            <dt className="text-slate-500">Joining Date</dt>
            <dd className="text-slate-900">{profile.joiningDate}</dd>
            <dt className="text-slate-500">Basic Salary</dt>
            <dd className="text-slate-900">{profile.basicSalary.toLocaleString()}</dd>
            <dt className="text-slate-500">Allowances</dt>
            <dd className="text-slate-900">{profile.allowances.toLocaleString()}</dd>
            <dt className="text-slate-500">Gross Salary</dt>
            <dd className="text-slate-900 font-semibold">{profile.grossSalary.toLocaleString()}</dd>
            <dt className="text-slate-500">Bank Account</dt>
            <dd className="text-slate-900 font-mono">{profile.bankName} · {profile.bankAccountNumber}</dd>
          </dl>
        </div>

        <form
          onSubmit={handleSubmit((d) => mutation.mutate(d))}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
            Update Contact Information
          </h2>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
            <input
              {...register('phoneNumber')}
              maxLength={20}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
            {errors.phoneNumber && <p className="text-xs text-red-600 mt-1">{errors.phoneNumber.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Current Address</label>
            <textarea
              rows={3}
              {...register('currentAddress')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
            {errors.currentAddress && <p className="text-xs text-red-600 mt-1">{errors.currentAddress.message}</p>}
          </div>
          <button
            type="submit"
            disabled={isSubmitting || mutation.isPending}
            className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
