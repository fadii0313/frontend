import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, LogIn, LogOut, Plus } from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import type { AttendanceRecord, EmployeeListItem, PagedResult } from '../types/api';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const STATUS_BADGE: Record<string, string> = {
  Present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Late: 'bg-amber-50 text-amber-700 border-amber-200',
  'Half-Day': 'bg-sky-50 text-sky-700 border-sky-200',
  Leave: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Absent: 'bg-red-50 text-red-700 border-red-200',
};

function fmtTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function AttendancePage() {
  const { user, activeOfficeId, getPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const isManager = user?.roleId === 1 || user?.roleId === 2 || Boolean(getPermission('self_service.attendance')?.canEdit);

  const now = new Date();
  const [tab, setTab] = useState<'my' | 'register'>('my');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [myPage, setMyPage] = useState(1);
  const [myPageSize, setMyPageSize] = useState(10);
  const [remarks, setRemarks] = useState('');

  // Office Register filters & form
  const [filterDate, setFilterDate] = useState(now.toISOString().slice(0, 10));
  const [filterStatus, setFilterStatus] = useState('');
  const [regPage, setRegPage] = useState(1);
  const [regPageSize, setRegPageSize] = useState(10);
  const [markEmpId, setMarkEmpId] = useState('');
  const [markDate, setMarkDate] = useState(now.toISOString().slice(0, 10));
  const [markStatus, setMarkStatus] = useState('Present');
  const [markRemarks, setMarkRemarks] = useState('');

  const { data: myData, isLoading: myLoading, error: myError } = useQuery({
    queryKey: ['my-attendance', year, month, myPage, myPageSize],
    queryFn: async () =>
      (
        await api.get<PagedResult<AttendanceRecord>>('/attendance/my', {
          params: { year, month, page: myPage, pageSize: myPageSize },
        })
      ).data,
    retry: false,
  });

  const { data: regData, isLoading: regLoading } = useQuery({
    queryKey: ['office-attendance', activeOfficeId, filterDate, filterStatus, regPage, regPageSize],
    queryFn: async () =>
      (
        await api.get<PagedResult<AttendanceRecord>>('/attendance/paged', {
          params: {
            date: filterDate || undefined,
            status: filterStatus || undefined,
            page: regPage,
            pageSize: regPageSize,
          },
        })
      ).data,
    enabled: isManager && tab === 'register',
  });

  const { data: empList } = useQuery({
    queryKey: ['attendance-employees', activeOfficeId],
    queryFn: async () =>
      (await api.get<PagedResult<EmployeeListItem>>('/employees?page=1&pageSize=100')).data,
    enabled: isManager && tab === 'register',
  });

  const checkInMut = useMutation({
    mutationFn: () => api.post<AttendanceRecord>('/attendance/check-in', { remarks: remarks || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-attendance'] });
      qc.invalidateQueries({ queryKey: ['office-attendance'] });
      setRemarks('');
      showToast('Checked in successfully');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const checkOutMut = useMutation({
    mutationFn: () => api.post<AttendanceRecord>('/attendance/check-out', { remarks: remarks || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-attendance'] });
      qc.invalidateQueries({ queryKey: ['office-attendance'] });
      setRemarks('');
      showToast('Checked out successfully');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  const markMut = useMutation({
    mutationFn: () =>
      api.post<AttendanceRecord>('/attendance/mark', {
        employeeId: Number(markEmpId),
        attendanceDate: markDate,
        status: markStatus,
        remarks: markRemarks || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['office-attendance'] });
      setMarkRemarks('');
      showToast('Attendance saved');
    },
    onError: (e) => showToast(getErrorMessage(e), 'error'),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Attendance</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Daily check-in / check-out and monthly attendance tracking
        </p>
      </div>

      {isManager && (
        <div className="flex gap-1 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setTab('my')}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
              tab === 'my'
                ? 'border-[#006837] text-[#01411C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            My Attendance
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
              tab === 'register'
                ? 'border-[#006837] text-[#01411C]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Office Attendance Register
          </button>
        </div>
      )}

      {tab === 'my' && (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional note / remarks for today..."
                className="flex-1 min-w-[200px] text-xs border border-slate-200 rounded-lg px-3 py-2"
              />
              <button
                type="button"
                onClick={() => checkInMut.mutate()}
                disabled={checkInMut.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C] disabled:opacity-50"
              >
                <LogIn className="h-3.5 w-3.5" /> Check In
              </button>
              <button
                type="button"
                onClick={() => checkOutMut.mutate()}
                disabled={checkOutMut.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" /> Check Out
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={month}
                onChange={(e) => {
                  setMonth(Number(e.target.value));
                  setMyPage(1);
                }}
                className="text-xs border border-slate-200 rounded-lg px-2.5 py-2 bg-white"
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={2020}
                max={2100}
                value={year}
                onChange={(e) => {
                  setYear(Number(e.target.value));
                  setMyPage(1);
                }}
                className="w-20 text-xs border border-slate-200 rounded-lg px-2.5 py-2"
              />
            </div>
          </div>

          {myError ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
              {getErrorMessage(myError)}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-medium text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Check In</th>
                      <th className="px-4 py-3">Check Out</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myLoading ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                          Loading attendance...
                        </td>
                      </tr>
                    ) : !myData?.items.length ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                          <CalendarCheck className="h-7 w-7 mx-auto mb-2 text-slate-300" />
                          No attendance records for {MONTHS[month - 1]} {year}.
                        </td>
                      </tr>
                    ) : (
                      myData.items.map((a) => (
                        <tr key={a.attendanceId} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-medium text-slate-900">{a.attendanceDate}</td>
                          <td className="px-4 py-3 font-mono text-slate-700">{fmtTime(a.checkInUtc)}</td>
                          <td className="px-4 py-3 font-mono text-slate-700">{fmtTime(a.checkOutUtc)}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 text-[11px] rounded-full border ${
                                STATUS_BADGE[a.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {a.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{a.remarks || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={myPage}
                pageSize={myPageSize}
                totalCount={myData?.totalCount ?? 0}
                onPageChange={setMyPage}
                onPageSizeChange={(sz) => {
                  setMyPageSize(sz);
                  setMyPage(1);
                }}
              />
            </div>
          )}
        </>
      )}

      {isManager && tab === 'register' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!markEmpId) {
                showToast('Select an employee', 'error');
                return;
              }
              markMut.mutate();
            }}
            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end"
          >
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-medium text-slate-700 mb-1">Employee</label>
              <select
                required
                value={markEmpId}
                onChange={(e) => setMarkEmpId(e.target.value)}
                className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 bg-white"
              >
                <option value="">Select employee...</option>
                {empList?.items.map((emp) => (
                  <option key={emp.employeeId} value={emp.employeeId}>
                    {emp.employeeCode} — {emp.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={markDate}
                onChange={(e) => setMarkDate(e.target.value)}
                className="text-xs border border-slate-200 rounded-lg px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={markStatus}
                onChange={(e) => setMarkStatus(e.target.value)}
                className="text-xs border border-slate-200 rounded-lg px-2.5 py-2 bg-white"
              >
                {['Present', 'Late', 'Half-Day', 'Leave', 'Absent'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[160px]">
              <label className="block text-xs font-medium text-slate-700 mb-1">Remarks</label>
              <input
                value={markRemarks}
                onChange={(e) => setMarkRemarks(e.target.value)}
                placeholder="Optional..."
                className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2"
              />
            </div>
            <button
              type="submit"
              disabled={markMut.isPending}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#006837] rounded-lg hover:bg-[#01411C]"
            >
              <Plus className="h-3.5 w-3.5" /> Mark
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-slate-700">Filter Date:</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => {
                setFilterDate(e.target.value);
                setRegPage(1);
              }}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
            />
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setRegPage(1);
              }}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
            >
              <option value="">All Statuses</option>
              {['Present', 'Late', 'Half-Day', 'Leave', 'Absent'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-medium text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Office / Dept</th>
                    <th className="px-4 py-3">Check In</th>
                    <th className="px-4 py-3">Check Out</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {regLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Loading office attendance...
                      </td>
                    </tr>
                  ) : !regData?.items.length ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No attendance records found for this filter.
                      </td>
                    </tr>
                  ) : (
                    regData.items.map((a) => (
                      <tr key={a.attendanceId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono">{a.attendanceDate}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{a.employeeName}</div>
                          <div className="text-[11px] font-mono text-slate-500">{a.employeeCode}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {a.departmentName} · {a.officeName}
                        </td>
                        <td className="px-4 py-3 font-mono">{fmtTime(a.checkInUtc)}</td>
                        <td className="px-4 py-3 font-mono">{fmtTime(a.checkOutUtc)}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 text-[11px] rounded-full border ${
                              STATUS_BADGE[a.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {a.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{a.remarks || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={regPage}
              pageSize={regPageSize}
              totalCount={regData?.totalCount ?? 0}
              onPageChange={setRegPage}
              onPageSizeChange={(sz) => {
                setRegPageSize(sz);
                setRegPage(1);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
