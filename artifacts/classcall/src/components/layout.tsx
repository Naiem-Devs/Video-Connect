import React from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Header } from '@/components/header';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  
  return (
    <div className="min-h-[100dvh] flex flex-col bg-gray-50/30">
      {user && <Header />}
      <main className="flex-1 flex flex-col">
        {children}
      </main>
    </div>
  );
}
