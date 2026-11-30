import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Calendar,
  MessageCircle,
  Lightbulb,
  AlertTriangle,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { cn } from '@/lib/utils';
import bmsitLogo from '@/assets/bmsit-logo.svg';

export function MainNav() {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = user?.role || 'STUDENT';

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { to: '/timetable', label: 'Timetable', icon: Calendar, show: role !== 'HOD' },
    {
      to: '/chat',
      label: 'Chat',
      icon: MessageCircle,
      show: role !== 'TIMETABLE_COMMITTEE' && role !== 'HOD',
    },
    {
      to: '/suggestions',
      label: 'Suggestions',
      icon: Lightbulb,
      show: role !== 'TIMETABLE_COMMITTEE',
    },
    {
      to: '/complaints',
      label: role === 'HOD' ? 'Review Complaints' : 'Complaints',
      icon: AlertTriangle,
      show: role !== 'TIMETABLE_COMMITTEE',
    },
  ].filter((item) => item.show);

  return (
    <header className="bg-white dark:bg-card border-b border-border sticky top-0 z-50 shadow-sm">
      <div className="container mx-auto max-w-7xl px-4 flex items-center justify-between h-14">
        <Link to="/" className="flex items-center gap-2.5 font-semibold text-lg shrink-0">
          <img src={bmsitLogo} alt="BMSIT&M" className="h-8 sm:h-9 w-auto" />
          <span className="text-primary text-base sm:text-lg">BMSIT&amp;M</span>
          <span className="text-muted-foreground hidden md:inline text-sm font-normal">CampusHub</span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const isActive = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            onClick={() => logout()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors ml-2"
            title="Logout"
            aria-label="Logout"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </nav>

        {/* Mobile Menu Button */}
        <div className="flex md:hidden items-center gap-2">
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileOpen && (
        <nav className="md:hidden border-t border-border bg-white dark:bg-card px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            onClick={() => {
              setMobileOpen(false);
              logout();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </nav>
      )}
    </header>
  );
}
