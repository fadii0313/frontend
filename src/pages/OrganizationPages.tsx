import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import type { Department, Designation } from '../types/api';

export function DepartmentsPage() {
  const { user, offices, activeOfficeId, getPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const perm = getPermission('hr.departments');

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [officeId, setOfficeId] = useState<number>(activeOfficeId || user?.officeId || 1);

  const { data } = useQuery({
    queryKey: ['departments', activeOfficeId],
    queryFn: async () => (await api.get<Department[]>('/departments')).data,
  });

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/departments', {
        officeId: user?.roleId === 1 ? officeId : undefined,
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
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Departments</h1>
        <p className="text-xs text-slate-500 mt-0.5">Office-scoped organizational units</p>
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Office</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.map((d) => (
              <tr key={d.departmentId} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono text-xs">{d.departmentCode}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{d.departmentName}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{d.officeName}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{d.description || '—'}</td>
                <td className="px-4 py-3 text-right">
                  {perm?.canDelete && (
                    <button
                      onClick={() => deleteMut.mutate(d.departmentId)}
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

export function DesignationsPage() {
  const { user, offices, activeOfficeId, getPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const perm = getPermission('hr.designations');

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [rank, setRank] = useState(2);
  const [officeId, setOfficeId] = useState<number>(activeOfficeId || user?.officeId || 1);

  const { data } = useQuery({
    queryKey: ['designations', activeOfficeId],
    queryFn: async () => (await api.get<Designation[]>('/designations')).data,
  });

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/designations', {
        officeId: user?.roleId === 1 ? officeId : undefined,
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
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Designations</h1>
        <p className="text-xs text-slate-500 mt-0.5">Job titles and hierarchy ranks per office</p>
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Designation</th>
              <th className="px-4 py-3">Office</th>
              <th className="px-4 py-3">Rank</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.map((d) => (
              <tr key={d.designationId} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono text-xs">{d.designationCode}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{d.designationName}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{d.officeName}</td>
                <td className="px-4 py-3 text-xs text-slate-600">Level {d.levelRank}</td>
                <td className="px-4 py-3 text-right">
                  {perm?.canDelete && (
                    <button
                      onClick={() => deleteMut.mutate(d.designationId)}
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
