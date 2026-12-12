import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi, type AuthResult } from '../services/api';
import type { User } from '../types';

interface AuthContextValue { user: User | null; login: (email: string, password: string) => Promise<void>; register: (name: string, email: string, password: string) => Promise<void>; logout: () => void }
const AuthContext = createContext<AuthContextValue | null>(null);
const readUser = (): User | null => { try { const value = localStorage.getItem('evently.user'); return value ? JSON.parse(value) as User : null; } catch { return null; } };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readUser);
  const accept = ({ user: next, token }: AuthResult) => { localStorage.setItem('evently.user', JSON.stringify(next)); localStorage.setItem('evently.token', token); setUser(next); };
  const logout = () => { localStorage.removeItem('evently.token'); localStorage.removeItem('evently.user'); setUser(null); };
  useEffect(() => { const handle = () => setUser(null); window.addEventListener('evently:logout', handle); return () => window.removeEventListener('evently:logout', handle); }, []);
  const value = useMemo(() => ({ user, login: async (email: string, password: string) => accept(await authApi.login({ email, password })), register: async (name: string, email: string, password: string) => accept(await authApi.register({ name, email, password })), logout }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('useAuth must be used inside AuthProvider'); return value; }
