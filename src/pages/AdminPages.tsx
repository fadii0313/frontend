import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Power, Save, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import type {
  AuditLog,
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
    city: '',
    country: 'Pakistan',
    address: '',
    phone: '',
    email: '',
    timeZone: 'Asia/Karachi',
    currencyCode: 'PKR',
    isHeadOffice: false,
  });

  const [editingOffice, setEditingOffice] = useState<Office | null>(null);

  const { data: offices } = useQuery({
    queryKey: ['offices-admin'],
    queryFn: async () => (await api.get<Office[]>('/offices')).data,
  });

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
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Offices & Branches</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Creating a new office automatically provisions default Departments, Designations, and Role Permissions.
        </p>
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
          <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
          <input
            required
            placeholder="Karachi"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
          />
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
            {offices?.map((o) => (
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
                <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                <input
                  required
                  value={editingOffice.city}
                  onChange={(e) => setEditingOffice({ ...editingOffice, city: e.target.value })}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Country</label>
                <input
                  required
                  value={editingOffice.country}
                  onChange={(e) => setEditingOffice({ ...editingOffice, country: e.target.value })}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
                />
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
  const perm = getPermission('admin.users');

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState(3);
  const [officeId, setOfficeId] = useState(activeOfficeId || user?.officeId || 1);

  const { data } = useQuery({
    queryKey: ['users', activeOfficeId],
    queryFn: async () => (await api.get<PagedResult<UserDto>>('/users?page=1&pageSize=50')).data,
  });

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/users', {
        officeId: user?.roleId === 1 ? officeId : undefined,
        roleId,
        email,
        fullName,
        password,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setEmail('');
      setFullName('');
      setPassword('');
      showToast('User created');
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
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Users</h1>
        <p className="text-xs text-slate-500 mt-0.5">Strictly 3 fixed roles: SuperAdmin, Admin, Employee</p>
      </div>

      {perm?.canCreate && (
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
                {offices.map((o) => (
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
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Office</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.items.map((u) => (
              <tr key={u.userId}>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900">{u.fullName}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </td>
                <td className="px-4 py-3 text-xs font-medium text-slate-700">{u.roleName}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{u.officeName}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 text-[11px] rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {u.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {perm?.canDelete && u.roleId !== 1 && (
                    <button
                      onClick={() => deleteMut.mutate(u.userId)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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

  const { data: pages } = useQuery({
    queryKey: ['pages-flat'],
    queryFn: async () => (await api.get<PageDto[]>('/pages')).data,
  });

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
      <div>
        <h1 className="text-xl font-semibold text-slate-900">N-Level Page Tree</h1>
        <p className="text-xs text-slate-500 mt-0.5">Configure unlimited-depth navigation hierarchy</p>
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
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pages?.map((p) => (
              <tr key={p.pageId}>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.pageKey}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{p.pageTitle}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{p.routePath || '— (Group)'}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{p.displayOrder}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => deleteMut.mutate(p.pageId)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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

  const toggle = (pageId: number, field: keyof Pick<RolePagePermission, 'canView' | 'canCreate' | 'canEdit' | 'canDelete' | 'canExport'>) => {
    if (roleId === 1) return;
    setMatrix((prev) => prev.map((r) => (r.pageId === pageId ? { ...r, [field]: !r[field] } : r)));
  };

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
          <button
            onClick={() => saveMut.mutate()}
            disabled={saveMut.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            <Save className="h-3.5 w-3.5" /> Save Matrix
          </button>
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
              {offices.map((o) => (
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
              <th className="px-4 py-3 text-center">View</th>
              <th className="px-4 py-3 text-center">Create</th>
              <th className="px-4 py-3 text-center">Edit</th>
              <th className="px-4 py-3 text-center">Delete</th>
              <th className="px-4 py-3 text-center">Export</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {matrix.map((row) => (
              <tr key={row.pageId} className="hover:bg-slate-50/70">
                <td className="px-4 py-2.5 text-sm text-slate-900">
                  <span style={{ paddingLeft: row.treeLevel * 20 }} className="inline-flex items-center gap-2">
                    {row.treeLevel > 0 && <span className="text-slate-300">└─</span>}
                    <span className={row.treeLevel === 0 ? 'font-medium' : ''}>{row.pageTitle}</span>
                    <span className="text-[11px] font-mono text-slate-400">({row.pageKey})</span>
                  </span>
                </td>
                {(['canView', 'canCreate', 'canEdit', 'canDelete', 'canExport'] as const).map((field) => (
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ============================ 5. AUDIT LOGS ============================ */
export function AuditLogsPage() {
  const { activeOfficeId } = useAuth();
  const [page, setPage] = useState(1);

  const { data } = useQuery({
    queryKey: ['audit-logs', activeOfficeId, page],
    queryFn: async () => (await api.get<PagedResult<AuditLog>>(`/audit-logs?page=${page}&pageSize=25`)).data,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Audit Logs</h1>
        <p className="text-xs text-slate-500 mt-0.5">Immutable security and data change history</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 font-medium text-slate-500">
            <tr>
              <th className="px-4 py-3">Timestamp (UTC)</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.items.map((log) => (
              <tr key={log.auditLogId}>
                <td className="px-4 py-2.5 text-slate-500 font-mono">
                  {new Date(log.timestampUtc).toISOString().replace('T', ' ').slice(0, 19)}
                </td>
                <td className="px-4 py-2.5 text-slate-800">{log.userEmail || 'System'}</td>
                <td className="px-4 py-2.5">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">{log.action}</span>
                </td>
                <td className="px-4 py-2.5 text-slate-700">
                  {log.entityName} #{log.entityId}
                </td>
                <td className="px-4 py-2.5 text-slate-500 font-mono">{log.ipAddress || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {data && data.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page {data.page} of {data.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-2.5 py-1 border border-slate-200 rounded disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 border border-slate-200 rounded disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
