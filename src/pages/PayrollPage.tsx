import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Clock, FileText, Mail, Play, Printer, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import type {
  AuditLog,
  EmployeeListItem,
  GeneratedEmailPreview,
  GeneratedSlip,
  PagedResult,
  PayrollSchedule,
} from '../types/api';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function PayrollPage() {
  const { user, activeOfficeId, getPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const isSuperAdmin = user?.roleId === 1;
  const perm = getPermission('hr.payroll');

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [scope, setScope] = useState<'All' | 'Specific'>('All');
  const [employeeId, setEmployeeId] = useState<string>('');
  const [bonus, setBonus] = useState<string>('0');
  const [deductions, setDeductions] = useState<string>('0');

  const [activeTab, setActiveTab] = useState<'schedule' | 'history' | 'logs'>('schedule');
  const [historyEmployeeId, setHistoryEmployeeId] = useState<string>('');
  const [slipPreview, setSlipPreview] = useState<GeneratedSlip | null>(null);
  const [emailPreview, setEmailPreview] = useState<GeneratedEmailPreview | null>(null);

  const { data: schedules, isLoading } = useQuery({
    queryKey: ['payroll', activeOfficeId, year, month],
    queryFn: async () =>
      (await api.get<PayrollSchedule[]>('/payroll', { params: { year, month } })).data,
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['payroll-history', activeOfficeId, historyEmployeeId],
    queryFn: async () =>
      (
        await api.get<PayrollSchedule[]>('/payroll/history', {
          params: { employeeId: historyEmployeeId ? Number(historyEmployeeId) : undefined },
        })
      ).data,
    enabled: activeTab === 'history',
  });

  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ['payroll-logs', activeOfficeId],
    queryFn: async () => (await api.get<AuditLog[]>('/payroll/logs')).data,
    enabled: activeTab === 'logs',
  });

  const { data: employeesData } = useQuery({
    queryKey: ['payroll-employees', activeOfficeId],
    queryFn: async () =>
      (await api.get<PagedResult<EmployeeListItem>>('/employees?page=1&pageSize=100')).data,
  });

  const generateMut = useMutation({
    mutationFn: () =>
      api.post<PayrollSchedule[]>('/payroll/generate', {
        payYear: year,
        payMonth: month,
        scope,
        employeeId: scope === 'Specific' ? Number(employeeId) : null,
        bonus: Math.max(0, Number(bonus) || 0),
        deductions: Math.max(0, Number(deductions) || 0),
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['payroll'] });
      qc.invalidateQueries({ queryKey: ['payroll-history'] });
      qc.invalidateQueries({ queryKey: ['payroll-logs'] });
      showToast(`Monthly schedule ready (${res.data.length} employee record(s))`);
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const slipMut = useMutation({
    mutationFn: (id: number) => api.post<GeneratedSlip>(`/payroll/${id}/generate-slip`),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['payroll'] });
      qc.invalidateQueries({ queryKey: ['payroll-history'] });
      qc.invalidateQueries({ queryKey: ['payroll-logs'] });
      setSlipPreview(res.data);
      showToast(`Salary slip ${res.data.slipNumber} generated`);
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const emailMut = useMutation({
    mutationFn: (id: number) => api.post<GeneratedEmailPreview>(`/payroll/${id}/generate-email`),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['payroll'] });
      qc.invalidateQueries({ queryKey: ['payroll-history'] });
      qc.invalidateQueries({ queryKey: ['payroll-logs'] });
      setEmailPreview(res.data);
      showToast(`Email generated for ${res.data.toEmail}`);
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const bulkSlipsMut = useMutation({
    mutationFn: () => api.post<{ count: number }>('/payroll/bulk-slips', { payYear: year, payMonth: month }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['payroll'] });
      showToast(`Generated ${res.data.count} salary slip(s)`);
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const bulkEmailsMut = useMutation({
    mutationFn: () => api.post<{ count: number }>('/payroll/bulk-emails', { payYear: year, payMonth: month }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['payroll'] });
      showToast(`Generated ${res.data.count} payroll email(s)`);
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const totalCount = schedules?.length ?? 0;
  const totalNetPay = schedules?.reduce((s, x) => s + x.netSalary, 0) ?? 0;
  const slipsDone = schedules?.filter((x) => x.slipGenerated).length ?? 0;
  const emailsDone = schedules?.filter((x) => x.emailGenerated).length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Monthly Payroll Schedule</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Schedule monthly pay for all or specific employees, and track Slip & Email generation status
          </p>
        </div>

        {isSuperAdmin && totalCount > 0 && activeTab === 'schedule' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => bulkSlipsMut.mutate()}
              disabled={bulkSlipsMut.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <FileText className="h-3.5 w-3.5" /> Bulk Generate Slips
            </button>
            <button
              onClick={() => bulkEmailsMut.mutate()}
              disabled={bulkEmailsMut.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              <Mail className="h-3.5 w-3.5" /> Bulk Generate Emails
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200">
        {([
          { id: 'schedule', label: 'Monthly Schedule' },
          { id: 'history', label: 'Payroll History' },
          { id: 'logs', label: 'Payroll & Email Logs' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
              activeTab === t.id
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3">
            <label className="text-xs font-medium text-slate-700">Filter by Employee:</label>
            <select
              value={historyEmployeeId}
              onChange={(e) => setHistoryEmployeeId(e.target.value)}
              className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
            >
              <option value="">All Employees</option>
              {employeesData?.items.map((emp) => (
                <option key={emp.employeeId} value={emp.employeeId}>
                  {emp.employeeCode} — {emp.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Office</th>
                  <th className="px-4 py-3 text-right">Net Pay</th>
                  <th className="px-4 py-3">Slip Status</th>
                  <th className="px-4 py-3">Email Status</th>
                  <th className="px-4 py-3">Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">Loading history...</td>
                  </tr>
                ) : !historyData?.length ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">No payroll history found.</td>
                  </tr>
                ) : (
                  historyData.map((h) => (
                    <tr key={h.payrollScheduleId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs font-medium text-slate-800">
                        {MONTHS[h.payMonth - 1]} {h.payYear}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{h.employeeName}</div>
                        <div className="text-xs text-slate-500 font-mono">{h.employeeCode}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{h.officeName}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">
                        {h.netSalary.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {h.slipGenerated ? (
                          <div>
                            <span className="px-2 py-0.5 text-[11px] rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {h.slipNumber}
                            </span>
                            {h.slipGeneratedAtUtc && (
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {new Date(h.slipGeneratedAtUtc).toISOString().slice(0, 16).replace('T', ' ')}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 text-[11px] rounded-full bg-amber-50 text-amber-700 border border-amber-200">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {h.emailGenerated ? (
                          <div>
                            <span className="px-2 py-0.5 text-[11px] rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {h.emailStatus}
                            </span>
                            {h.emailGeneratedAtUtc && (
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {new Date(h.emailGeneratedAtUtc).toISOString().slice(0, 16).replace('T', ' ')}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 text-[11px] rounded-full bg-slate-100 text-slate-600 border border-slate-200">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{h.paymentStatus}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 font-medium text-slate-500">
              <tr>
                <th className="px-4 py-3">Timestamp (UTC)</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Schedule ID</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logsLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">Loading payroll logs...</td>
                </tr>
              ) : !logsData?.length ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">No payroll or email logs recorded yet.</td>
                </tr>
              ) : (
                logsData.map((l) => (
                  <tr key={l.auditLogId}>
                    <td className="px-4 py-2.5 font-mono text-slate-500">
                      {new Date(l.timestampUtc).toISOString().replace('T', ' ').slice(0, 19)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800">{l.userEmail || 'System'}</td>
                    <td className="px-4 py-2.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">{l.action}</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">#{l.entityId}</td>
                    <td className="px-4 py-2.5 text-slate-600 max-w-md truncate">{l.newValues || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'schedule' && (
        <>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Scheduled Employees</div>
          <div className="text-lg font-semibold text-slate-900 mt-1">{totalCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Net Pay</div>
          <div className="text-lg font-semibold text-slate-900 mt-1">{totalNetPay.toLocaleString()}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Slips Generated</div>
          <div className="text-lg font-semibold text-emerald-700 mt-1">
            {slipsDone} / {totalCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Emails Generated</div>
          <div className="text-lg font-semibold text-emerald-700 mt-1">
            {emailsDone} / {totalCount}
          </div>
        </div>
      </div>

      {/* Period & Schedule Generator */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (scope === 'Specific' && !employeeId) {
            showToast('Please select an employee', 'error');
            return;
          }
          generateMut.mutate();
        }}
        className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Year</label>
          <input
            type="number"
            min={2020}
            max={2100}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-24"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Month</label>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {(isSuperAdmin || perm?.canCreate) && (
          <>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Schedule Scope</label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as 'All' | 'Specific')}
                className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
              >
                <option value="All">All Active Employees</option>
                <option value="Specific">Specific Employee</option>
              </select>
            </div>

            {scope === 'Specific' && (
              <div className="min-w-[220px]">
                <label className="block text-xs font-medium text-slate-700 mb-1">Employee</label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
                >
                  <option value="">Select employee...</option>
                  {employeesData?.items.map((emp) => (
                    <option key={emp.employeeId} value={emp.employeeId}>
                      {emp.employeeCode} — {emp.fullName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bonus</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={bonus}
                onChange={(e) => setBonus(e.target.value)}
                className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-28"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Deductions</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={deductions}
                onChange={(e) => setDeductions(e.target.value)}
                className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-28"
              />
            </div>

            <button
              type="submit"
              disabled={generateMut.isPending}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {generateMut.isPending ? 'Generating...' : 'Generate Schedule'}
            </button>
          </>
        )}
      </form>

      {/* Schedule Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Office / Dept</th>
                <th className="px-4 py-3 text-right">Basic + Allow.</th>
                <th className="px-4 py-3 text-right">Bonus / Ded.</th>
                <th className="px-4 py-3 text-right">Net Pay</th>
                <th className="px-4 py-3">Slip Status</th>
                <th className="px-4 py-3">Email Status</th>
                {isSuperAdmin && <th className="px-4 py-3 text-right">SuperAdmin Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
                    Loading payroll schedule...
                  </td>
                </tr>
              ) : !schedules?.length ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
                    <Calendar className="h-5 w-5 mx-auto mb-1.5 text-slate-400" />
                    No schedule generated for {MONTHS[month - 1]} {year}. Click "Generate Schedule" above.
                  </td>
                </tr>
              ) : (
                schedules.map((row) => (
                  <tr key={row.payrollScheduleId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{row.employeeName}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        {row.employeeCode} · {row.officialEmail}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="text-slate-900">{row.departmentName}</div>
                      <div className="text-slate-500">{row.officeName}</div>
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-slate-700 font-mono">
                      {(row.basicSalary + row.allowances).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-mono">
                      <span className="text-emerald-700">+{row.bonus.toLocaleString()}</span> /{' '}
                      <span className="text-red-600">-{row.deductions.toLocaleString()}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 font-mono">
                      {row.netSalary.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      {row.slipGenerated ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-3 w-3" /> Generated
                          </span>
                          <div className="text-[10px] font-mono text-slate-500 mt-0.5">{row.slipNumber}</div>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="h-3 w-3" /> Pending
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.emailGenerated ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3 w-3" /> {row.emailStatus}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                          <Clock className="h-3 w-3" /> Pending
                        </span>
                      )}
                    </td>
                    {isSuperAdmin && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => slipMut.mutate(row.payrollScheduleId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {row.slipGenerated ? 'View Slip' : 'Gen Slip'}
                          </button>
                          <button
                            onClick={() => emailMut.mutate(row.payrollScheduleId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            {row.emailGenerated ? 'View Email' : 'Gen Email'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {/* Salary Slip Modal */}
      {slipPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Salary Slip — {slipPreview.slipNumber}</h2>
                <p className="text-xs text-slate-500">
                  {slipPreview.officeName} · {MONTHS[slipPreview.payMonth - 1]} {slipPreview.payYear}
                </p>
              </div>
              <button onClick={() => setSlipPreview(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-y-2 text-xs">
              <dt className="text-slate-500">Employee</dt>
              <dd className="font-medium text-slate-900">{slipPreview.employeeName} ({slipPreview.employeeCode})</dd>
              <dt className="text-slate-500">Department / Role</dt>
              <dd className="text-slate-800">{slipPreview.departmentName} · {slipPreview.designationName}</dd>
              <dt className="text-slate-500">Bank Account</dt>
              <dd className="font-mono text-slate-800">{slipPreview.bankName} · {slipPreview.maskedBankAccount}</dd>
              <dt className="text-slate-500">Basic Salary</dt>
              <dd className="font-mono text-slate-900">{slipPreview.basicSalary.toLocaleString()}</dd>
              <dt className="text-slate-500">Allowances</dt>
              <dd className="font-mono text-slate-900">{slipPreview.allowances.toLocaleString()}</dd>
              <dt className="text-slate-500">Bonus</dt>
              <dd className="font-mono text-emerald-700">+{slipPreview.bonus.toLocaleString()}</dd>
              <dt className="text-slate-500">Deductions</dt>
              <dd className="font-mono text-red-600">-{slipPreview.deductions.toLocaleString()}</dd>
              <dt className="text-slate-700 font-semibold pt-2 border-t border-slate-100">Net Payable</dt>
              <dd className="font-mono font-semibold text-slate-900 pt-2 border-t border-slate-100">
                {slipPreview.netSalary.toLocaleString()}
              </dd>
            </dl>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" /> Print Slip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Email Preview Modal */}
      {emailPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Generated Payroll Email</h2>
                <p className="text-xs text-slate-500">To: {emailPreview.toEmail}</p>
              </div>
              <button onClick={() => setEmailPreview(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="text-xs font-medium text-slate-800">Subject: {emailPreview.subject}</div>
            <pre className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 whitespace-pre-wrap font-sans">
              {emailPreview.body}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
