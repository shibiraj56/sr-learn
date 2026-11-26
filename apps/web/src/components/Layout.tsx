import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  FileBadge2,
  FileCheck2,
  FileSpreadsheet,
  FolderGit2,
  GitBranch,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Menu,
  Settings,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ProfileDropdown } from './ProfileDropdown';

interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
  end?: boolean;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const adminGroups: NavGroup[] = [
    {
      id: 'overview',
      title: 'Overview',
      items: [
        {
          label: 'Dashboard',
          to: '/admin',
          icon: <LayoutDashboard className="h-4 w-4" />,
          end: true,
        },
        {
          label: 'Central Analytics',
          to: '/admin/analytics',
          icon: <BarChart3 className="h-4 w-4" />,
          end: true,
        },
        {
          label: 'Reports & Export',
          to: '/admin/reports',
          icon: <FileSpreadsheet className="h-4 w-4" />,
        },
      ],
    },
    {
      id: 'people',
      title: 'Students & Tracks',
      items: [
        {
          label: 'Students',
          to: '/admin/students',
          icon: <Users className="h-4 w-4" />,
          end: true,
        },
        {
          label: 'Add Student',
          to: '/admin/students/new',
          icon: <UserPlus className="h-4 w-4" />,
        },
        { label: 'Internship Tracks', to: '/admin/tracks', icon: <Layers className="h-4 w-4" /> },
        {
          label: 'Track Assignments',
          to: '/admin/assignments',
          icon: <GitBranch className="h-4 w-4" />,
        },
        { label: 'Batches', to: '/admin/batches', icon: <CalendarRange className="h-4 w-4" /> },
      ],
    },
    {
      id: 'curriculum',
      title: 'Curriculum & Tasks',
      items: [
        { label: 'Courses', to: '/admin/courses', icon: <BookOpen className="h-4 w-4" /> },
        { label: 'Quizzes', to: '/admin/quizzes', icon: <ClipboardCheck className="h-4 w-4" /> },
        { label: 'Assignments', to: '/admin/tasks', icon: <FileCheck2 className="h-4 w-4" /> },
        { label: 'Projects', to: '/admin/projects', icon: <FolderGit2 className="h-4 w-4" /> },
      ],
    },
    {
      id: 'completion',
      title: 'Completion & Certs',
      items: [
        {
          label: 'Completions',
          to: '/admin/completions',
          icon: <CheckCircle2 className="h-4 w-4" />,
        },
        {
          label: 'Certificates',
          to: '/admin/certificates',
          icon: <Award className="h-4 w-4" />,
          end: true,
        },
        {
          label: 'Cert Templates',
          to: '/admin/certificates/templates',
          icon: <FileBadge2 className="h-4 w-4" />,
        },
      ],
    },
    {
      id: 'module-analytics',
      title: 'Module Analytics',
      items: [
        {
          label: 'Video Analytics',
          to: '/admin/analytics/video',
          icon: <BarChart3 className="h-4 w-4" />,
        },
        {
          label: 'Quiz Analytics',
          to: '/admin/analytics/quizzes',
          icon: <BarChart3 className="h-4 w-4" />,
        },
        {
          label: 'Task Analytics',
          to: '/admin/analytics/assignments',
          icon: <BarChart3 className="h-4 w-4" />,
        },
        {
          label: 'Project Analytics',
          to: '/admin/analytics/projects',
          icon: <BarChart3 className="h-4 w-4" />,
        },
      ],
    },
    {
      id: 'settings',
      title: 'Account',
      items: [
        {
          label: 'Profile & Settings',
          to: '/admin/profile',
          icon: <Settings className="h-4 w-4" />,
        },
      ],
    },
  ];

  const studentGroups: NavGroup[] = [
    {
      id: 'learning',
      title: 'Learning Portal',
      items: [
        {
          label: 'Dashboard',
          to: '/student',
          icon: <LayoutDashboard className="h-4 w-4" />,
          end: true,
        },
        {
          label: 'My Internship',
          to: '/student/internship',
          icon: <GraduationCap className="h-4 w-4" />,
        },
        { label: 'My Course', to: '/student/course', icon: <BookOpen className="h-4 w-4" /> },
      ],
    },
    {
      id: 'work',
      title: 'Assessments & Work',
      items: [
        { label: 'Quizzes', to: '/student/quizzes', icon: <ClipboardCheck className="h-4 w-4" /> },
        {
          label: 'Assignments',
          to: '/student/assignments',
          icon: <FileCheck2 className="h-4 w-4" />,
        },
        { label: 'Projects', to: '/student/projects', icon: <FolderGit2 className="h-4 w-4" /> },
      ],
    },
    {
      id: 'outcomes',
      title: 'Outcomes & Profile',
      items: [
        {
          label: 'Completion',
          to: '/student/completion',
          icon: <CheckCircle2 className="h-4 w-4" />,
        },
        { label: 'Certificates', to: '/student/certificates', icon: <Award className="h-4 w-4" /> },
        { label: 'My Profile', to: '/student/profile', icon: <Users className="h-4 w-4" /> },
      ],
    },
  ];

  const groups = user?.role === 'ADMIN' ? adminGroups : studentGroups;

  const renderNavGroups = (onNavigate?: () => void) => (
    <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
      {groups.map((group) => {
        const isCollapsed = Boolean(collapsedGroups[group.id]);
        return (
          <div key={group.id}>
            <button
              type="button"
              onClick={() => toggleGroup(group.id)}
              className="flex w-full items-center justify-between px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#94A3B8] hover:text-[#64748B]"
            >
              <span>{group.title}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
              />
            </button>

            {!isCollapsed ? (
              <div className="mt-1 space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors ${
                        isActive
                          ? 'border-l-[3px] border-[#0284C7] bg-[#E0F2FE] font-semibold text-[#0284C7]'
                          : 'font-medium text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                      }`
                    }
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#F1F5F9] text-[#1E293B]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#CBD5E1] bg-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-[#E2E8F0] px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0284C7] text-sm font-bold text-white shadow-xs">
            SR
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-[#0F172A]">SR Learn</div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#0284C7]">
              SR CODE LABS
            </div>
          </div>
        </div>

        {renderNavGroups()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col border-r border-[#CBD5E1] bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0284C7] text-xs font-bold text-white">
                  SR
                </div>
                <div>
                  <span className="block text-sm font-bold text-[#0F172A]">SR Learn</span>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#0284C7]">
                    SR CODE LABS
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavGroups(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#CBD5E1] bg-white/95 px-4 backdrop-blur-xs lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#CBD5E1] bg-white p-2 text-[#1E293B] hover:bg-[#F1F5F9] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-2.5 py-1 text-xs font-semibold text-[#0284C7]">
                {user?.role === 'ADMIN' ? 'Administrator Workspace' : 'Student Learning Portal'}
              </span>
            </div>
          </div>

          <ProfileDropdown user={user} onLogout={handleLogout} />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
