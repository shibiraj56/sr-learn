import { Shield, User } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';

export function AdminProfilePage() {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Admin Profile & Settings
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Your SR CODE LABS administrator account and session security details.
        </p>
      </div>

      <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0284C7] text-xl font-bold text-white">
            {user.fullName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-bold text-[#0F172A]">{user.fullName}</h2>
              <Badge variant="purple">{user.role}</Badge>
            </div>
            <p className="text-sm text-[#64748B]">{user.email}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 border-t border-[#CBD5E1] pt-6 sm:grid-cols-2">
          <div className="rounded-xl bg-[#F8FAFC] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              <User className="h-3.5 w-3.5" />
              <span>Account Status</span>
            </div>
            <p className="mt-2 text-sm font-semibold text-[#0F172A]">
              {user.isActive ? 'Active Administrator' : 'Inactive'}
            </p>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              <Shield className="h-3.5 w-3.5" />
              <span>Authentication</span>
            </div>
            <p className="mt-2 text-sm font-semibold text-[#0F172A]">
              HTTP-Only JWT Session Cookie
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
