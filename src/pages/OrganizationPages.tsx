import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Power, Trash2, X } from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import type { Department, Designation, PagedResult } from '../types/api';

export function DepartmentsPage() {
  const { user, offices, activeOfficeId } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const isSuperAdmin = user?.roleId === 1;

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [officeId, setOfficeId] = useState<number>(activeOfficeId || user?.officeId || 1);
  const [editing, setEditing] = useState<Department | null>(null);
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const isActiveParam = statusFilter === 'active' ? true : statusFilter === 'inactive' ? false : undefined;

  const { data: pagedData } = useQuery({
    queryKey: ['departments', activeOfficeId, statusFilter, page, pageSize],
    queryFn: async () =>
      (
        await api.get<PagedResult<Department>>('/departments/paged', {
          params: { page, pageSize, isActive: isActiveParam },
        })
      ).data,
  });

  const visibleDepts = pagedData?.items;

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/departments', {
        officeId: isSuperAdmin ? officeId : undefined,
        departmentCode: code,
        departmentName: name,
        description: desc || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] });
      setCode('');
      setName('');
      setDesc('');
      showToast('Department created');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const updateMut = useMutation({
    mutationFn: (d: Department) =>
      api.put(`/departments/${d.departmentId}`, {
        departmentName: d.departmentName,
        description: d.description,
        isActive: d.isActive,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] });
      setEditing(null);
      showToast('Department updated');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/departments/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] });
      showToast('Department removed');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Departments</h1>
          <p className="text-xs text-slate-500 mt-0.5">Office-scoped organizational units</p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          {([
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'inactive', label: 'Inactive' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setStatusFilter(t.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                statusFilter === t.id ? 'bg-[#006837] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {isSuperAdmin && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end"
        >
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
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Code</label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ENG"
              className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-28"
            />
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-medium text-slate-700 mb-1">Department Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Engineering"
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Optional description"
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
            />
          </div>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C]"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Office</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Status</th>
                {isSuperAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleDepts?.map((d) => (
                <tr key={d.departmentId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs">{d.departmentCode}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{d.departmentName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{d.officeName}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{d.description || '—'}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 text-[11px] rounded-full border ${
                        d.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {d.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {isSuperAdmin && (
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => updateMut.mutate({ ...d, isActive: !d.isActive })}
                          title={d.isActive ? 'Set Inactive' : 'Set Active'}
                          className={`p-1.5 rounded ${
                            d.isActive
                              ? 'text-emerald-600 hover:bg-amber-50 hover:text-amber-700'
                              : 'text-slate-400 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setEditing({ ...d })}
                          title="Edit Department"
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete department ${d.departmentName}?`)) {
                              deleteMut.mutate(d.departmentId);
                            }
                          }}
                          title="Delete Department"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalCount={pagedData?.totalCount ?? 0}
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>

      {editing && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/25 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate(editing);
            }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Edit Department</h2>
                <p className="text-xs text-slate-500 font-mono">
                  {editing.departmentCode} · {editing.officeName}
                </p>
              </div>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department Name</label>
              <input
                required
                value={editing.departmentName}
                onChange={(e) => setEditing({ ...editing, departmentName: e.target.value })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
              <input
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value || null })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={editing.isActive}
                onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                className="rounded border-slate-300"
              />
              Active
            </label>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateMut.isPending}
                className="px-4 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C] disabled:opacity-50"
              >
                {updateMut.isPending ? 'Saving...' : 'Update Department'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function DesignationsPage() {
  const { user, offices, activeOfficeId } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const isSuperAdmin = user?.roleId === 1;

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [rank, setRank] = useState(2);
  const [officeId, setOfficeId] = useState<number>(activeOfficeId || user?.officeId || 1);
  const [editing, setEditing] = useState<Designation | null>(null);
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const isActiveParam = statusFilter === 'active' ? true : statusFilter === 'inactive' ? false : undefined;

  const { data: pagedData } = useQuery({
    queryKey: ['designations', activeOfficeId, statusFilter, page, pageSize],
    queryFn: async () =>
      (
        await api.get<PagedResult<Designation>>('/designations/paged', {
          params: { page, pageSize, isActive: isActiveParam },
        })
      ).data,
  });

  const visibleDesigs = pagedData?.items;

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/designations', {
        officeId: isSuperAdmin ? officeId : undefined,
        designationCode: code,
        designationName: name,
        levelRank: rank,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['designations'] });
      setCode('');
      setName('');
      showToast('Designation created');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const updateMut = useMutation({
    mutationFn: (d: Designation) =>
      api.put(`/designations/${d.designationId}`, {
        designationName: d.designationName,
        levelRank: d.levelRank,
        isActive: d.isActive,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['designations'] });
      setEditing(null);
      showToast('Designation updated');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/designations/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['designations'] });
      showToast('Designation removed');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Designations</h1>
          <p className="text-xs text-slate-500 mt-0.5">Job titles and hierarchy ranks per office</p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          {([
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'inactive', label: 'Inactive' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setStatusFilter(t.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                statusFilter === t.id ? 'bg-[#006837] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {isSuperAdmin && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end"
        >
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
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Code</label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="SSE"
              className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-28"
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Senior Software Engineer"
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Rank (1-20)</label>
            <input
              type="number"
              min={1}
              max={20}
              value={rank}
              onChange={(e) => setRank(Number(e.target.value))}
              className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-24"
            />
          </div>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C]"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Office</th>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Status</th>
                {isSuperAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleDesigs?.map((d) => (
                <tr key={d.designationId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs">{d.designationCode}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{d.designationName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{d.officeName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">Level {d.levelRank}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 text-[11px] rounded-full border ${
                        d.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {d.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {isSuperAdmin && (
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => updateMut.mutate({ ...d, isActive: !d.isActive })}
                          title={d.isActive ? 'Set Inactive' : 'Set Active'}
                          className={`p-1.5 rounded ${
                            d.isActive
                              ? 'text-emerald-600 hover:bg-amber-50 hover:text-amber-700'
                              : 'text-slate-400 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setEditing({ ...d })}
                          title="Edit Designation"
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete designation ${d.designationName}?`)) {
                              deleteMut.mutate(d.designationId);
                            }
                          }}
                          title="Delete Designation"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalCount={pagedData?.totalCount ?? 0}
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>

      {editing && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/25 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate(editing);
            }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Edit Designation</h2>
                <p className="text-xs text-slate-500 font-mono">
                  {editing.designationCode} · {editing.officeName}
                </p>
              </div>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Designation Title</label>
              <input
                required
                value={editing.designationName}
                onChange={(e) => setEditing({ ...editing, designationName: e.target.value })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Level Rank (1-20)</label>
              <input
                type="number"
                min={1}
                max={20}
                required
                value={editing.levelRank}
                onChange={(e) => setEditing({ ...editing, levelRank: Number(e.target.value) })}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={editing.isActive}
                onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                className="rounded border-slate-300"
              />
              Active
            </label>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateMut.isPending}
                className="px-4 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C] disabled:opacity-50"
              >
                {updateMut.isPending ? 'Saving...' : 'Update Designation'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
