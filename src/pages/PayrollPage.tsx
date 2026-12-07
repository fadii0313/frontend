import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Clock, Download, FileSpreadsheet, FileText, Mail, Play, Printer, X } from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import {
  downloadBulkSalaryPdf,
  downloadSingleSalaryPdf,
  type SalarySlipPdfData,
} from '../lib/salarySlipPdf';
import type {
  AuditLog,
  EmployeeDetail,
  EmployeeListItem,
  GeneratedEmailPreview,
  GeneratedSlip,
  PagedResult,
  PayrollExistingCheck,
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
  const isEmployee = user?.roleId === 3;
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
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(10);
  const [logsPage, setLogsPage] = useState(1);
  const [logsPageSize, setLogsPageSize] = useState(10);
  const [generateSlips, setGenerateSlips] = useState(false);
  const [generateEmails, setGenerateEmails] = useState(false);
  const [existingCheck, setExistingCheck] = useState<PayrollExistingCheck | null>(null);
  const [checkingExisting, setCheckingExisting] = useState(false);

  const buildSlipPdfData = async (row: PayrollSchedule): Promise<SalarySlipPdfData> => {
    const emp = (await api.get<EmployeeDetail>(isEmployee ? '/employees/me' : `/employees/${row.employeeId}`)).data;
    return {
      employeeCode: row.employeeCode,
      employeeName: row.employeeName,
      designationName: emp.designationName,
      employmentStatus: emp.employmentStatus,
      cnic: row.cnic || emp.cnic,
      dateOfBirth: emp.dateOfBirth,
      joiningDate: emp.joiningDate,
      officeName: row.officeName,
      payYear: row.payYear,
      payMonth: row.payMonth,
      basicSalary: row.basicSalary,
      allowances: row.allowances,
      bonus: row.bonus,
      deductions: row.deductions,
      netSalary: row.netSalary,
      bankAccountNumber: emp.bankAccountNumber,
      slipNumber: row.slipNumber,
    };
  };

  const handleDownloadSinglePdf = async (row: PayrollSchedule) => {
    setDownloadingPdf(true);
    try {
      const pdfData = await buildSlipPdfData(row);
      await downloadSingleSalaryPdf(pdfData);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleBulkDownloadPdf = async (targetYear: number, targetMonth: number) => {
    setDownloadingPdf(true);
    try {
      const allRows = (await api.get<PayrollSchedule[]>('/payroll', { params: { year: targetYear, month: targetMonth } })).data;
      if (!allRows.length) return;
      const items = await Promise.all(allRows.map((r) => buildSlipPdfData(r)));
      await downloadBulkSalaryPdf(items, targetYear, targetMonth);
      showToast(`Downloaded PDF with ${items.length} salary statement(s)`);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadExcelSlip = async (scheduleId?: number) => {
    setDownloadingExcel(true);
    try {
      const res = await api.get<Blob>('/payroll/export-slip-excel', {
        params: { year, month, scheduleId },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = scheduleId
        ? `SalarySlip_${scheduleId}_${year}_${String(month).padStart(2, '0')}.xlsx`
        : `PPRA_SalarySlips_${year}_${String(month).padStart(2, '0')}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(scheduleId ? 'Downloaded Excel salary slip' : 'Downloaded bulk Excel salary slips');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDownloadingExcel(false);
    }
  };

  const { data: pagedSchedules, isLoading } = useQuery({
    queryKey: ['payroll', activeOfficeId, year, month, page, pageSize],
    queryFn: async () =>
      (await api.get<PagedResult<PayrollSchedule>>('/payroll/paged', { params: { year, month, page, pageSize } })).data,
  });

  const schedules = pagedSchedules?.items;

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['payroll-history', activeOfficeId, historyEmployeeId, historyPage, historyPageSize],
    queryFn: async () =>
      (
        await api.get<PagedResult<PayrollSchedule>>('/payroll/history', {
          params: {
            employeeId: historyEmployeeId ? Number(historyEmployeeId) : undefined,
            page: historyPage,
            pageSize: historyPageSize,
          },
        })
      ).data,
    enabled: activeTab === 'history',
  });

  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ['payroll-logs', activeOfficeId, logsPage, logsPageSize],
    queryFn: async () =>
      (
        await api.get<PagedResult<AuditLog>>('/payroll/logs', {
          params: { page: logsPage, pageSize: logsPageSize },
        })
      ).data,
    enabled: activeTab === 'logs',
  });

  const { data: employeesData } = useQuery({
    queryKey: ['payroll-employees', activeOfficeId],
    queryFn: async () =>
      (await api.get<PagedResult<EmployeeListItem>>('/employees?page=1&pageSize=100')).data,
  });

  const generateMut = useMutation({
    mutationFn: (opts?: { forceRegenerate?: boolean }) =>
      api.post<PayrollSchedule[]>('/payroll/generate', {
        payYear: year,
        payMonth: month,
        scope,
        employeeId: scope === 'Specific' ? Number(employeeId) : null,
        bonus: Math.max(0, Number(bonus) || 0),
        deductions: Math.max(0, Number(deductions) || 0),
        forceRegenerate: opts?.forceRegenerate ?? false,
        generateSlips,
        generateEmails,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['payroll'] });
      qc.invalidateQueries({ queryKey: ['payroll-history'] });
      qc.invalidateQueries({ queryKey: ['payroll-logs'] });
      setExistingCheck(null);
      showToast(`Monthly schedule ready (${res.data.length} employee record(s))`);
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (scope === 'Specific' && !employeeId) {
      showToast('Please select an employee', 'error');
      return;
    }
    setCheckingExisting(true);
    try {
      const res = await api.get<PayrollExistingCheck>('/payroll/check-existing', {
        params: {
          year,
          month,
          scope,
          employeeId: scope === 'Specific' ? Number(employeeId) : undefined,
        },
      });
      if (res.data.hasExisting) {
        setExistingCheck(res.data);
      } else {
        generateMut.mutate({ forceRegenerate: false });
      }
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setCheckingExisting(false);
    }
  };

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

  const totalCount = pagedSchedules?.totalCount ?? 0;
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

        {totalCount > 0 && activeTab === 'schedule' && !isEmployee && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleBulkDownloadPdf(year, month)}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#01411C] bg-emerald-50 border border-[#006837]/30 rounded-lg hover:bg-emerald-100 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingPdf ? 'Preparing PDF...' : 'Bulk Download PDF'}
            </button>
            <button
              onClick={() => handleDownloadExcelSlip()}
              disabled={downloadingExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {downloadingExcel ? 'Preparing Excel...' : 'Bulk Excel Slips'}
            </button>
            {isSuperAdmin && (
              <>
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
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C]"
                >
                  <Mail className="h-3.5 w-3.5" /> Bulk Generate Emails
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200">
        {([
          { id: 'schedule' as const, label: 'Monthly Schedule' },
          { id: 'history' as const, label: 'Payroll History' },
          ...(!isEmployee ? [{ id: 'logs' as const, label: 'Payroll & Email Logs' }] : []),
        ]).map((t) => (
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
              onChange={(e) => {
                setHistoryEmployeeId(e.target.value);
                setHistoryPage(1);
              }}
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
                ) : !historyData?.items.length ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">No payroll history found.</td>
                  </tr>
                ) : (
                  historyData.items.map((h) => (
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
            <PaginationBar
              page={historyPage}
              pageSize={historyPageSize}
              totalCount={historyData?.totalCount ?? 0}
              onPageChange={setHistoryPage}
              onPageSizeChange={(sz) => {
                setHistoryPageSize(sz);
                setHistoryPage(1);
              }}
            />
          </div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 font-medium text-slate-500">
              <tr>
                <th className="px-4 py-3">Timestamp (UTC)</th>
                <th className="px-4 py-3">Requested By</th>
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
              ) : !logsData?.items.length ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">No payroll or email logs recorded yet.</td>
                </tr>
              ) : (
                logsData.items.map((l) => (
                  <tr key={l.auditLogId}>
                    <td className="px-4 py-2.5 font-mono text-slate-500">
                      {new Date(l.timestampUtc).toISOString().replace('T', ' ').slice(0, 19)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800">
                      <div className="font-medium text-slate-900">{l.userFullName || l.userEmail || 'System'}</div>
                      {l.userFullName && l.userEmail && (
                        <div className="text-[11px] text-slate-500 font-mono">{l.userEmail}</div>
                      )}
                    </td>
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
          <PaginationBar
            page={logsPage}
            pageSize={logsPageSize}
            totalCount={logsData?.totalCount ?? 0}
            onPageChange={setLogsPage}
            onPageSizeChange={(sz) => {
              setLogsPageSize(sz);
              setLogsPage(1);
            }}
          />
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
        onSubmit={handleGenerateSubmit}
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

            <div className="flex items-center gap-3 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={generateSlips}
                  onChange={(e) => setGenerateSlips(e.target.checked)}
                  className="rounded border-slate-300 text-[#006837] focus:ring-[#006837]"
                />
                <span className="font-medium text-slate-700">With Salary Slip</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={generateEmails}
                  onChange={(e) => setGenerateEmails(e.target.checked)}
                  className="rounded border-slate-300 text-[#006837] focus:ring-[#006837]"
                />
                <span className="font-medium text-slate-700">With Email</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={generateMut.isPending || checkingExisting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {checkingExisting ? 'Checking...' : generateMut.isPending ? 'Generating...' : 'Generate Schedule'}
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
                <th className="px-4 py-3 text-right">Actions</th>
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
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleDownloadSinglePdf(row)}
                          disabled={downloadingPdf}
                          title="Download Salary Statement PDF"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#01411C] bg-emerald-50 border border-[#006837]/30 rounded-md hover:bg-emerald-100"
                        >
                          <Download className="h-3.5 w-3.5" />
                          PDF
                        </button>
                        <button
                          onClick={() => handleDownloadExcelSlip(row.payrollScheduleId)}
                          disabled={downloadingExcel}
                          title="Download Salary Slip Excel"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-md hover:bg-emerald-100"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5" />
                          Excel
                        </button>
                        {isSuperAdmin && (
                          <>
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
                          </>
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
          totalCount={totalCount}
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>
      </>
      )}

      {/* Salary Slip Modal */}
      {slipPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <img
                  src="/images/ppra-logo.png"
                  alt="PPRA Logo"
                  className="h-12 w-12 object-contain rounded-md bg-white p-0.5 border border-slate-200 shrink-0"
                />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Salary Slip — {slipPreview.slipNumber}</h2>
                  <p className="text-xs text-slate-500">
                    {slipPreview.officeName} · {MONTHS[slipPreview.payMonth - 1]} {slipPreview.payYear}
                  </p>
                </div>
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
                onClick={() => {
                  const matched = schedules?.find((s) => s.payrollScheduleId === slipPreview.payrollScheduleId);
                  if (matched) handleDownloadSinglePdf(matched);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#01411C] bg-emerald-50 border border-[#006837]/30 rounded-lg hover:bg-emerald-100"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C]"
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
            {emailPreview.attachmentFileName && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                <span className="font-mono text-[#01411C] truncate">
                  PDF Attachment: {emailPreview.attachmentFileName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const matched = schedules?.find((s) => s.payrollScheduleId === emailPreview.payrollScheduleId);
                    if (matched) handleDownloadSinglePdf(matched);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 font-medium text-white bg-[#006837] rounded hover:bg-[#01411C] shrink-0"
                >
                  <Download className="h-3 w-3" /> Download PDF
                </button>
              </div>
            )}
            <pre className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 whitespace-pre-wrap font-sans">
              {emailPreview.body}
            </pre>
          </div>
        </div>
      )}

      {/* Existing Schedule Confirmation Modal */}
      {existingCheck && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Schedule Already Created — {MONTHS[month - 1]} {year}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  A payroll schedule already exists for {existingCheck.existingCount} employee(s). Do you want to generate again?
                </p>
              </div>
              <button onClick={() => setExistingCheck(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs">
              <div>
                <div className="text-amber-700">Created / Updated By</div>
                <div className="font-semibold text-slate-900 mt-0.5">{existingCheck.createdByName || 'System / Admin'}</div>
              </div>
              <div>
                <div className="text-amber-700">Last Generated (UTC)</div>
                <div className="font-mono text-slate-900 mt-0.5">
                  {existingCheck.lastCreatedAtUtc
                    ? new Date(existingCheck.lastCreatedAtUtc).toISOString().replace('T', ' ').slice(0, 19)
                    : '—'}
                </div>
              </div>
              <div>
                <div className="text-amber-700">Existing / Missing</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {existingCheck.existingCount} existing · {existingCheck.missingCount} missing
                </div>
              </div>
              <div>
                <div className="text-amber-700">Slips / Emails Status</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {existingCheck.slipsGeneratedCount} slips · {existingCheck.emailsGeneratedCount} emails
                </div>
              </div>
            </div>

            <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
              {existingCheck.existingItems.map((item) => (
                <div key={item.employeeId} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-slate-500 mr-2">{item.employeeCode}</span>
                    <span className="font-medium text-slate-900">{item.employeeName}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] border ${item.slipGenerated ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                      {item.slipGenerated ? 'Slip Ready' : 'No Slip'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] border ${item.emailGenerated ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                      {item.emailGenerated ? 'Email Ready' : 'No Email'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <span className="font-medium text-slate-700">Options:</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={generateSlips}
                  onChange={(e) => setGenerateSlips(e.target.checked)}
                  className="rounded border-slate-300 text-[#006837]"
                />
                <span>Generate with Salary Slip</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={generateEmails}
                  onChange={(e) => setGenerateEmails(e.target.checked)}
                  className="rounded border-slate-300 text-[#006837]"
                />
                <span>Generate with Email</span>
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setExistingCheck(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              {existingCheck.missingCount > 0 && (
                <button
                  type="button"
                  disabled={generateMut.isPending}
                  onClick={() => generateMut.mutate({ forceRegenerate: false })}
                  className="px-3.5 py-2 text-xs font-medium text-[#01411C] bg-emerald-50 border border-[#006837]/30 rounded-lg hover:bg-emerald-100"
                >
                  Generate Only Missing ({existingCheck.missingCount})
                </button>
              )}
              <button
                type="button"
                disabled={generateMut.isPending}
                onClick={() => generateMut.mutate({ forceRegenerate: true })}
                className="px-4 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C] disabled:opacity-50"
              >
                {generateMut.isPending ? 'Generating...' : 'Regenerate All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
