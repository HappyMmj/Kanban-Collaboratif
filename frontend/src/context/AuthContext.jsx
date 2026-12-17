import { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('token');
    let active = true;
    const handleSessionExpired = () => setUser(null);
    window.addEventListener('kanban:session-expired', handleSessionExpired);

    api.get('/auth/csrf')
      .then(() => api.get('/auth/me'))
      .then(({ data }) => { if (active) setUser(data.user); })
      .catch(() => { if (active) setUser(null); })
      .finally(() => { if (active) setIsAuthLoading(false); });

    return () => {
      active = false;
      window.removeEventListener('kanban:session-expired', handleSessionExpired);
    };
  }, []);

  const loginUser = (userData) => {
    setUser(userData);
  };

  const logoutUser = async () => {
    try {
      await api.post('/auth/logout');
      setUser(null);
    } catch {
      window.alert('La déconnexion n’a pas pu être confirmée. Vérifie ta connexion puis réessaie.');
    }
  };

  return (
    <AuthContext.Provider value={{ user, loginUser, logoutUser, isAuthLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

// oxlint-disable-next-line react/only-export-components
export const useAuth = () => useContext(AuthContext);
