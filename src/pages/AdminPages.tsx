import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, Eye, FileSpreadsheet, Pencil, Plus, Power, Save, Search, Trash2, X } from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { downloadAuditLogsPdf } from '../lib/auditLogPdf';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import { COUNTRIES, getCitiesForCountry } from '../lib/options';
import type {
  AuditLog,
  AuditLogFacets,
  EmailDeliveryLog,
  EmployeeListItem,
  Office,
  PageDto,
  PagedResult,
  RoleDto,
  RolePagePermission,
  UserDto,
} from '../types/api';

/* ============================ 1. OFFICES (SuperAdmin) ============================ */
export function OfficesPage() {
  const { refreshOffices } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [form, setForm] = useState({
    officeCode: '',
    officeName: '',
    city: 'Islamabad',
    country: 'Pakistan',
    address: '',
    phone: '',
    email: '',
    timeZone: 'Asia/Karachi',
    currencyCode: 'PKR',
    isHeadOffice: false,
  });

  const [editingOffice, setEditingOffice] = useState<Office | null>(null);
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('active');
  const [officePage, setOfficePage] = useState(1);
  const [officePageSize, setOfficePageSize] = useState(10);

  const officeIsActive = statusFilter === 'active' ? true : statusFilter === 'inactive' ? false : undefined;

  const { data: pagedOffices } = useQuery({
    queryKey: ['offices-admin', statusFilter, officePage, officePageSize],
    queryFn: async () =>
      (
        await api.get<PagedResult<Office>>('/offices/paged', {
          params: { page: officePage, pageSize: officePageSize, isActive: officeIsActive },
        })
      ).data,
  });

  const visibleOffices = pagedOffices?.items;

  const createMut = useMutation({
    mutationFn: () => api.post('/offices', form),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['offices-admin'] });
      await refreshOffices();
      setForm({ ...form, officeCode: '', officeName: '', city: '', address: '', phone: '', email: '' });
      showToast('Office created with default departments, designations, and RBAC permissions');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const updateMut = useMutation({
    mutationFn: (office: Office) =>
      api.put(`/offices/${office.officeId}`, {
        officeName: office.officeName,
        city: office.city,
        country: office.country,
        address: office.address,
        phone: office.phone,
        email: office.email,
        timeZone: office.timeZone,
        currencyCode: office.currencyCode,
        isHeadOffice: office.isHeadOffice,
        isActive: office.isActive,
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['offices-admin'] });
      await refreshOffices();
      setEditingOffice(null);
      showToast('Office updated');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const toggleStatusMut = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      api.patch(`/offices/${id}/status`, { isActive }),
    onSuccess: async (_, vars) => {
      await qc.invalidateQueries({ queryKey: ['offices-admin'] });
      await refreshOffices();
      showToast(vars.isActive ? 'Office activated' : 'Office deactivated');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/offices/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['offices-admin'] });
      await refreshOffices();
      showToast('Office deleted');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Offices &amp; Branches</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Creating a new office automatically provisions default Departments, Designations, and Role Permissions.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          {([
            { id: 'active', label: 'Active' },
            { id: 'inactive', label: 'Inactive' },
            { id: 'all', label: 'All' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setOfficePage(1);
              }}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                statusFilter === tab.id ? 'bg-[#006837] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Office Code</label>
          <input
            required
            placeholder="OFF-KHI-01"
            value={form.officeCode}
            onChange={(e) => setForm({ ...form, officeCode: e.target.value })}
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Office Name</label>
          <input
            required
            placeholder="Karachi Regional Office"
            value={form.officeName}
            onChange={(e) => setForm({ ...form, officeName: e.target.value })}
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Country</label>
          <select
            value={COUNTRIES.includes(form.country as (typeof COUNTRIES)[number]) ? form.country : 'Other'}
            onChange={(e) => {
              const val = e.target.value;
              const nextCity = getCitiesForCountry(val)[0] || '';
              setForm({ ...form, country: val === 'Other' ? '' : val, city: nextCity === 'Other' ? '' : nextCity });
            }}
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
          >
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
          <select
            value={getCitiesForCountry(form.country).includes(form.city) ? form.city : 'Other'}
            onChange={(e) => setForm({ ...form, city: e.target.value === 'Other' ? '' : e.target.value })}
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
          >
            {getCitiesForCountry(form.country).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
          <input
            required
            placeholder="Clifton Block 4"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
          />
        </div>
        <div className="md:col-span-4 flex justify-end">
          <button
            type="submit"
            disabled={createMut.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Create Office
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Office Name</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Currency / TZ</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleOffices?.map((o) => (
              <tr key={o.officeId}>
                <td className="px-4 py-3 font-mono text-xs">{o.officeCode}</td>
                <td className="px-4 py-3 font-medium text-slate-900">
                  {o.officeName}
                  {o.isHeadOffice && (
                    <span className="ml-2 px-1.5 py-0.5 text-[10px] rounded bg-slate-100 text-slate-700">HQ</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {o.city}, {o.country}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {o.currencyCode} · {o.timeZone}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 text-[11px] rounded-full border ${
                      o.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {o.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      onClick={() => setEditingOffice({ ...o })}
                      title="Edit Office"
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {!o.isHeadOffice && (
                      <>
                        <button
                          onClick={() => toggleStatusMut.mutate({ id: o.officeId, isActive: !o.isActive })}
                          title={o.isActive ? 'Deactivate Office' : 'Activate Office'}
                          className={`p-1.5 rounded ${
                            o.isActive
                              ? 'text-emerald-600 hover:bg-amber-50 hover:text-amber-700'
                              : 'text-slate-400 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete office ${o.officeName} (${o.officeCode})?`)) {
                              deleteMut.mutate(o.officeId);
                            }
                          }}
                          title="Delete Office"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <PaginationBar
          page={officePage}
          pageSize={officePageSize}
          totalCount={pagedOffices?.totalCount ?? 0}
          onPageChange={setOfficePage}
          onPageSizeChange={(sz) => {
            setOfficePageSize(sz);
            setOfficePage(1);
          }}
        />
      </div>

      {editingOffice && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/25 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate(editingOffice);
            }}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Edit Office</h2>
                <p className="text-xs text-slate-500 font-mono">{editingOffice.officeCode}</p>
              </div>
              <button type="button" onClick={() => setEditingOffice(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Office Name</label>
                <input
                  required
                  value={editingOffice.officeName}
                  onChange={(e) => setEditingOffice({ ...editingOffice, officeName: e.target.value })}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Country</label>
                <select
                  value={COUNTRIES.includes(editingOffice.country as (typeof COUNTRIES)[number]) ? editingOffice.country : 'Other'}
                  onChange={(e) => {
                    const val = e.target.value;
                    const nextCity = getCitiesForCountry(val)[0] || '';
                    setEditingOffice({
                      ...editingOffice,
                      country: val === 'Other' ? '' : val,
                      city: nextCity === 'Other' ? '' : nextCity,
                    });
                  }}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                <select
                  value={getCitiesForCountry(editingOffice.country).includes(editingOffice.city) ? editingOffice.city : 'Other'}
                  onChange={(e) =>
                    setEditingOffice({
                      ...editingOffice,
                      city: e.target.value === 'Other' ? '' : e.target.value,
                    })
                  }
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
                >
                  {getCitiesForCountry(editingOffice.country).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                <input
                  required
                  value={editingOffice.address}
                  onChange={(e) => setEditingOffice({ ...editingOffice, address: e.target.value })}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input
                  value={editingOffice.phone || ''}
                  onChange={(e) => setEditingOffice({ ...editingOffice, phone: e.target.value || null })}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={editingOffice.email || ''}
                  onChange={(e) => setEditingOffice({ ...editingOffice, email: e.target.value || null })}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Currency Code</label>
                <input
                  required
                  value={editingOffice.currencyCode}
                  onChange={(e) => setEditingOffice({ ...editingOffice, currencyCode: e.target.value })}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Time Zone</label>
                <input
                  required
                  value={editingOffice.timeZone}
                  onChange={(e) => setEditingOffice({ ...editingOffice, timeZone: e.target.value })}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
                />
              </div>
              <div className="md:col-span-2 flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={editingOffice.isActive}
                    disabled={editingOffice.isHeadOffice}
                    onChange={(e) => setEditingOffice({ ...editingOffice, isActive: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  Active
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={editingOffice.isHeadOffice}
                    onChange={(e) => setEditingOffice({ ...editingOffice, isHeadOffice: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  Head Office (HQ)
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingOffice(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateMut.isPending}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
              >
                {updateMut.isPending ? 'Saving...' : 'Save Office'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================ 2. USERS ============================ */
export function UsersPage() {
  const { user, offices, activeOfficeId, getPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const isSuperAdmin = user?.roleId === 1;
  const canCreateUser = isSuperAdmin || Boolean(getPermission('admin.users')?.canCreate);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState(3);
  const [officeId, setOfficeId] = useState(activeOfficeId || user?.officeId || 1);
  const [linkEmployeeId, setLinkEmployeeId] = useState<string>('');
  const [editingUser, setEditingUser] = useState<(UserDto & { newPassword?: string }) | null>(null);
  const [viewingUser, setViewingUser] = useState<UserDto | null>(null);
  const [oneTimeCreds, setOneTimeCreds] = useState<{ email: string; password: string } | null>(null);
  const [userStatusFilter, setUserStatusFilter] = useState<'active' | 'inactive' | 'all'>('all');
  const [creationTypeFilter, setCreationTypeFilter] = useState<'all' | 'Employee Onboarding' | 'Super Admin Created'>('all');
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(10);

  const userIsActive = userStatusFilter === 'active' ? true : userStatusFilter === 'inactive' ? false : undefined;

  const { data } = useQuery({
    queryKey: ['users', activeOfficeId, userStatusFilter, creationTypeFilter, userPage, userPageSize],
    queryFn: async () =>
      (
        await api.get<PagedResult<UserDto>>('/users', {
          params: {
            page: userPage,
            pageSize: userPageSize,
            isActive: userIsActive,
            creationType: creationTypeFilter === 'all' ? undefined : creationTypeFilter,
          },
        })
      ).data,
  });

  const visibleUsers = data?.items;

  const { data: empOptions } = useQuery({
    queryKey: ['users-emp-options', activeOfficeId],
    queryFn: async () => (await api.get<PagedResult<EmployeeListItem>>('/employees?page=1&pageSize=100')).data,
  });

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/users', {
        officeId: isSuperAdmin ? officeId : undefined,
        roleId,
        email,
        fullName,
        password,
        employeeId: linkEmployeeId ? Number(linkEmployeeId) : null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setOneTimeCreds({ email, password });
      setEmail('');
      setFullName('');
      setPassword('');
      setLinkEmployeeId('');
      showToast('User created');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const updateMut = useMutation({
    mutationFn: (u: UserDto & { newPassword?: string }) =>
      api.put(`/users/${u.userId}`, {
        officeId: u.officeId,
        roleId: u.roleId,
        fullName: u.fullName,
        isActive: u.isActive,
        newPassword: u.newPassword?.trim() ? u.newPassword.trim() : null,
        employeeId: u.linkedEmployeeId ?? 0,
      }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      if (vars.newPassword?.trim()) {
        setOneTimeCreds({ email: vars.email, password: vars.newPassword.trim() });
      }
      setEditingUser(null);
      showToast('User updated');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/users/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      showToast('User deactivated');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">User Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">Strictly 3 fixed roles: SuperAdmin, Admin, Employee</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            {([
              { id: 'all', label: 'All Sources' },
              { id: 'Employee Onboarding', label: 'Employee Onboarding' },
              { id: 'Super Admin Created', label: 'Created by Admin' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setCreationTypeFilter(t.id);
                  setUserPage(1);
                }}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  creationTypeFilter === t.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            {([
              { id: 'all', label: `All (${data?.items.length ?? 0})` },
              { id: 'active', label: `Active (${data?.items.filter((u) => u.isActive).length ?? 0})` },
              { id: 'inactive', label: `Inactive (${data?.items.filter((u) => !u.isActive).length ?? 0})` },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setUserStatusFilter(t.id);
                  setUserPage(1);
                }}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  userStatusFilter === t.id ? 'bg-[#006837] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {oneTimeCreds && (
        <div className="bg-emerald-50 border border-[#006837]/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-semibold text-[#01411C]">One-Time Login Credentials (copy now — not stored in plaintext)</div>
            <div className="mt-1 font-mono text-slate-800">
              Email: <strong>{oneTimeCreds.email}</strong> · Password: <strong>{oneTimeCreds.password}</strong>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(`Email: ${oneTimeCreds.email}\nPassword: ${oneTimeCreds.password}`);
                showToast('Credentials copied');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#006837] text-white font-medium hover:bg-[#01411C]"
            >
              Copy Credentials
            </button>
            <button
              type="button"
              onClick={() => setOneTimeCreds(null)}
              className="p-1.5 text-slate-500 hover:text-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {canCreateUser && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end"
        >
          {user?.roleId === 1 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Office</label>
              <select
                value={officeId}
                onChange={(e) => setOfficeId(Number(e.target.value))}
                className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
              >
                {offices
                  .filter((o) => o.isActive)
                  .map((o) => (
                    <option key={o.officeId} value={o.officeId}>
                      {o.officeCode}
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
            <select
              value={roleId}
              onChange={(e) => setRoleId(Number(e.target.value))}
              className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
            >
              {user?.roleId === 1 && <option value={1}>SuperAdmin</option>}
              <option value={2}>Admin</option>
              <option value={3}>Employee</option>
            </select>
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
            <input
              required
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-36"
            />
          </div>
          <div className="min-w-[210px]">
            <label className="block text-xs font-medium text-slate-700 mb-1">Link Employee (Optional)</label>
            <select
              value={linkEmployeeId}
              onChange={(e) => setLinkEmployeeId(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
            >
              <option value="">None (Standalone Account)</option>
              {empOptions?.items.map((emp) => (
                <option key={emp.employeeId} value={emp.employeeId}>
                  {emp.employeeCode} — {emp.fullName}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add User
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
            <tr>
              <th className="px-4 py-3">User / Login Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Creation Type</th>
              <th className="px-4 py-3">Office</th>
              <th className="px-4 py-3">Last Login</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleUsers?.map((u) => (
              <tr key={u.userId}>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900">{u.fullName}</div>
                  <div className="text-xs text-slate-500 font-mono">{u.email}</div>
                  {u.linkedEmployeeCode && (
                    <div className="text-[11px] font-mono text-emerald-700 mt-0.5">
                      Linked: {u.linkedEmployeeCode} — {u.linkedEmployeeName}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-xs font-medium text-slate-700">{u.roleName}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 text-[11px] rounded-full border ${
                      u.creationType === 'Employee Onboarding'
                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                        : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    }`}
                  >
                    {u.creationType || 'Super Admin Created'}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">{u.officeName}</td>
                <td className="px-4 py-3 text-xs text-slate-500 font-mono">
                  {u.lastLoginAt ? new Date(u.lastLoginAt).toISOString().slice(0, 16).replace('T', ' ') : 'Never'}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 text-[11px] rounded-full border ${
                      u.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {u.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      onClick={() => setViewingUser(u)}
                      title="View User Details"
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    {isSuperAdmin && (
                      <>
                        <button
                          onClick={() => setEditingUser({ ...u, newPassword: '' })}
                          title="Edit User / Reset Password"
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {u.roleId !== 1 && (
                          <>
                            <button
                              onClick={() => updateMut.mutate({ ...u, isActive: !u.isActive })}
                              title={u.isActive ? 'Set Inactive' : 'Set Active'}
                              className={`p-1.5 rounded ${
                                u.isActive
                                  ? 'text-emerald-600 hover:bg-amber-50 hover:text-amber-700'
                                  : 'text-slate-400 hover:bg-emerald-50 hover:text-emerald-700'
                              }`}
                            >
                              <Power className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Deactivate user ${u.fullName}?`)) {
                                  deleteMut.mutate(u.userId);
                                }
                              }}
                              title="Delete User"
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <PaginationBar
          page={userPage}
          pageSize={userPageSize}
          totalCount={data?.totalCount ?? 0}
          onPageChange={setUserPage}
          onPageSizeChange={(sz) => {
            setUserPageSize(sz);
            setUserPage(1);
          }}
        />
      </div>

      {viewingUser && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/25 p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{viewingUser.fullName}</h2>
                <p className="text-xs text-slate-500">
                  {viewingUser.roleName} · {viewingUser.officeName}
                </p>
              </div>
              <button onClick={() => setViewingUser(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-y-3 text-xs">
              <dt className="text-slate-500">Login Email</dt>
              <dd className="text-slate-900 font-mono flex items-center justify-between gap-2">
                <span className="truncate">{viewingUser.email}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(viewingUser.email);
                    showToast('Email copied');
                  }}
                  title="Copy Email"
                  className="text-slate-400 hover:text-slate-700 shrink-0"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </dd>
              <dt className="text-slate-500">Role</dt>
              <dd className="text-slate-900 font-medium">{viewingUser.roleName}</dd>
              <dt className="text-slate-500">Assigned Office</dt>
              <dd className="text-slate-900">{viewingUser.officeName}</dd>
              <dt className="text-slate-500">Status</dt>
              <dd className="text-slate-900">{viewingUser.isActive ? 'Active' : 'Inactive'}</dd>
              <dt className="text-slate-500">Password</dt>
              <dd className="text-slate-600">Encrypted (BCrypt hash)</dd>
              <dt className="text-slate-500">Last Login (UTC)</dt>
              <dd className="text-slate-900 font-mono">
                {viewingUser.lastLoginAt
                  ? new Date(viewingUser.lastLoginAt).toISOString().slice(0, 19).replace('T', ' ')
                  : 'Never'}
              </dd>
              <dt className="text-slate-500">Created By</dt>
              <dd className="text-slate-900">{viewingUser.createdByName || 'System'}</dd>
              <dt className="text-slate-500">Creation Type</dt>
              <dd className="text-slate-900 font-medium">{viewingUser.creationType || 'Super Admin Created'}</dd>
              <dt className="text-slate-500">Created At (UTC)</dt>
              <dd className="text-slate-900 font-mono">
                {new Date(viewingUser.createdAt).toISOString().slice(0, 19).replace('T', ' ')}
              </dd>
              <dt className="text-slate-500">Last Modified By</dt>
              <dd className="text-slate-900">{viewingUser.updatedByName || '—'}</dd>
              <dt className="text-slate-500">Last Modified Date (UTC)</dt>
              <dd className="text-slate-900 font-mono">
                {viewingUser.updatedAt
                  ? new Date(viewingUser.updatedAt).toISOString().slice(0, 19).replace('T', ' ')
                  : '—'}
              </dd>
            </dl>
            {isSuperAdmin && (
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingUser;
                    setViewingUser(null);
                    setEditingUser({ ...target, newPassword: '' });
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C]"
                >
                  Edit / Reset Password
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {editingUser && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/25 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate(editingUser);
            }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Edit User</h2>
                <p className="text-xs text-slate-500">{editingUser.email}</p>
              </div>
              <button type="button" onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                required
                value={editingUser.fullName}
                onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Office</label>
              <select
                value={editingUser.officeId}
                onChange={(e) => setEditingUser({ ...editingUser, officeId: Number(e.target.value) })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
              >
                {offices
                  .filter((o) => o.isActive)
                  .map((o) => (
                    <option key={o.officeId} value={o.officeId}>
                      {o.officeCode} — {o.officeName}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
              <select
                value={editingUser.roleId}
                disabled={editingUser.roleId === 1}
                onChange={(e) => setEditingUser({ ...editingUser, roleId: Number(e.target.value) })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white disabled:bg-slate-50"
              >
                <option value={1}>SuperAdmin</option>
                <option value={2}>Admin</option>
                <option value={3}>Employee</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Link Employee (Optional)</label>
              <select
                value={editingUser.linkedEmployeeId ?? ''}
                onChange={(e) =>
                  setEditingUser({
                    ...editingUser,
                    linkedEmployeeId: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
              >
                <option value="">None (No Employee Link)</option>
                {empOptions?.items.map((emp) => (
                  <option key={emp.employeeId} value={emp.employeeId}>
                    {emp.employeeCode} — {emp.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reset Password (optional)</label>
              <input
                type="password"
                minLength={8}
                placeholder="Leave blank to keep current password"
                value={editingUser.newPassword || ''}
                onChange={(e) => setEditingUser({ ...editingUser, newPassword: e.target.value })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={editingUser.isActive}
                disabled={editingUser.roleId === 1}
                onChange={(e) => setEditingUser({ ...editingUser, isActive: e.target.checked })}
                className="rounded border-slate-300"
              />
              Active
            </label>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateMut.isPending}
                className="px-4 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C] disabled:opacity-50"
              >
                {updateMut.isPending ? 'Saving...' : 'Update User'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================ 3. PAGE TREE (SuperAdmin) ============================ */
export function PageTreeAdminPage() {
  const { refreshPageTree } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [parentPageId, setParentPageId] = useState<string>('');
  const [pageKey, setPageKey] = useState('');
  const [pageTitle, setPageTitle] = useState('');
  const [routePath, setRoutePath] = useState('');
  const [displayOrder, setDisplayOrder] = useState(1);
  const [editingPage, setEditingPage] = useState<PageDto | null>(null);
  const [pageStatusFilter, setPageStatusFilter] = useState<'active' | 'inactive' | 'all'>('all');
  const [treePage, setTreePage] = useState(1);
  const [treePageSize, setTreePageSize] = useState(10);

  const pageIsActive = pageStatusFilter === 'active' ? true : pageStatusFilter === 'inactive' ? false : undefined;

  const { data: pages } = useQuery({
    queryKey: ['pages-flat'],
    queryFn: async () => (await api.get<PageDto[]>('/pages')).data,
  });

  const { data: pagedTreePages } = useQuery({
    queryKey: ['pages-flat', 'paged', pageStatusFilter, treePage, treePageSize],
    queryFn: async () =>
      (
        await api.get<PagedResult<PageDto>>('/pages/paged', {
          params: { page: treePage, pageSize: treePageSize, isActive: pageIsActive },
        })
      ).data,
  });

  const visiblePages = pagedTreePages?.items;

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/pages', {
        parentPageId: parentPageId ? Number(parentPageId) : null,
        pageKey,
        pageTitle,
        routePath: routePath || null,
        iconName: 'FileText',
        displayOrder,
        isMenuVisible: true,
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['pages-flat'] });
      await refreshPageTree();
      setPageKey('');
      setPageTitle('');
      setRoutePath('');
      showToast('Page added to N-level tree');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const updateMut = useMutation({
    mutationFn: (p: PageDto) =>
      api.put(`/pages/${p.pageId}`, {
        parentPageId: p.parentPageId,
        pageTitle: p.pageTitle,
        routePath: p.routePath,
        iconName: p.iconName,
        displayOrder: p.displayOrder,
        isActive: p.isActive,
        isMenuVisible: p.isMenuVisible,
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['pages-flat'] });
      await refreshPageTree();
      setEditingPage(null);
      showToast('Page updated');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/pages/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['pages-flat'] });
      await refreshPageTree();
      showToast('Page removed');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">N-Level Page Tree</h1>
          <p className="text-xs text-slate-500 mt-0.5">Configure unlimited-depth navigation hierarchy</p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          {([
            { id: 'all', label: `All (${pages?.length ?? 0})` },
            { id: 'active', label: `Active (${pages?.filter((p) => p.isActive).length ?? 0})` },
            { id: 'inactive', label: `Inactive (${pages?.filter((p) => !p.isActive).length ?? 0})` },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPageStatusFilter(t.id)}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                pageStatusFilter === t.id ? 'bg-[#006837] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Parent Page</label>
          <select
            value={parentPageId}
            onChange={(e) => setParentPageId(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
          >
            <option value="">(Root Level)</option>
            {pages?.map((p) => (
              <option key={p.pageId} value={p.pageId}>
                {p.pageTitle} ({p.pageKey})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Page Key</label>
          <input
            required
            value={pageKey}
            onChange={(e) => setPageKey(e.target.value)}
            placeholder="hr.reports"
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-36"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
          <input
            required
            value={pageTitle}
            onChange={(e) => setPageTitle(e.target.value)}
            placeholder="HR Reports"
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-40"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Route Path</label>
          <input
            value={routePath}
            onChange={(e) => setRoutePath(e.target.value)}
            placeholder="/hr/reports"
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-40"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Order</label>
          <input
            type="number"
            value={displayOrder}
            onChange={(e) => setDisplayOrder(Number(e.target.value))}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-20"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" /> Add Page
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
            <tr>
              <th className="px-4 py-3">Key</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Route</th>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visiblePages?.map((p) => (
              <tr key={p.pageId}>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.pageKey}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{p.pageTitle}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{p.routePath || '— (Group)'}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{p.displayOrder}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 text-[11px] rounded-full border ${
                      p.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {p.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      onClick={() => updateMut.mutate({ ...p, isActive: !p.isActive })}
                      title={p.isActive ? 'Set Inactive' : 'Set Active'}
                      className={`p-1.5 rounded ${
                        p.isActive
                          ? 'text-emerald-600 hover:bg-amber-50 hover:text-amber-700'
                          : 'text-slate-400 hover:bg-emerald-50 hover:text-emerald-700'
                      }`}
                    >
                      <Power className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setEditingPage({ ...p })}
                      title="Edit Page"
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => deleteMut.mutate(p.pageId)}
                      title="Delete Page"
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <PaginationBar
          page={treePage}
          pageSize={treePageSize}
          totalCount={pagedTreePages?.totalCount ?? 0}
          onPageChange={setTreePage}
          onPageSizeChange={(sz) => {
            setTreePageSize(sz);
            setTreePage(1);
          }}
        />
      </div>

      {editingPage && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/25 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate(editingPage);
            }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Edit Page</h2>
                <p className="text-xs text-slate-500 font-mono">{editingPage.pageKey}</p>
              </div>
              <button type="button" onClick={() => setEditingPage(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Parent Page</label>
              <select
                value={editingPage.parentPageId ?? ''}
                onChange={(e) =>
                  setEditingPage({ ...editingPage, parentPageId: e.target.value ? Number(e.target.value) : null })
                }
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
              >
                <option value="">(Root Level)</option>
                {pages
                  ?.filter((x) => x.pageId !== editingPage.pageId)
                  .map((x) => (
                    <option key={x.pageId} value={x.pageId}>
                      {x.pageTitle} ({x.pageKey})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Page Title</label>
              <input
                required
                value={editingPage.pageTitle}
                onChange={(e) => setEditingPage({ ...editingPage, pageTitle: e.target.value })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Route Path</label>
              <input
                value={editingPage.routePath || ''}
                onChange={(e) => setEditingPage({ ...editingPage, routePath: e.target.value || null })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Display Order</label>
              <input
                type="number"
                value={editingPage.displayOrder}
                onChange={(e) => setEditingPage({ ...editingPage, displayOrder: Number(e.target.value) })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
              />
            </div>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={editingPage.isActive}
                  onChange={(e) => setEditingPage({ ...editingPage, isActive: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Active
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={editingPage.isMenuVisible}
                  onChange={(e) => setEditingPage({ ...editingPage, isMenuVisible: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Show in Menu
              </label>
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPage(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateMut.isPending}
                className="px-4 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C] disabled:opacity-50"
              >
                {updateMut.isPending ? 'Saving...' : 'Update Page'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================ 4. ROLE PERMISSIONS MATRIX ============================ */
export function PermissionsMatrixPage() {
  const { offices } = useAuth();
  const { showToast } = useToast();
  const [roleId, setRoleId] = useState(2);
  const [officeId, setOfficeId] = useState<number>(offices[0]?.officeId || 1);
  const [matrix, setMatrix] = useState<RolePagePermission[]>([]);

  const { data: roles } = useQuery({
    queryKey: ['rbac-roles'],
    queryFn: async () => (await api.get<RoleDto[]>('/permissions/roles')).data,
  });

  const { data: serverMatrix, refetch } = useQuery({
    queryKey: ['rbac-matrix', roleId, officeId],
    queryFn: async () =>
      (await api.get<RolePagePermission[]>('/permissions/matrix', { params: { roleId, officeId } })).data,
  });

  useEffect(() => {
    if (serverMatrix) setMatrix(serverMatrix);
  }, [serverMatrix]);

  type PermField = 'canView' | 'canCreate' | 'canEdit' | 'canDelete' | 'canExport';
  const PERM_FIELDS: { field: PermField; label: string }[] = [
    { field: 'canView', label: 'View' },
    { field: 'canCreate', label: 'Create' },
    { field: 'canEdit', label: 'Edit' },
    { field: 'canDelete', label: 'Delete' },
    { field: 'canExport', label: 'Export' },
  ];

  const toggle = (pageId: number, field: PermField) => {
    if (roleId === 1) return;
    setMatrix((prev) => prev.map((r) => (r.pageId === pageId ? { ...r, [field]: !r[field] } : r)));
  };

  const toggleAllPermissions = (enabled: boolean) => {
    if (roleId === 1) return;
    setMatrix((prev) =>
      prev.map((r) => ({
        ...r,
        canView: enabled,
        canCreate: enabled,
        canEdit: enabled,
        canDelete: enabled,
        canExport: enabled,
      }))
    );
  };

  const toggleColumn = (field: PermField) => {
    if (roleId === 1 || matrix.length === 0) return;
    const allChecked = matrix.every((r) => r[field]);
    setMatrix((prev) => prev.map((r) => ({ ...r, [field]: !allChecked })));
  };

  const toggleRowAll = (pageId: number) => {
    if (roleId === 1) return;
    setMatrix((prev) =>
      prev.map((r) => {
        if (r.pageId !== pageId) return r;
        const allChecked = r.canView && r.canCreate && r.canEdit && r.canDelete && r.canExport;
        const next = !allChecked;
        return { ...r, canView: next, canCreate: next, canEdit: next, canDelete: next, canExport: next };
      })
    );
  };

  const allMatrixEnabled =
    matrix.length > 0 &&
    matrix.every((r) => r.canView && r.canCreate && r.canEdit && r.canDelete && r.canExport);

  const saveMut = useMutation({
    mutationFn: () =>
      api.put('/permissions/matrix', {
        officeId,
        roleId,
        permissions: matrix.map((m) => ({
          pageId: m.pageId,
          canView: m.canView,
          canCreate: m.canCreate,
          canEdit: m.canEdit,
          canDelete: m.canDelete,
          canExport: m.canExport,
        })),
      }),
    onSuccess: () => {
      refetch();
      showToast('Role permissions updated for selected office');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Role Permissions Matrix</h1>
          <p className="text-xs text-slate-500 mt-0.5">Office-aware N-level page access control (3 fixed roles)</p>
        </div>
        {roleId !== 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleAllPermissions(!allMatrixEnabled)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                allMatrixEnabled
                  ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                  : 'border-emerald-200 bg-emerald-50 text-[#01411C] hover:bg-emerald-100'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              {allMatrixEnabled ? 'Disable All Permissions' : 'Enable All Permissions'}
            </button>
            <button
              onClick={() => saveMut.mutate()}
              disabled={saveMut.isPending}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              <Save className="h-3.5 w-3.5" /> Save Matrix
            </button>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Role (Fixed 3)</label>
          <select
            value={roleId}
            onChange={(e) => setRoleId(Number(e.target.value))}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
          >
            {roles?.map((r) => (
              <option key={r.roleId} value={r.roleId}>
                {r.roleName}
              </option>
            ))}
          </select>
        </div>
        {roleId !== 1 && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Office</label>
            <select
              value={officeId}
              onChange={(e) => setOfficeId(Number(e.target.value))}
              className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
            >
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
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
            <tr>
              <th className="px-4 py-3">Page Hierarchy</th>
              {PERM_FIELDS.map(({ field, label }) => {
                const colAllChecked = matrix.length > 0 && matrix.every((r) => r[field]);
                return (
                  <th key={field} className="px-4 py-3 text-center">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={colAllChecked}
                        disabled={roleId === 1 || matrix.length === 0}
                        onChange={() => toggleColumn(field)}
                        title={`Toggle all ${label}`}
                        className="rounded border-slate-300 text-[#006837] focus:ring-[#006837]"
                      />
                      <span>{label}</span>
                    </label>
                  </th>
                );
              })}
              <th className="px-4 py-3 text-center">All</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {matrix.map((row) => {
              const rowAllChecked =
                row.canView && row.canCreate && row.canEdit && row.canDelete && row.canExport;
              return (
                <tr key={row.pageId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 text-sm text-slate-900">
                    <span style={{ paddingLeft: row.treeLevel * 20 }} className="inline-flex items-center gap-2">
                      {row.treeLevel > 0 && <span className="text-slate-300">└─</span>}
                      <span className={row.treeLevel === 0 ? 'font-medium' : ''}>{row.pageTitle}</span>
                      <span className="text-[11px] font-mono text-slate-400">({row.pageKey})</span>
                    </span>
                  </td>
                  {PERM_FIELDS.map(({ field }) => (
                    <td key={field} className="px-4 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={row[field]}
                        disabled={roleId === 1}
                        onChange={() => toggle(row.pageId, field)}
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                      />
                    </td>
                  ))}
                  <td className="px-4 py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={rowAllChecked}
                      disabled={roleId === 1}
                      onChange={() => toggleRowAll(row.pageId)}
                      title="Toggle all permissions for this page"
                      className="rounded border-slate-300 text-[#006837] focus:ring-[#006837]"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ============================ 5. AUDIT LOGS ============================ */
export function AuditLogsPage() {
  const { activeOfficeId } = useAuth();
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [fromLocal, setFromLocal] = useState('');
  const [toLocal, setToLocal] = useState('');
  const [exporting, setExporting] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [logTab, setLogTab] = useState<'audit' | 'email'>('audit');
  const [emailPage, setEmailPage] = useState(1);
  const [emailStatus, setEmailStatus] = useState('');
  const [emailSearch, setEmailSearch] = useState('');

  const fromUtc = fromLocal ? new Date(fromLocal).toISOString() : undefined;
  const toUtc = toLocal ? new Date(toLocal).toISOString() : undefined;

  const filterParams = {
    search: search || undefined,
    action: actionFilter || undefined,
    entityName: entityFilter || undefined,
    userId: userFilter ? Number(userFilter) : undefined,
    fromUtc,
    toUtc,
  };

  const { data: facets } = useQuery({
    queryKey: ['audit-log-facets', activeOfficeId],
    queryFn: async () => (await api.get<AuditLogFacets>('/audit-logs/facets')).data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', activeOfficeId, page, pageSize, search, actionFilter, entityFilter, userFilter, fromLocal, toLocal],
    queryFn: async () =>
      (
        await api.get<PagedResult<AuditLog>>('/audit-logs', {
          params: { page, pageSize, ...filterParams },
        })
      ).data,
    enabled: logTab === 'audit',
  });

  const { data: emailLogsData, isLoading: emailLogsLoading } = useQuery({
    queryKey: ['email-delivery-logs', activeOfficeId, emailPage, emailStatus, emailSearch],
    queryFn: async () =>
      (
        await api.get<PagedResult<EmailDeliveryLog>>('/email-logs', {
          params: {
            page: emailPage,
            pageSize: 20,
            status: emailStatus || undefined,
            search: emailSearch || undefined,
          },
        })
      ).data,
    enabled: logTab === 'email',
  });

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const res = await api.get<Blob>('/audit-logs/export-excel', {
        params: filterParams,
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PPRA_Audit_Logs_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Audit logs exported to Excel');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const res = (
        await api.get<PagedResult<AuditLog>>('/audit-logs', {
          params: { page: 1, pageSize: 1000, ...filterParams },
        })
      ).data;
      const summary = [
        actionFilter ? `Action: ${actionFilter}` : 'All Actions',
        entityFilter ? `Entity: ${entityFilter}` : 'All Entities',
        fromLocal || toLocal ? `Range: ${fromLocal || '...'} to ${toLocal || '...'}` : 'All Dates',
      ].join(' · ');
      await downloadAuditLogsPdf(res.items, summary);
      showToast(`Exported ${res.items.length} audit log(s) to PDF`);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setExporting(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setActionFilter('');
    setEntityFilter('');
    setUserFilter('');
    setFromLocal('');
    setToLocal('');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Audit Logs</h1>
          <p className="text-xs text-slate-500 mt-0.5">Immutable security and data change history</p>
        </div>

        {logTab === 'audit' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#01411C] bg-emerald-50 border border-[#006837]/30 rounded-lg hover:bg-emerald-100 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> Export PDF
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
            </button>
          </div>
        )}
      </div>

      {/* Tabs: Audit Logs vs Email Delivery Logs */}
      <div className="flex gap-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setLogTab('audit')}
          className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
            logTab === 'audit' ? 'border-[#006837] text-[#01411C]' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Audit Logs
        </button>
        <button
          type="button"
          onClick={() => setLogTab('email')}
          className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
            logTab === 'email' ? 'border-[#006837] text-[#01411C]' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Email Delivery Logs
        </button>
      </div>

      {logTab === 'email' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap gap-3 items-center">
            <input
              value={emailSearch}
              onChange={(e) => {
                setEmailSearch(e.target.value);
                setEmailPage(1);
              }}
              placeholder="Search recipient, subject, or error..."
              className="flex-1 min-w-[200px] text-xs border border-slate-200 rounded-lg px-3 py-1.5"
            />
            <select
              value={emailStatus}
              onChange={(e) => {
                setEmailStatus(e.target.value);
                setEmailPage(1);
              }}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
            >
              <option value="">All Statuses</option>
              <option value="Sent">Sent</option>
              <option value="Failed">Failed</option>
              <option value="Skipped">Skipped</option>
            </select>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-medium text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp (UTC)</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Message ID / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {emailLogsLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">Loading email logs...</td>
                  </tr>
                ) : !emailLogsData?.items.length ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">No email delivery logs recorded yet.</td>
                  </tr>
                ) : (
                  emailLogsData.items.map((el) => (
                    <tr key={el.emailLogId}>
                      <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap">
                        {new Date(el.createdAtUtc).toISOString().replace('T', ' ').slice(0, 19)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-800">{el.recipientEmail}</td>
                      <td className="px-4 py-2.5 text-slate-700">{el.subject}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] border ${
                            el.status === 'Sent'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : el.status === 'Failed'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {el.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 font-mono max-w-xs truncate" title={el.errorMessage || el.providerMessageId || ''}>
                        {el.providerMessageId || el.errorMessage || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <PaginationBar
              page={emailPage}
              pageSize={20}
              totalCount={emailLogsData?.totalCount ?? 0}
              onPageChange={setEmailPage}
            />
          </div>
        </div>
      )}

      {logTab === 'audit' && (
      <>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Search</label>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="User, email, entity, details, IP..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Action</label>
          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
          >
            <option value="">All Actions</option>
            {facets?.actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Entity</label>
          <select
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              setPage(1);
            }}
            className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
          >
            <option value="">All Entities</option>
            {facets?.entities.map((en) => (
              <option key={en} value={en}>
                {en}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">User</label>
          <select
            value={userFilter}
            onChange={(e) => {
              setUserFilter(e.target.value);
              setPage(1);
            }}
            className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
          >
            <option value="">All Users</option>
            {facets?.users.map((u) => (
              <option key={u.userId} value={u.userId}>
                {u.fullName} ({u.email})
              </option>
            ))}
          </select>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={clearFilters}
            className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Clear Filters
          </button>
        </div>
        <div className="lg:col-span-3">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">From Date &amp; Time</label>
          <input
            type="datetime-local"
            value={fromLocal}
            onChange={(e) => {
              setFromLocal(e.target.value);
              setPage(1);
            }}
            className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
          />
        </div>
        <div className="lg:col-span-3">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">To Date &amp; Time</label>
          <input
            type="datetime-local"
            value={toLocal}
            onChange={(e) => {
              setToLocal(e.target.value);
              setPage(1);
            }}
            className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 font-medium text-slate-500">
              <tr>
                <th className="px-4 py-3">Timestamp (UTC)</th>
                <th className="px-4 py-3">Requested By</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading audit logs...
                  </td>
                </tr>
              ) : !data?.items.length ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No audit logs match the selected filters.
                  </td>
                </tr>
              ) : (
                data.items.map((log) => (
                  <tr
                    key={log.auditLogId}
                    onClick={() => setSelectedLog(log)}
                    className="cursor-pointer hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-2.5 text-slate-500 font-mono whitespace-nowrap">
                      {new Date(log.timestampUtc).toISOString().replace('T', ' ').slice(0, 19)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800">
                      <div className="font-medium text-slate-900">{log.userFullName || log.userEmail || 'System'}</div>
                      {log.userFullName && log.userEmail && (
                        <div className="text-[11px] text-slate-500 font-mono">{log.userEmail}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">{log.action}</span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {log.entityName} #{log.entityId}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 max-w-xs truncate" title={log.newValues || log.oldValues || ''}>
                      {log.newValues || log.oldValues || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 font-mono">{log.ipAddress || '—'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLog(log);
                        }}
                        className="p-1 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                        title="View Full Log Details"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalCount={data?.totalCount ?? 0}
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
          pageSizeOptions={[10, 20, 50, 100]}
        />
      </div>

      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4">
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Audit Log #{selectedLog.auditLogId} — {selectedLog.action}
                </h2>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  {new Date(selectedLog.timestampUtc).toISOString().replace('T', ' ').slice(0, 19)} UTC ·{' '}
                  {new Date(selectedLog.timestampUtc).toLocaleString()} (Local)
                </p>
              </div>
              <button onClick={() => setSelectedLog(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-y-2 text-xs">
              <dt className="text-slate-500">User Name</dt>
              <dd className="font-medium text-slate-900">{selectedLog.userFullName || 'System'}</dd>
              <dt className="text-slate-500">User Email / ID</dt>
              <dd className="font-mono text-slate-800">
                {selectedLog.userEmail || '—'} {selectedLog.userId ? `(ID: ${selectedLog.userId})` : ''}
              </dd>
              <dt className="text-slate-500">Entity</dt>
              <dd className="font-medium text-slate-800">
                {selectedLog.entityName} #{selectedLog.entityId || '—'}
              </dd>
              <dt className="text-slate-500">IP Address</dt>
              <dd className="font-mono text-slate-800">{selectedLog.ipAddress || '—'}</dd>
            </dl>
            {selectedLog.oldValues && (
              <div>
                <div className="text-[11px] font-medium text-slate-500 mb-1">Old Values</div>
                <pre className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-[11px] text-slate-700 whitespace-pre-wrap break-all max-h-36 overflow-y-auto">
                  {selectedLog.oldValues}
                </pre>
              </div>
            )}
            {selectedLog.newValues && (
              <div>
                <div className="text-[11px] font-medium text-slate-500 mb-1">New Values</div>
                <pre className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-[11px] text-slate-700 whitespace-pre-wrap break-all max-h-36 overflow-y-auto">
                  {selectedLog.newValues}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
