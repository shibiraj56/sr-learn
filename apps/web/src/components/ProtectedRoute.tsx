import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { UserRole } from '@sr-learn/shared';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#BAE6FD] border-t-[#0284C7]" />
          <p className="text-sm font-medium text-[#64748B]">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallbackPath = user.role === 'ADMIN' ? '/admin' : '/student';
    return <Navigate to={fallbackPath} replace />;
  }

  return <Outlet />;
}
