import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import type { Department, EmployeeDetail, EmployeeListItem, PagedResult } from '../types/api';

export function EmployeesPage() {
  const { activeOfficeId, getPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const perm = getPermission('hr.employees');
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['employees', activeOfficeId, page, search, departmentId, status],
    queryFn: async () =>
      (
        await api.get<PagedResult<EmployeeListItem>>('/employees', {
          params: {
            page,
            pageSize: 15,
            search: search || undefined,
            departmentId: departmentId ? Number(departmentId) : undefined,
            status: status || undefined,
          },
        })
      ).data,
  });

  const { data: departments } = useQuery({
    queryKey: ['departments', activeOfficeId],
    queryFn: async () => (await api.get<Department[]>('/departments')).data,
  });

  const { data: detail } = useQuery({
    queryKey: ['employee-detail', selectedId],
    queryFn: async () => (await api.get<EmployeeDetail>(`/employees/${selectedId}`)).data,
    enabled: selectedId !== null,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/employees/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      showToast('Employee archived');
      setSelectedId(null);
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const handleExport = async () => {
    try {
      const res = await api.get('/employees/export', {
        params: { search: search || undefined, departmentId: departmentId || undefined, status: status || undefined },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `employees-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Employees</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {data ? `${data.totalCount} total records in current scope` : 'Employee master directory'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {perm?.canExport && (
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          )}
          {perm?.canCreate && (
            <Link
              to="/employees/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Onboard Employee
            </Link>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, code, email, phone..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        </div>
        <select
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value);
            setPage(1);
          }}
          className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
        >
          <option value="">All Departments</option>
          {departments?.map((d) => (
            <option key={d.departmentId} value={d.departmentId}>
              {d.departmentName}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Probation">Probation</option>
          <option value="OnLeave">On Leave</option>
          <option value="Resigned">Resigned</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">CNIC</th>
                <th className="px-4 py-3">Office / Dept</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                    Loading employees...
                  </td>
                </tr>
              ) : !data?.items.length ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                    No employees found.
                  </td>
                </tr>
              ) : (
                data.items.map((emp) => (
                  <tr key={emp.employeeId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{emp.employeeCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{emp.fullName}</div>
                      <div className="text-xs text-slate-500">{emp.officialEmail}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{emp.maskedCnic}</td>
                    <td className="px-4 py-3 text-xs">
                      <div className="text-slate-900">{emp.departmentName}</div>
                      <div className="text-slate-500">{emp.officeName}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{emp.designationName}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 text-[11px] font-medium rounded-full ${
                          emp.employmentStatus === 'Active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {emp.employmentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setSelectedId(emp.employeeId)}
                          title="View Details"
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {perm?.canEdit && (
                          <Link
                            to={`/employees/${emp.employeeId}/edit`}
                            title="Edit"
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                        )}
                        {perm?.canDelete && (
                          <button
                            onClick={() => {
                              if (confirm(`Archive employee ${emp.fullName}?`)) {
                                deleteMutation.mutate(emp.employeeId);
                              }
                            }}
                            title="Archive"
                            className="p-1.5 text-slate-500 hover:text-red-600 rounded hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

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

      {/* Slide-over Detail Drawer */}
      {selectedId !== null && detail && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/20">
          <div className="w-full max-w-lg bg-white h-full border-l border-slate-200 p-6 overflow-y-auto shadow-lg">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 text-sm font-semibold text-slate-600">
                  {detail.profilePhotoUrl ? (
                    <img src={detail.profilePhotoUrl} alt={detail.fullName} className="h-full w-full object-cover" />
                  ) : (
                    detail.fullName.charAt(0).toUpperCase()
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{detail.fullName}</h2>
                  <p className="text-xs text-slate-500">
                    {detail.employeeCode} · {detail.designationName} · {detail.officeName}
                  </p>
                </div>
              </div>
              <button onClick={() => setSelectedId(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            {detail.isSensitiveDataMasked && (
              <div className="mt-4 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Sensitive PII (CNIC & Bank Account) is masked for your role.
              </div>
            )}

            <dl className="mt-5 grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
              <div>
                <dt className="text-slate-500">Father / Spouse</dt>
                <dd className="text-slate-900 font-medium mt-0.5">{detail.fatherOrSpouseName}</dd>
              </div>
              <div>
                <dt className="text-slate-500">CNIC</dt>
                <dd className="text-slate-900 font-mono mt-0.5">{detail.cnic}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Official Email</dt>
                <dd className="text-slate-900 mt-0.5">{detail.officialEmail}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Phone</dt>
                <dd className="text-slate-900 mt-0.5">{detail.phoneNumber}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Department</dt>
                <dd className="text-slate-900 mt-0.5">{detail.departmentName}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Joining Date</dt>
                <dd className="text-slate-900 mt-0.5">{detail.joiningDate}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Bank</dt>
                <dd className="text-slate-900 mt-0.5">{detail.bankName}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Account Number</dt>
                <dd className="text-slate-900 font-mono mt-0.5">{detail.bankAccountNumber}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Gross Salary</dt>
                <dd className="text-slate-900 font-semibold mt-0.5">{detail.grossSalary.toLocaleString()}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Tax Status</dt>
                <dd className="text-slate-900 mt-0.5">{detail.taxStatus}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Current Address</dt>
                <dd className="text-slate-900 mt-0.5">{detail.currentAddress}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
