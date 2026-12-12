import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../types';

export function ProtectedRoute({ role }: { role?: Role }) {
  const { user } = useAuth();
  if (!user || !localStorage.getItem('evently.token')) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/events" replace />;
  return <Outlet />;
}
