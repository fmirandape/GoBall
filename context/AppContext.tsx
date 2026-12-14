import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { supabase, isLive } from '../lib/supabase';
import { fetchOwnerById } from '../lib/api';
import { Booking, MOCK_BOOKINGS } from '../data/courts';

export type UserMode = 'user' | 'owner';

export interface OwnerSignup {
  businessName: string;
  slug: string;
  city?: string;
  whatsapp?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  mode: UserMode;
  phone?: string;
}

interface AppContextType {
  user: User | null;
  bookings: Booking[];
  isAuthenticated: boolean;
  isLive: boolean;
  authReady: boolean;
  login: (email: string, password: string, mode: UserMode) => Promise<void>;
  loginWithGoogle: (mode: UserMode) => Promise<void>;
  loginWithApple: (mode: UserMode) => Promise<void>;
  register: (name: string, email: string, password: string, mode: UserMode, owner?: OwnerSignup) => Promise<'ok' | 'confirm_email'>;
  logout: () => void;
  addBooking: (booking: Booking) => void;
  cancelBooking: (bookingId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [bookings, setBookings] = useState<Booking[]>(MOCK_BOOKINGS);
  const [authReady, setAuthReady] = useState(!isLive);

  // Con Supabase: restaura la sesión del dueño y escucha cambios de login.
  const loadOwner = useCallback(async (session: any) => {
    if (!session?.user) {
      setUser(prev => (prev?.mode === 'owner' ? null : prev));
      return;
    }
    const owner = await fetchOwnerById(session.user.id).catch(() => null);
    setUser({
      id: session.user.id,
      name: owner?.ownerName || session.user.user_metadata?.owner_name || owner?.businessName || 'Dueño',
      email: session.user.email ?? '',
      mode: 'owner',
      phone: owner?.whatsapp,
    });
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => loadOwner(data.session)).finally(() => setAuthReady(true));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => loadOwner(session), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [loadOwner]);

  const login = useCallback(async (email: string, password: string, mode: UserMode) => {
    if (supabase && mode === 'owner') {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos' : error.message);
      await loadOwner(data.session);
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
    if (mode === 'owner') {
      setUser({
        id: 'owner1',
        name: 'Carlos Mendez',
        email: email || 'carlos@canchas.com',
        mode: 'owner',
        phone: '+54 11 1234-5678',
      });
    } else {
      setUser({
        id: 'user1',
        name: 'Juan Pérez',
        email: email || 'juan@example.com',
        mode: 'user',
        phone: '+54 11 9876-5432',
      });
    }
  }, [loadOwner]);

  const loginWithGoogle = useCallback(async (mode: UserMode) => {
    await new Promise(resolve => setTimeout(resolve, 800));
    await login('google@user.com', '', mode);
  }, [login]);

  const loginWithApple = useCallback(async (mode: UserMode) => {
    await new Promise(resolve => setTimeout(resolve, 800));
    await login('apple@user.com', '', mode);
  }, [login]);

  const register = useCallback(async (name: string, email: string, password: string, mode: UserMode, owner?: OwnerSignup): Promise<'ok' | 'confirm_email'> => {
    if (supabase && mode === 'owner') {
      if (!owner) throw new Error('Faltan los datos del complejo');
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            owner_name: name,
            business_name: owner.businessName,
            slug: owner.slug,
            city: owner.city ?? '',
            whatsapp: owner.whatsapp ?? '',
          },
        },
      });
      if (error) throw new Error(error.message);
      if (!data.session) return 'confirm_email';
      await loadOwner(data.session);
      return 'ok';
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
    setUser({
      id: mode === 'owner' ? 'owner1' : 'user_new',
      name,
      email,
      mode,
    });
    return 'ok';
  }, [loadOwner]);

  const logout = useCallback(() => {
    supabase?.auth.signOut();
    setUser(null);
  }, []);

  const addBooking = useCallback((booking: Booking) => {
    setBookings(prev => [booking, ...prev]);
  }, []);

  const cancelBooking = useCallback((bookingId: string) => {
    setBookings(prev =>
      prev.map(b => b.id === bookingId ? { ...b, status: 'cancelled' as const } : b)
    );
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        bookings,
        isAuthenticated: !!user,
        isLive,
        authReady,
        login,
        loginWithGoogle,
        loginWithApple,
        register,
        logout,
        addBooking,
        cancelBooking,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
