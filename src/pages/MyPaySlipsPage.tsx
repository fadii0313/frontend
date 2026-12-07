import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, FileSpreadsheet, Mail, Printer, Receipt, X } from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import { downloadSingleSalaryPdf } from '../lib/salarySlipPdf';
import type { EmployeeDetail, GeneratedEmailPreview, PagedResult, PayrollSchedule } from '../types/api';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function MyPaySlipsPage() {
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [previewSlip, setPreviewSlip] = useState<PayrollSchedule | null>(null);
  const [emailPreview, setEmailPreview] = useState<GeneratedEmailPreview | null>(null);
  const [downloading, setDownloading] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ['my-profile'],
    queryFn: async () => (await api.get<EmployeeDetail>('/employees/me')).data,
    retry: false,
  });

  const { data: pagedSlips, isLoading, error } = useQuery({
    queryKey: ['my-payslips', page, pageSize],
    queryFn: async () =>
      (await api.get<PagedResult<PayrollSchedule>>('/payroll/my-slips', { params: { page, pageSize } })).data,
    retry: false,
  });

  const slips = pagedSlips?.items ?? [];
  const latest = slips[0];

  const handleDownloadPdf = async (row: PayrollSchedule) => {
    setDownloading(true);
    try {
      await downloadSingleSalaryPdf({
        employeeCode: row.employeeCode,
        employeeName: row.employeeName,
        designationName: profile?.designationName ?? '-',
        employmentStatus: profile?.employmentStatus ?? 'Active',
        cnic: row.cnic || profile?.cnic || '-',
        dateOfBirth: profile?.dateOfBirth ?? '-',
        joiningDate: profile?.joiningDate ?? '-',
        officeName: row.officeName,
        payYear: row.payYear,
        payMonth: row.payMonth,
        basicSalary: row.basicSalary,
        allowances: row.allowances,
        bonus: row.bonus,
        deductions: row.deductions,
        netSalary: row.netSalary,
        bankAccountNumber: profile?.bankAccountNumber ?? '-',
        slipNumber: row.slipNumber,
      });
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadExcel = async (row: PayrollSchedule) => {
    setDownloading(true);
    try {
      const res = await api.get<Blob>(`/payroll/my-slips/${row.payrollScheduleId}/export-excel`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `My_SalarySlip_${row.payYear}_${String(row.payMonth).padStart(2, '0')}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded Excel salary slip');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handleViewEmail = async (row: PayrollSchedule) => {
    try {
      const res = (await api.get<GeneratedEmailPreview>(`/payroll/my-slips/${row.payrollScheduleId}/email-preview`)).data;
      setEmailPreview(res);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">My Pay Slips</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          View and download your monthly salary statements in PDF and Excel format
        </p>
      </div>

      {error ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
          {getErrorMessage(error)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Employee</div>
              <div className="text-sm font-semibold text-slate-900 mt-1">
                {profile?.fullName || latest?.employeeName || '—'}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                {profile?.employeeCode || latest?.employeeCode || ''}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Latest Net Salary</div>
              <div className="text-lg font-semibold text-emerald-700 mt-1 font-mono">
                {latest ? `${latest.netSalary.toLocaleString()} PKR` : '—'}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Available Statements</div>
              <div className="text-lg font-semibold text-slate-900 mt-1">{pagedSlips?.totalCount ?? 0}</div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-medium text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Period</th>
                    <th className="px-4 py-3">Slip #</th>
                    <th className="px-4 py-3 text-right">Basic</th>
                    <th className="px-4 py-3 text-right">Allowances</th>
                    <th className="px-4 py-3 text-right">Bonus</th>
                    <th className="px-4 py-3 text-right">Deductions</th>
                    <th className="px-4 py-3 text-right">Net Pay</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                        Loading your pay slips...
                      </td>
                    </tr>
                  ) : slips.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                        <Receipt className="h-7 w-7 mx-auto mb-2 text-slate-300" />
                        No salary slips have been generated for your account yet.
                      </td>
                    </tr>
                  ) : (
                    slips.map((row) => (
                      <tr key={row.payrollScheduleId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {MONTHS[row.payMonth - 1]} {row.payYear}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600">{row.slipNumber || 'Pending'}</td>
                        <td className="px-4 py-3 text-right font-mono">{row.basicSalary.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-mono">{row.allowances.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-700">
                          {row.bonus > 0 ? `+${row.bonus.toLocaleString()}` : '0'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-red-600">
                          {row.deductions > 0 ? `-${row.deductions.toLocaleString()}` : '0'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">
                          {row.netSalary.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => setPreviewSlip(row)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" /> View
                            </button>
                            <button
                              onClick={() => handleDownloadPdf(row)}
                              disabled={downloading}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#01411C] bg-emerald-50 border border-[#006837]/30 rounded-md hover:bg-emerald-100"
                            >
                              <Download className="h-3.5 w-3.5" /> PDF
                            </button>
                            <button
                              onClick={() => handleDownloadExcel(row)}
                              disabled={downloading}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-md hover:bg-emerald-100"
                            >
                              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                            </button>
                            <button
                              onClick={() => handleViewEmail(row)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                            >
                              <Mail className="h-3.5 w-3.5" /> Email
                            </button>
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
              totalCount={pagedSlips?.totalCount ?? 0}
              onPageChange={setPage}
              onPageSizeChange={(sz) => {
                setPageSize(sz);
                setPage(1);
              }}
            />
          </div>
        </>
      )}

      {previewSlip && (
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
                  <h2 className="text-base font-semibold text-slate-900">
                    Salary Slip — {previewSlip.slipNumber || 'Statement'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {previewSlip.officeName} · {MONTHS[previewSlip.payMonth - 1]} {previewSlip.payYear}
                  </p>
                </div>
              </div>
              <button onClick={() => setPreviewSlip(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-y-2 text-xs">
              <dt className="text-slate-500">Employee</dt>
              <dd className="font-medium text-slate-900">
                {previewSlip.employeeName} ({previewSlip.employeeCode})
              </dd>
              <dt className="text-slate-500">Department / Designation</dt>
              <dd className="text-slate-800">
                {previewSlip.departmentName} · {profile?.designationName || '—'}
              </dd>
              <dt className="text-slate-500">Basic Salary</dt>
              <dd className="font-mono text-slate-900">{previewSlip.basicSalary.toLocaleString()}</dd>
              <dt className="text-slate-500">Allowances</dt>
              <dd className="font-mono text-slate-900">{previewSlip.allowances.toLocaleString()}</dd>
              <dt className="text-slate-500">Bonus</dt>
              <dd className="font-mono text-emerald-700">+{previewSlip.bonus.toLocaleString()}</dd>
              <dt className="text-slate-500">Deductions</dt>
              <dd className="font-mono text-red-600">-{previewSlip.deductions.toLocaleString()}</dd>
              <dt className="text-slate-700 font-semibold pt-2 border-t border-slate-100">Net Payable</dt>
              <dd className="font-mono font-semibold text-slate-900 pt-2 border-t border-slate-100">
                {previewSlip.netSalary.toLocaleString()} PKR
              </dd>
            </dl>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                onClick={() => handleDownloadPdf(previewSlip)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#01411C] bg-emerald-50 border border-[#006837]/30 rounded-lg hover:bg-emerald-100"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C]"
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
            </div>
          </div>
        </div>
      )}

      {emailPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-lg">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Salary Slip Email</h2>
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
                    const matched = slips.find((s) => s.payrollScheduleId === emailPreview.payrollScheduleId);
                    if (matched) handleDownloadPdf(matched);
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
    </div>
  );
}
