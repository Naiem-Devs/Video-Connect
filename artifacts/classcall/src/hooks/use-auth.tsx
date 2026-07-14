import React, { createContext, useContext, useState, useEffect } from 'react';
import { useGetMe, User } from '@workspace/api-client-react';

interface AuthContextType {
  user: User | null;
  token: string | null;
  setAuth: (token: string, user: User) => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setTokenState] = useState<string | null>(() => localStorage.getItem('classcall_token'));
  
  const { data: user, isLoading, error } = useGetMe({
    query: {
      enabled: !!token,
      queryKey: ['/api/auth/me'],
      retry: false
    }
  });

  useEffect(() => {
    if (error) {
      setTokenState(null);
      localStorage.removeItem('classcall_token');
    }
  }, [error]);

  const setAuth = (newToken: string, newUser: User) => {
    localStorage.setItem('classcall_token', newToken);
    setTokenState(newToken);
  };

  const logout = () => {
    localStorage.removeItem('classcall_token');
    setTokenState(null);
  };

  return (
    <AuthContext.Provider value={{ user: user || null, token, setAuth, logout, isLoading: isLoading && !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
