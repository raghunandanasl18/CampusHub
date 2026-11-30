import { Outlet } from 'react-router-dom';
import { UtilityBar } from './UtilityBar';
import { MainNav } from './MainNav';
import { Footer } from './Footer';

export function AppShell() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <UtilityBar />
      <MainNav />
      <main className="flex-1 container mx-auto px-4 py-6 max-w-7xl">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
