import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Building2, ChevronDown, ChevronRight, LogOut, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { PageTreeNode } from '../types/api';
import { DynamicIcon } from './IconResolver';

function SidebarTreeItem({ node, depth = 0 }: { node: PageTreeNode; depth?: number }) {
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
          className="w-full flex items-center justify-between pr-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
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
              <SidebarTreeItem key={child.pageId} node={child} depth={depth + 1} />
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
          style={{ paddingLeft }}
          className={({ isActive }) =>
            `flex-1 flex items-center gap-2.5 pr-3 py-2 text-sm rounded-md transition-colors ${
              isActive
                ? 'bg-slate-900 text-white font-medium'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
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
            <SidebarTreeItem key={child.pageId} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

export function AppLayout() {
  const { user, authorizedPages, offices, activeOfficeId, switchOffice, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0">
        <div className="h-14 px-4 border-b border-slate-200 flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
            <Shield className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">Enterprise RBAC</div>
            <div className="text-[11px] text-slate-500 truncate">Multi-Office HRIS</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {authorizedPages.map((node) => (
            <SidebarTreeItem key={node.pageId} node={node} />
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 bg-slate-50/50">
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
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Building2 className="h-4 w-4 text-slate-400" />
            <span>
              Scope:{' '}
              <strong className="text-slate-800 font-medium">
                {user?.roleId === 1
                  ? activeOfficeId === 0
                    ? 'All Offices (Global)'
                    : offices.find((o) => o.officeId === activeOfficeId)?.officeName || 'Selected Office'
                  : user?.officeName}
              </strong>
            </span>
          </div>

          {user?.roleId === 1 && (
            <div className="flex items-center gap-2">
              <label htmlFor="office-switcher" className="text-xs font-medium text-slate-600">
                Active Office:
              </label>
              <select
                id="office-switcher"
                value={activeOfficeId}
                onChange={(e) => switchOffice(Number(e.target.value))}
                className="text-xs bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              >
                <option value={0}>All Offices (Global)</option>
                {offices.map((o) => (
                  <option key={o.officeId} value={o.officeId}>
                    {o.officeCode} — {o.officeName}
                  </option>
                ))}
              </select>
            </div>
          )}
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
