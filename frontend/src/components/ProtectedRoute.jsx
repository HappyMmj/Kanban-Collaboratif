import { Navigate } from 'react-router';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, isAuthLoading } = useAuth();
  if (isAuthLoading) return <div className="grid min-h-screen place-items-center text-sm text-gray-500">Vérification de la session…</div>;
  return user ? children : <Navigate to="/login" replace />;
}
