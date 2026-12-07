import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Upload, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import { BANKS, COUNTRIES, getCitiesForCountry } from '../lib/options';
import type { Department, Designation, EmployeeDetail } from '../types/api';

function formatCnic(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

const phoneRegex = /^[0-9+\-\s()]{7,20}$/;

const employeeSchema = z.object({
  officeId: z.coerce.number().optional(),
  employeeCode: z.string().min(2, 'Min 2 chars').max(32, 'Max 32 chars').regex(/^[A-Za-z0-9-_]+$/, 'Alphanumeric, - or _ only'),
  fullName: z.string().min(2, 'Min 2 chars').max(150, 'Max 150 chars'),
  fatherOrSpouseName: z.string().min(2, 'Min 2 chars').max(150, 'Max 150 chars'),
  cnic: z.string().length(15, 'Must be 15 chars (00000-0000000-0)').regex(/^[0-9]{5}-[0-9]{7}-[0-9]{1}$/, 'Format: 00000-0000000-0'),
  dateOfBirth: z.string().min(1, 'Required'),
  gender: z.string().min(1),
  maritalStatus: z.string().min(1),
  bloodGroup: z.string().max(10).optional(),
  profilePhotoUrl: z.string().max(500).optional(),
  personalEmail: z.string().email('Invalid email').max(150).optional().or(z.literal('')),
  officialEmail: z.string().email('Valid email required').max(150),
  phoneNumber: z.string().min(7, 'Min 7 chars').max(20, 'Max 20 chars').regex(phoneRegex, 'Valid phone number (7-20 digits)'),
  emergencyContactName: z.string().min(2, 'Min 2 chars').max(150),
  emergencyContactPhone: z.string().min(7, 'Min 7 chars').max(20, 'Max 20 chars').regex(phoneRegex, 'Valid phone number (7-20 digits)'),
  currentAddress: z.string().min(5, 'Min 5 chars').max(400),
  permanentAddress: z.string().min(5, 'Min 5 chars').max(400),
  city: z.string().min(2, 'Min 2 chars').max(100),
  country: z.string().min(2, 'Min 2 chars').max(100),
  departmentId: z.coerce.number().min(1, 'Select a department'),
  designationId: z.coerce.number().min(1, 'Select a designation'),
  employmentType: z.string().min(1),
  joiningDate: z.string().min(1, 'Required'),
  employmentStatus: z.string().min(1),
  bankName: z.string().min(2, 'Min 2 chars').max(120),
  bankBranchCode: z.string().max(30).optional(),
  bankAccountTitle: z.string().min(2, 'Min 2 chars').max(150),
  bankAccountNumber: z.string().min(8, 'Min 8 chars').max(34, 'Max 34 chars').regex(/^[A-Za-z0-9\-\s]{8,34}$/, '8-34 alphanumeric chars'),
  basicSalary: z.coerce.number().min(0, 'Must be >= 0').max(100_000_000, 'Exceeds max limit'),
  allowances: z.coerce.number().min(0, 'Must be >= 0').max(50_000_000, 'Exceeds max limit'),
  taxStatus: z.string().min(1),
  ntn: z.string().regex(/^[0-9\-]{7,15}$/, 'NTN must be 7-15 digits').optional().or(z.literal('')),
  createUserAccount: z.boolean().optional(),
  initialPassword: z.string().optional(),
});

type EmployeeFormValues = z.infer<typeof employeeSchema>;

export function EmployeeFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, offices, activeOfficeId } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'personal' | 'employment' | 'banking'>('personal');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [isOtherBank, setIsOtherBank] = useState(false);
  const [isOtherCity, setIsOtherCity] = useState(false);
  const [isOtherCountry, setIsOtherCountry] = useState(false);

  const { data: departments } = useQuery({
    queryKey: ['departments', activeOfficeId],
    queryFn: async () => (await api.get<Department[]>('/departments')).data,
  });

  const { data: designations } = useQuery({
    queryKey: ['designations', activeOfficeId],
    queryFn: async () => (await api.get<Designation[]>('/designations')).data,
  });

  const { data: existing } = useQuery({
    queryKey: ['employee-detail', id],
    queryFn: async () => (await api.get<EmployeeDetail>(`/employees/${id}`)).data,
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<EmployeeFormValues>({
    mode: 'all',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(employeeSchema) as any,
    defaultValues: {
      officeId: activeOfficeId || user?.officeId,
      gender: 'Male',
      maritalStatus: 'Single',
      country: 'Pakistan',
      city: 'Islamabad',
      bankName: 'Meezan Bank',
      employmentType: 'Full-Time',
      employmentStatus: 'Active',
      taxStatus: 'Filer',
      basicSalary: 0,
      allowances: 0,
      createUserAccount: false,
    },
  });

  useEffect(() => {
    if (existing) {
      reset({
        officeId: existing.officeId,
        employeeCode: existing.employeeCode,
        fullName: existing.fullName,
        fatherOrSpouseName: existing.fatherOrSpouseName,
        cnic: existing.cnic,
        dateOfBirth: existing.dateOfBirth,
        gender: existing.gender,
        maritalStatus: existing.maritalStatus,
        bloodGroup: existing.bloodGroup || '',
        profilePhotoUrl: existing.profilePhotoUrl || '',
        personalEmail: existing.personalEmail || '',
        officialEmail: existing.officialEmail,
        phoneNumber: existing.phoneNumber,
        emergencyContactName: existing.emergencyContactName,
        emergencyContactPhone: existing.emergencyContactPhone,
        currentAddress: existing.currentAddress,
        permanentAddress: existing.permanentAddress,
        city: existing.city,
        country: existing.country,
        departmentId: existing.departmentId,
        designationId: existing.designationId,
        employmentType: existing.employmentType,
        joiningDate: existing.joiningDate,
        employmentStatus: existing.employmentStatus,
        bankName: existing.bankName,
        bankBranchCode: existing.bankBranchCode || '',
        bankAccountTitle: existing.bankAccountTitle,
        bankAccountNumber: existing.bankAccountNumber,
        basicSalary: existing.basicSalary,
        allowances: existing.allowances,
        taxStatus: existing.taxStatus,
        ntn: existing.ntn || '',
      });
      setIsOtherCountry(!COUNTRIES.includes(existing.country as (typeof COUNTRIES)[number]));
      setIsOtherCity(!getCitiesForCountry(existing.country).includes(existing.city));
      setIsOtherBank(!BANKS.includes(existing.bankName as (typeof BANKS)[number]));
    }
  }, [existing, reset]);

  const selectedOffice = watch('officeId') || user?.officeId;
  const filteredDepts = departments?.filter((d) => !selectedOffice || d.officeId === Number(selectedOffice)) || [];
  const filteredDesigs = designations?.filter((d) => !selectedOffice || d.officeId === Number(selectedOffice)) || [];

  const onSubmit = async (values: EmployeeFormValues) => {
    try {
      const payload = {
        ...values,
        personalEmail: values.personalEmail || null,
        bloodGroup: values.bloodGroup || null,
        profilePhotoUrl: values.profilePhotoUrl || null,
        bankBranchCode: values.bankBranchCode || null,
        ntn: values.ntn || null,
        createUserAccount: !isEdit,
        initialPassword: null,
      };
      if (isEdit) {
        await api.put(`/employees/${id}`, payload);
        showToast('Employee updated');
      } else {
        const res = await api.post<EmployeeDetail>('/employees', payload);
        const emailNote = res.data.emailDeliveryStatus ? ` · Email: ${res.data.emailDeliveryStatus}` : '';
        showToast(
          res.data.generatedTempPassword
            ? `Employee onboarded! Temp Password: ${res.data.generatedTempPassword}${emailNote}`
            : 'Employee onboarded'
        );
      }
      qc.invalidateQueries({ queryKey: ['employees'] });
      navigate('/employees');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post<{ url: string }>('/employees/upload-photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setValue('profilePhotoUrl', res.data.url);
      showToast('Profile picture uploaded');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const photoUrl = watch('profilePhotoUrl');

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/employees')} className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50">
          <ArrowLeft className="h-4 w-4 text-slate-600" />
        </button>
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{isEdit ? 'Edit Employee' : 'Onboard Employee'}</h1>
          <p className="text-xs text-slate-500">Complete personal, employment, and compensation records</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200">
        {(['personal', 'employment', 'banking'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors capitalize ${
              tab === t ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t === 'banking' ? 'Compensation & Banking' : t}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {Object.keys(errors).length > 0 && (
          <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            Please check all tabs for required fields or formatting errors.
          </div>
        )}

        {tab === 'personal' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 flex items-center gap-4 pb-3 border-b border-slate-100">
              <div className="h-16 w-16 rounded-full border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                {photoUrl ? (
                  <img src={photoUrl} alt="Profile" className="h-full w-full object-cover" />
                ) : (
                  <User className="h-7 w-7 text-slate-400" />
                )}
              </div>
              <div className="flex-1 space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Profile Picture</label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                      disabled={uploadingPhoto}
                    />
                  </label>
                  <input
                    {...register('profilePhotoUrl')}
                    placeholder="Or paste image URL..."
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                </div>
              </div>
            </div>
            {user?.roleId === 1 && !isEdit && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Office</label>
                <select {...register('officeId')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white">
                  {offices
                    .filter((o) => o.isActive)
                    .map((o) => (
                      <option key={o.officeId} value={o.officeId}>
                        {o.officeCode} — {o.officeName}
                      </option>
                    ))}
                </select>
              </div>
            )}
            <Field label="Employee Code" error={errors.employeeCode?.message}>
              <input {...register('employeeCode')} maxLength={32} disabled={isEdit} placeholder="EMP-ISB-002" className={inputCls} />
            </Field>
            <Field label="Full Name" error={errors.fullName?.message}>
              <input {...register('fullName')} maxLength={150} className={inputCls} />
            </Field>
            <Field label="Father / Spouse Name" error={errors.fatherOrSpouseName?.message}>
              <input {...register('fatherOrSpouseName')} maxLength={150} className={inputCls} />
            </Field>
            <Field label="CNIC (00000-0000000-0)" error={errors.cnic?.message}>
              <input
                {...register('cnic', {
                  onChange: (e) => {
                    const formatted = formatCnic(e.target.value);
                    setValue('cnic', formatted, { shouldValidate: true, shouldDirty: true });
                  },
                })}
                inputMode="numeric"
                maxLength={15}
                placeholder="61101-1234567-1"
                className={inputCls}
              />
            </Field>
            <Field label="Date of Birth" error={errors.dateOfBirth?.message}>
              <input type="date" {...register('dateOfBirth')} className={inputCls} />
            </Field>
            <Field label="Gender" error={errors.gender?.message}>
              <select {...register('gender')} className={inputCls}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </Field>
            <Field label="Marital Status" error={errors.maritalStatus?.message}>
              <select {...register('maritalStatus')} className={inputCls}>
                <option value="Single">Single</option>
                <option value="Married">Married</option>
              </select>
            </Field>
            <Field label="Official Email" error={errors.officialEmail?.message}>
              <input type="email" {...register('officialEmail')} className={inputCls} />
            </Field>
            <Field label="Phone Number" error={errors.phoneNumber?.message}>
              <input {...register('phoneNumber')} maxLength={20} placeholder="+92-300-1234567" className={inputCls} />
            </Field>
            <Field label="Emergency Contact Name" error={errors.emergencyContactName?.message}>
              <input {...register('emergencyContactName')} maxLength={150} className={inputCls} />
            </Field>
            <Field label="Emergency Contact Phone" error={errors.emergencyContactPhone?.message}>
              <input {...register('emergencyContactPhone')} maxLength={20} placeholder="+92-300-7654321" className={inputCls} />
            </Field>
            <Field label="Country" error={errors.country?.message}>
              <select
                value={isOtherCountry ? 'Other' : watch('country')}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'Other') {
                    setIsOtherCountry(true);
                    setValue('country', '', { shouldValidate: true });
                    setIsOtherCity(true);
                    setValue('city', '', { shouldValidate: true });
                  } else {
                    setIsOtherCountry(false);
                    setValue('country', val, { shouldValidate: true });
                    const nextCities = getCitiesForCountry(val);
                    if (nextCities[0] && nextCities[0] !== 'Other') {
                      setIsOtherCity(false);
                      setValue('city', nextCities[0], { shouldValidate: true });
                    } else {
                      setIsOtherCity(true);
                      setValue('city', '', { shouldValidate: true });
                    }
                  }
                }}
                className={inputCls}
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {isOtherCountry && (
                <input
                  {...register('country')}
                  placeholder="Enter country name..."
                  className={`${inputCls} mt-2`}
                />
              )}
            </Field>
            <Field label="City" error={errors.city?.message}>
              <select
                value={isOtherCity ? 'Other' : watch('city')}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'Other') {
                    setIsOtherCity(true);
                    setValue('city', '', { shouldValidate: true });
                  } else {
                    setIsOtherCity(false);
                    setValue('city', val, { shouldValidate: true });
                  }
                }}
                className={inputCls}
              >
                {getCitiesForCountry(isOtherCountry ? 'Other' : watch('country')).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {isOtherCity && (
                <input
                  {...register('city')}
                  placeholder="Enter city name..."
                  className={`${inputCls} mt-2`}
                />
              )}
            </Field>
            <div className="md:col-span-2">
              <Field label="Current Address" error={errors.currentAddress?.message}>
                <input {...register('currentAddress')} className={inputCls} />
              </Field>
            </div>
            <div className="md:col-span-2">
              <Field label="Permanent Address" error={errors.permanentAddress?.message}>
                <input {...register('permanentAddress')} className={inputCls} />
              </Field>
            </div>
          </div>
        )}

        {tab === 'employment' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Department" error={errors.departmentId?.message}>
              <select {...register('departmentId')} className={inputCls}>
                <option value="">Select department...</option>
                {filteredDepts.map((d) => (
                  <option key={d.departmentId} value={d.departmentId}>
                    {d.departmentName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Designation" error={errors.designationId?.message}>
              <select {...register('designationId')} className={inputCls}>
                <option value="">Select designation...</option>
                {filteredDesigs.map((d) => (
                  <option key={d.designationId} value={d.designationId}>
                    {d.designationName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Employment Type" error={errors.employmentType?.message}>
              <select {...register('employmentType')} className={inputCls}>
                <option value="Full-Time">Full-Time</option>
                <option value="Contract">Contract</option>
                <option value="Intern">Intern</option>
              </select>
            </Field>
            <Field label="Employment Status" error={errors.employmentStatus?.message}>
              <select {...register('employmentStatus')} className={inputCls}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Probation">Probation</option>
                <option value="OnLeave">On Leave</option>
                <option value="Resigned">Resigned</option>
              </select>
            </Field>
            <Field label="Joining Date" error={errors.joiningDate?.message}>
              <input type="date" {...register('joiningDate')} className={inputCls} />
            </Field>
          </div>
        )}

        {tab === 'banking' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Bank Name" error={errors.bankName?.message}>
              <select
                value={isOtherBank ? 'Other' : watch('bankName')}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'Other') {
                    setIsOtherBank(true);
                    setValue('bankName', '', { shouldValidate: true });
                  } else {
                    setIsOtherBank(false);
                    setValue('bankName', val, { shouldValidate: true });
                  }
                }}
                className={inputCls}
              >
                {BANKS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
              {isOtherBank && (
                <input
                  {...register('bankName')}
                  placeholder="Enter bank name..."
                  maxLength={120}
                  className={`${inputCls} mt-2`}
                />
              )}
            </Field>
            <Field label="Branch Code" error={errors.bankBranchCode?.message}>
              <input {...register('bankBranchCode')} className={inputCls} />
            </Field>
            <Field label="Account Title" error={errors.bankAccountTitle?.message}>
              <input {...register('bankAccountTitle')} className={inputCls} />
            </Field>
            <Field label="Account Number / IBAN" error={errors.bankAccountNumber?.message}>
              <input {...register('bankAccountNumber')} maxLength={34} className={inputCls} />
            </Field>
            <Field label="Basic Salary" error={errors.basicSalary?.message}>
              <input type="number" step="0.01" {...register('basicSalary')} className={inputCls} />
            </Field>
            <Field label="Allowances" error={errors.allowances?.message}>
              <input type="number" step="0.01" {...register('allowances')} className={inputCls} />
            </Field>
            <Field label="Tax Status" error={errors.taxStatus?.message}>
              <select {...register('taxStatus')} className={inputCls}>
                <option value="Filer">Filer</option>
                <option value="Non-Filer">Non-Filer</option>
              </select>
            </Field>
            <Field label="NTN" error={errors.ntn?.message}>
              <input {...register('ntn')} className={inputCls} />
            </Field>
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate('/employees')}
            className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : isEdit ? 'Update Employee' : 'Create Employee'}
          </button>
        </div>
      </form>
    </div>
  );
}

const inputCls =
  'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50';

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 mb-1">{label}</label>
      {children}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
