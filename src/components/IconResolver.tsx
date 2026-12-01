import {
  Award,
  Building,
  Building2,
  FileSearch,
  FileText,
  FolderTree,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Lock,
  ShieldCheck,
  UserCheck,
  UserCircle,
  UserPlus,
  Users,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  UserCheck,
  UserPlus,
  Landmark,
  Building2,
  Award,
  UserCircle,
  ShieldCheck,
  Building,
  KeyRound,
  FolderTree,
  Lock,
  FileSearch,
  FileText,
};

export function DynamicIcon({ name, className = 'h-4 w-4' }: { name?: string | null; className?: string }) {
  const Icon = (name && ICON_MAP[name]) || FileText;
  return <Icon className={className} />;
}
