import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Building2, ChevronDown, ChevronRight, LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { PageTreeNode } from '../types/api';
import { DynamicIcon } from './IconResolver';

function SidebarTreeItem({
  node,
  depth = 0,
  onNavigate,
}: {
  node: PageTreeNode;
  depth?: number;
  onNavigate?: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const visibleChildren = node.children.filter((c) => c.isMenuVisible);
  const hasChildren = visibleChildren.length > 0;

  if (!node.isMenuVisible) return null;

  const paddingLeft = 12 + depth * 14;

  if (hasChildren && !node.routePath) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          style={{ paddingLeft }}
          className="w-full flex items-center justify-between pr-3 py-2 text-sm font-medium text-slate-600 hover:text-[#01411C] hover:bg-emerald-50/60 rounded-md transition-colors"
        >
          <span className="flex items-center gap-2.5 truncate">
            <DynamicIcon name={node.iconName} className="h-4 w-4 text-slate-500 shrink-0" />
            <span className="truncate">{node.pageTitle}</span>
          </span>
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          )}
        </button>
        {expanded && (
          <div className="mt-0.5 space-y-0.5">
            {visibleChildren.map((child) => (
              <SidebarTreeItem key={child.pageId} node={child} depth={depth + 1} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center">
        <NavLink
          to={node.routePath || '/dashboard'}
          end
          onClick={onNavigate}
          style={{ paddingLeft }}
          className={({ isActive }) =>
            `flex-1 flex items-center gap-2.5 pr-3 py-2 text-sm rounded-md transition-colors ${
              isActive
                ? 'bg-[var(--role-primary)] text-white font-medium shadow-xs'
                : 'text-slate-600 hover:text-[var(--role-dark)] hover:bg-[var(--role-tint)]'
            }`
          }
        >
          <DynamicIcon name={node.iconName} className="h-4 w-4 shrink-0" />
          <span className="truncate">{node.pageTitle}</span>
        </NavLink>
      </div>
      {hasChildren && (
        <div className="mt-0.5 space-y-0.5">
          {visibleChildren.map((child) => (
            <SidebarTreeItem key={child.pageId} node={child} depth={depth + 1} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  );
}

export function AppLayout() {
  const { user, authorizedPages, offices, activeOfficeId, switchOffice, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const roleAttr = user?.roleId === 1 ? 'superadmin' : user?.roleId === 2 ? 'admin' : 'employee';
    document.documentElement.setAttribute('data-role', roleAttr);
    return () => document.documentElement.removeAttribute('data-role');
  }, [user?.roleId]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 border-t-4 border-[var(--role-primary)]">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/40 md:hidden"
        />
      )}

      {/* Sidebar (Responsive Drawer on Mobile, Static on Desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 transform transition-transform duration-200 ease-in-out md:static md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2.5 bg-[var(--role-dark)] text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/images/ppra-logo.png"
              alt="PPRA Logo"
              className="h-9 w-9 object-contain rounded-md bg-white p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">PPRA HRMS Solution</div>
              <div className="text-[11px] text-emerald-100 truncate">Gov.pk · PMU Portal</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1 text-emerald-100 hover:text-white"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {authorizedPages.map((node) => (
            <SidebarTreeItem
              key={node.pageId}
              node={node}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 bg-slate-50/70">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-900 truncate">{user?.fullName}</div>
              <div className="text-[11px] text-slate-500 truncate">
                {user?.roleName} · {user?.officeCode}
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="min-h-14 bg-white border-b border-slate-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 text-xs text-slate-500 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 -ml-1 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <img
              src="/images/ppra-logo.png"
              alt="PPRA"
              className="h-6 w-6 object-contain md:hidden shrink-0"
            />
            <Building2 className="h-4 w-4 text-[var(--role-primary)] hidden sm:block shrink-0" />
            <span className="truncate">
              Scope:{' '}
              <strong className="text-slate-800 font-medium">
                {user?.roleId === 1
                  ? activeOfficeId === 0
                    ? 'All Offices (Global)'
                    : offices.find((o) => o.officeId === activeOfficeId)?.officeName || 'Selected Office'
                  : user?.officeName}
              </strong>
            </span>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--role-primary)] text-white">
              {user?.roleName}
            </span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Day (Light) Theme' : 'Switch to Night (Dark) Theme'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span>Day</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-600" />
                  <span>Night</span>
                </>
              )}
            </button>

            {user?.roleId === 1 && (
              <div className="flex items-center gap-2">
                <label htmlFor="office-switcher" className="text-xs font-medium text-slate-600 shrink-0">
                  Active Office:
                </label>
                <select
                  id="office-switcher"
                  value={activeOfficeId}
                  onChange={(e) => switchOffice(Number(e.target.value))}
                  className="text-xs bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#006837]/20 max-w-full"
                >
                  <option value={0}>All Offices (Global)</option>
                  {offices
                    .filter((o) => o.isActive)
                    .map((o) => (
                      <option key={o.officeId} value={o.officeId}>
                        {o.officeCode} — {o.officeName}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
