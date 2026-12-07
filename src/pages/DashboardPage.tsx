import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { EmployeeListItem, PagedResult } from '../types/api';

export function DashboardPage() {
  const { user, offices, activeOfficeId, getPermission } = useAuth();
  const canViewEmployees = Boolean(getPermission('hr.employees')?.canView);

  const { data: empData } = useQuery({
    queryKey: ['employees-count', activeOfficeId],
    queryFn: async () => (await api.get<PagedResult<EmployeeListItem>>('/employees?page=1&pageSize=1')).data,
    enabled: canViewEmployees,
  });

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src="/images/ppra-logo.webp"
            alt="PPRA Logo"
            className="h-12 w-12 object-contain rounded-lg border border-slate-200 p-1 bg-white shrink-0"
          />
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-slate-900">Welcome, {user?.fullName}</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              PPRA HRMS Solution · <span className="font-medium text-[#006837]">{user?.roleName}</span> ·{' '}
              {user?.officeName} ({user?.officeCode})
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Role Scope</span>
            <ShieldCheck className="h-4 w-4 text-[#006837]" />
          </div>
          <div className="mt-2 text-lg font-semibold text-slate-900">{user?.roleName}</div>
          <p className="text-xs text-slate-500 mt-1">
            {user?.roleId === 1
              ? 'Unrestricted global access with unmasked PII.'
              : user?.roleId === 2
              ? 'Office-scoped HR & operations with masked PII.'
              : 'Office-scoped self-service access.'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Active Offices</span>
            <Building2 className="h-4 w-4 text-[#006837]" />
          </div>
          <div className="mt-2 text-lg font-semibold text-slate-900">
            {offices.filter((o) => o.isActive).length}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {user?.roleId === 1 ? 'Switch active office from the top bar.' : 'Assigned office boundary enforced.'}
          </p>
        </div>

        {canViewEmployees && (
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Employees</span>
              <Users className="h-4 w-4 text-[#006837]" />
            </div>
            <div className="mt-2 text-lg font-semibold text-slate-900">{empData?.totalCount ?? '—'}</div>
            <Link to="/employees" className="text-xs font-medium text-[#006837] hover:text-[#01411C] mt-1 inline-block">
              View directory →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
