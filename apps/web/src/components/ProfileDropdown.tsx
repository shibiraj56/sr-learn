import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, User as UserIcon } from 'lucide-react';
import type { AuthUser } from '@sr-learn/shared';

interface ProfileDropdownProps {
  user: AuthUser | null;
  onLogout: () => Promise<void>;
}

function getInitials(fullName?: string): string {
  if (!fullName) return 'U';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first || !last) return 'U';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export function ProfileDropdown({ user, onLogout }: ProfileDropdownProps) {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const profilePath = user?.role === 'ADMIN' ? '/admin/profile' : '/student/profile';
  const initials = getInitials(user?.fullName);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleNavigateProfile = () => {
    setIsOpen(false);
    navigate(profilePath);
  };

  const handleSignOut = async () => {
    setIsOpen(false);
    await onLogout();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Open account menu"
        className="flex items-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-left transition hover:border-[#0284C7] hover:bg-[#F0F9FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:ring-offset-1"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] text-xs font-bold text-[#0284C7]">
          {initials}
        </div>

        <div className="hidden min-w-0 text-left sm:block">
          <p className="max-w-[160px] truncate text-xs font-semibold text-[#0F172A]">
            {user?.fullName ?? 'Account'}
          </p>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#0284C7]">
            {user?.role ?? ''}
          </p>
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#0284C7]' : ''
          }`}
        />
      </button>

      {isOpen ? (
        <div
          role="menu"
          aria-label="Account actions"
          className="absolute right-0 top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] origin-top-right rounded-xl border border-[#CBD5E1] bg-white p-1.5 shadow-lg shadow-[#0F172A]/8"
        >
          <div className="border-b border-[#E2E8F0] px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-[#0F172A]">{user?.fullName}</p>
            {user?.email ? <p className="truncate text-xs text-[#64748B]">{user.email}</p> : null}
            {user?.role ? (
              <span className="mt-1.5 inline-block rounded-md border border-[#BAE6FD] bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0284C7]">
                {user.role}
              </span>
            ) : null}
          </div>

          <div className="py-1">
            <button
              type="button"
              role="menuitem"
              onClick={handleNavigateProfile}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#1E293B] transition hover:bg-[#E0F2FE]/70 hover:text-[#0284C7] focus-visible:bg-[#E0F2FE]/70 focus-visible:text-[#0284C7] focus-visible:outline-none"
            >
              <UserIcon className="h-4 w-4 shrink-0" />
              <span>My Profile</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => void handleSignOut()}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#1E293B] transition hover:bg-[#E0F2FE]/70 hover:text-[#0284C7] focus-visible:bg-[#E0F2FE]/70 focus-visible:text-[#0284C7] focus-visible:outline-none"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
