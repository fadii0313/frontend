import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { EmployeeFormPage } from './pages/EmployeeFormPage';
import { MyProfilePage } from './pages/MyProfilePage';
import { MyPaySlipsPage } from './pages/MyPaySlipsPage';
import { AttendancePage } from './pages/AttendancePage';
import { DepartmentsPage, DesignationsPage } from './pages/OrganizationPages';
import { PayrollPage } from './pages/PayrollPage';
import {
  AuditLogsPage,
  OfficesPage,
  PageTreeAdminPage,
  PermissionsMatrixPage,
  UsersPage,
} from './pages/AdminPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({ children, allowChangePassword = false }: { children: React.ReactNode; allowChangePassword?: boolean }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-xs text-slate-500">
        Restoring session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword && !allowChangePassword) {
    return <Navigate to="/change-password" replace />;
  }
  return <>{children}</>;
}

function PermissionRoute({
  pageKey,
  superAdminOnly = false,
  children,
}: {
  pageKey?: string;
  superAdminOnly?: boolean;
  children: React.ReactNode;
}) {
  const { user, getPermission } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (superAdminOnly && user.roleId !== 1) return <Navigate to="/dashboard" replace />;
  if (pageKey && user.roleId !== 1 && !getPermission(pageKey)?.canView) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/change-password"
                element={
                  <ProtectedRoute allowChangePassword>
                    <ChangePasswordPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="my-profile" element={<MyProfilePage />} />

                <Route
                  path="employees"
                  element={
                    <PermissionRoute pageKey="hr.employees">
                      <EmployeesPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="employees/salary"
                  element={
                    <PermissionRoute pageKey="hr.employees.salary">
                      <EmployeesPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="employees/new"
                  element={
                    <PermissionRoute pageKey="hr.employees">
                      <EmployeeFormPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="employees/:id/edit"
                  element={
                    <PermissionRoute pageKey="hr.employees">
                      <EmployeeFormPage />
                    </PermissionRoute>
                  }
                />

                <Route
                  path="departments"
                  element={
                    <PermissionRoute pageKey="hr.departments">
                      <DepartmentsPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="designations"
                  element={
                    <PermissionRoute pageKey="hr.designations">
                      <DesignationsPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="payroll"
                  element={
                    <PermissionRoute pageKey="hr.payroll">
                      <PayrollPage />
                    </PermissionRoute>
                  }
                />

                <Route
                  path="admin/offices"
                  element={
                    <PermissionRoute superAdminOnly>
                      <OfficesPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="admin/users"
                  element={
                    <PermissionRoute pageKey="admin.users">
                      <UsersPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="admin/pages"
                  element={
                    <PermissionRoute superAdminOnly>
                      <PageTreeAdminPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="admin/permissions"
                  element={
                    <PermissionRoute superAdminOnly>
                      <PermissionsMatrixPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="admin/audit-logs"
                  element={
                    <PermissionRoute pageKey="admin.audit">
                      <AuditLogsPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="my-payslips"
                  element={
                    <PermissionRoute pageKey="self_service.payslips">
                      <MyPaySlipsPage />
                    </PermissionRoute>
                  }
                />
                <Route
                  path="attendance"
                  element={
                    <PermissionRoute pageKey="self_service.attendance">
                      <AttendancePage />
                    </PermissionRoute>
                  }
                />
              </Route>
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
