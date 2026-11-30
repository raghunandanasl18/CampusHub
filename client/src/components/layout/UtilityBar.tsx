import { Bell, Calendar, GraduationCap, Users, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useThemeStore } from '@/stores/themeStore';
import { useAuthStore } from '@/stores/authStore';

export function UtilityBar() {
  const { isDark, toggle } = useThemeStore();
  const user = useAuthStore((s) => s.user);
  const isCommittee = user?.role === 'TIMETABLE_COMMITTEE';

  return (
    <div className="bg-brand-navy text-white text-xs">
      <div className="container mx-auto max-w-7xl px-4 flex items-center justify-between h-8">
        <div className="flex items-center gap-3 sm:gap-4 overflow-x-auto">
          {!isCommittee && (
            <Link to="/" className="flex items-center gap-1 hover:text-brand-cream transition-colors shrink-0">
              <Bell className="h-3 w-3" /> <span className="hidden sm:inline">Notifications</span>
            </Link>
          )}
          {!isCommittee && user?.role !== 'HOD' && (
            <Link to="/timetable" className="flex items-center gap-1 hover:text-brand-cream transition-colors shrink-0">
              <Calendar className="h-3 w-3" /> Timetable
            </Link>
          )}
          {isCommittee && (
            <Link to="/timetable" className="flex items-center gap-1 hover:text-brand-cream transition-colors shrink-0">
              <Calendar className="h-3 w-3" /> Timetable
            </Link>
          )}
          {!isCommittee && (
            <>
              <Link to="/" className="hidden sm:flex items-center gap-1 hover:text-brand-cream transition-colors shrink-0">
                <GraduationCap className="h-3 w-3" /> Student
              </Link>
              <Link to="/" className="hidden sm:flex items-center gap-1 hover:text-brand-cream transition-colors shrink-0">
                <Users className="h-3 w-3" /> Staff
              </Link>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {user && (
            <span className="text-brand-cream truncate max-w-[140px] sm:max-w-none">
              {user.name} <span className="opacity-70 hidden sm:inline">({user.role})</span>
            </span>
          )}
          <button
            onClick={toggle}
            className="hover:text-brand-cream transition-colors p-1"
            title="Toggle dark mode"
            aria-label="Toggle dark mode"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
