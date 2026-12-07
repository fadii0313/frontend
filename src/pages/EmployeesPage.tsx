import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, FileSpreadsheet, Pencil, Plus, Power, Search, Trash2, Upload, X } from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import type {
  Department,
  EmployeeDetail,
  EmployeeExcelImportResult,
  EmployeeListItem,
  PagedResult,
} from '../types/api';

export function EmployeesPage() {
  const { user, activeOfficeId, getPermission } = useAuth();
  const isSuperAdmin = user?.roleId === 1;
  const { showToast } = useToast();
  const qc = useQueryClient();

  const perm = getPermission('hr.employees');
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [pendingImportFile, setPendingImportFile] = useState<File | null>(null);
  const [importingExcel, setImportingExcel] = useState(false);
  const [importResult, setImportResult] = useState<EmployeeExcelImportResult | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['employees', activeOfficeId, page, pageSize, search, departmentId, status],
    queryFn: async () =>
      (
        await api.get<PagedResult<EmployeeListItem>>('/employees', {
          params: {
            page,
            pageSize,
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

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, nextStatus }: { id: number; nextStatus: string }) => {
      const { data: emp } = await api.get<EmployeeDetail>(`/employees/${id}`);
      await api.put(`/employees/${id}`, {
        fullName: emp.fullName,
        fatherOrSpouseName: emp.fatherOrSpouseName,
        cnic: emp.cnic,
        dateOfBirth: emp.dateOfBirth,
        gender: emp.gender,
        maritalStatus: emp.maritalStatus,
        bloodGroup: emp.bloodGroup,
        profilePhotoUrl: emp.profilePhotoUrl,
        personalEmail: emp.personalEmail,
        officialEmail: emp.officialEmail,
        phoneNumber: emp.phoneNumber,
        emergencyContactName: emp.emergencyContactName,
        emergencyContactPhone: emp.emergencyContactPhone,
        currentAddress: emp.currentAddress,
        permanentAddress: emp.permanentAddress,
        city: emp.city,
        country: emp.country,
        departmentId: emp.departmentId,
        designationId: emp.designationId,
        reportingManagerId: emp.reportingManagerId,
        employmentType: emp.employmentType,
        joiningDate: emp.joiningDate,
        probationEndDate: emp.probationEndDate,
        employmentStatus: nextStatus,
        bankName: emp.bankName,
        bankBranchCode: emp.bankBranchCode,
        bankAccountTitle: emp.bankAccountTitle,
        bankAccountNumber: emp.bankAccountNumber,
        basicSalary: emp.basicSalary,
        allowances: emp.allowances,
        taxStatus: emp.taxStatus,
        ntn: emp.ntn,
      });
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      showToast(`Employee set to ${vars.nextStatus}`);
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

  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get('/employees/import-template', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'PPRA-Employee-Import-Template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleSelectImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportResult(null);
    setPendingImportFile(file);
    e.target.value = '';
  };

  const handleConfirmImportExcel = async () => {
    if (!pendingImportFile) return;
    setImportingExcel(true);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append('file', pendingImportFile);
      const res = await api.post<EmployeeExcelImportResult>('/employees/import-excel', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(res.data);
      setPendingImportFile(null);
      qc.invalidateQueries({ queryKey: ['employees'] });
      qc.invalidateQueries({ queryKey: ['users'] });
      showToast(`Imported ${res.data.importedCount} employee(s)`);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setImportingExcel(false);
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
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <button
              onClick={() => {
                setImportResult(null);
                setPendingImportFile(null);
                setShowImportModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#01411C] bg-emerald-50 border border-[#006837]/30 rounded-lg hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Import Excel
            </button>
          )}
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C]"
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
          <option value="Inactive">Inactive</option>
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
                <th className="px-4 py-3 text-right">Gross Salary</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
                    Loading employees...
                  </td>
                </tr>
              ) : !data?.items.length ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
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
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900">
                      {emp.grossSalary.toLocaleString()}
                    </td>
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
                          <>
                            <button
                              onClick={() =>
                                toggleStatusMutation.mutate({
                                  id: emp.employeeId,
                                  nextStatus: emp.employmentStatus === 'Active' ? 'Inactive' : 'Active',
                                })
                              }
                              title={emp.employmentStatus === 'Active' ? 'Set Inactive' : 'Set Active'}
                              className={`p-1.5 rounded ${
                                emp.employmentStatus === 'Active'
                                  ? 'text-emerald-600 hover:bg-amber-50 hover:text-amber-700'
                                  : 'text-slate-400 hover:bg-emerald-50 hover:text-emerald-700'
                              }`}
                            >
                              <Power className="h-4 w-4" />
                            </button>
                            <Link
                              to={`/employees/${emp.employeeId}/edit`}
                              title="Edit"
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                            >
                              <Pencil className="h-4 w-4" />
                            </Link>
                          </>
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

        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalCount={data?.totalCount ?? 0}
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>

      {/* SuperAdmin Excel Import Modal */}
      {showImportModal && isSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Bulk Employee &amp; Salary Import (.xlsx)</h2>
                <p className="text-xs text-slate-500">SuperAdmin only · Populates Employee Master &amp; Salary List</p>
              </div>
              <button onClick={() => setShowImportModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 space-y-2">
              <p>
                1. Download the sample Excel template (includes 2 ready-to-use example rows with CNIC, Department,
                Designation, Bank, Basic Salary, and Allowances).
              </p>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#01411C] bg-white border border-[#006837]/30 rounded-md hover:bg-emerald-50"
              >
                <Download className="h-3.5 w-3.5" /> Download Sample .xlsx Template
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">2. Upload Completed Excel (.xlsx)</label>
              <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-[#006837] hover:bg-emerald-50/30 transition-colors">
                <Upload className="h-6 w-6 text-[#006837]" />
                <span className="text-xs font-medium text-slate-700">
                  {importingExcel ? 'Importing Excel rows...' : 'Click to select .xlsx file'}
                </span>
                <input
                  type="file"
                  accept=".xlsx"
                  onChange={handleSelectImportFile}
                  disabled={importingExcel}
                  className="hidden"
                />
              </label>
            </div>

            {importResult && (
              <div className="border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
                <div className="flex gap-4 font-medium">
                  <span className="text-emerald-700">Imported: {importResult.importedCount}</span>
                  <span className="text-amber-700">Skipped: {importResult.skippedCount}</span>
                </div>
                {importResult.errors.length > 0 && (
                  <ul className="max-h-32 overflow-y-auto space-y-1 text-red-600 list-disc pl-4">
                    {importResult.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Upload User List File Popup */}
      {showImportModal && isSuperAdmin && pendingImportFile && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Confirm Upload User List File</h3>
                <p className="text-xs text-slate-500 mt-0.5">Review file details before importing &amp; creating user accounts</p>
              </div>
              <button
                type="button"
                disabled={importingExcel}
                onClick={() => setPendingImportFile(null)}
                className="text-slate-400 hover:text-slate-700 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-[#01411C]">
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                <span className="truncate">{pendingImportFile.name}</span>
              </div>
              <div className="text-slate-600">
                Size: <span className="font-mono">{(pendingImportFile.size / 1024).toFixed(1)} KB</span>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
              <p className="font-medium text-slate-800">Confirming this upload will:</p>
              <ul className="list-disc pl-4 space-y-1">
                <li>Create employee records in the Employee Master directory.</li>
                <li>Auto-create <span className="font-medium text-slate-800">Employee</span> user accounts (<span className="font-mono">Creation Type: Employee Onboarding</span>) with temporary passwords.</li>
                <li>Send &amp; log onboarding login credential emails to each employee&apos;s official email.</li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={importingExcel}
                onClick={() => setPendingImportFile(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importingExcel}
                onClick={handleConfirmImportExcel}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C] disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {importingExcel ? 'Uploading & Importing...' : 'Confirm & Upload'}
              </button>
            </div>
          </div>
        </div>
      )}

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
