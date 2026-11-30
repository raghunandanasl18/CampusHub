import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Bell,
  Calendar,
  Clock,
  MessageCircle,
  Lightbulb,
  AlertTriangle,
  Megaphone,
  ArrowRight,
  MapPin,
  User as UserIcon,
  CheckCircle2,
  FileWarning,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';

const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function getTeacherDisplay(slot: any): string {
  if (slot.isBatchSplit && slot.batches?.length) {
    return slot.batches
      .map((b: any) => `${b.batchLabel}: ${b.faculty?.map((f: any) => f.faculty?.name).join(', ') || 'TBA'}`)
      .join(' | ');
  }
  return slot.facultyName || 'Department / Activity';
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['today-dashboard'],
    queryFn: async () => (await api.get('/today')).data,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    const socket = getSocket();
    if (user?.section?.id) {
      socket.emit('join:section', user.section.id);
    }
    const onPublished = (payload: any) => {
      toast({ title: 'Timetable Updated', description: payload.message });
      queryClient.invalidateQueries({ queryKey: ['today-dashboard'] });
    };
    socket.on('timetable:published', onPublished);
    return () => {
      socket.off('timetable:published', onPublished);
    };
  }, [user?.section?.id, queryClient]);

  const periodMap = useMemo(() => {
    const map = new Map<number, any>();
    for (const p of data?.periods || []) {
      if (!p.isBreak) map.set(p.periodNumber, p);
    }
    return map;
  }, [data?.periods]);

  const { currentSlot, nextSlot } = useMemo(() => {
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    let curr: any = null;
    let nxt: any = null;

    for (const s of data?.todaySlots || []) {
      const startP = periodMap.get(s.startPeriod);
      const endP = periodMap.get(s.startPeriod + s.periodSpan - 1);
      if (!startP || !endP) continue;
      const startM = parseMinutes(startP.startTime);
      const endM = parseMinutes(endP.endTime);

      if (nowMins >= startM && nowMins <= endM) {
        curr = { ...s, startTime: startP.startTime, endTime: endP.endTime };
      } else if (nowMins < startM && !nxt) {
        nxt = { ...s, startTime: startP.startTime, endTime: endP.endTime };
      }
    }
    return { currentSlot: curr, nextSlot: nxt };
  }, [data?.todaySlots, periodMap]);

  // ── 1. TIMETABLE COMMITTEE DASHBOARD ────────────────────────────────────────
  if (user?.role === 'TIMETABLE_COMMITTEE') {
    const sections = data?.sectionStatuses || [];
    const pending = sections.filter((s: any) => s.status !== 'PUBLISHED');
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Timetable Committee Portal</h1>
            <p className="text-sm text-muted-foreground">
              Manage, edit, conflict-check, and publish CSE section timetables
            </p>
          </div>
          <Link
            to="/timetable"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 w-fit"
          >
            <Calendar className="h-4 w-4" /> Open Timetable Studio
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="text-xs font-semibold text-muted-foreground uppercase">Total CSE Sections</div>
            <div className="text-3xl font-bold mt-1">{sections.length}</div>
          </div>
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="text-xs font-semibold text-emerald-600 uppercase">Published</div>
            <div className="text-3xl font-bold mt-1 text-emerald-600">{data?.publishedCount ?? 0}</div>
          </div>
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="text-xs font-semibold text-amber-600 uppercase">Pending / Drafts</div>
            <div className="text-3xl font-bold mt-1 text-amber-600">{data?.pendingCount ?? 0}</div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <h2 className="font-semibold text-base flex items-center gap-2">
            <FileWarning className="h-4 w-4 text-amber-500" />
            Pending Timetables ({pending.length})
          </h2>
          {pending.length === 0 ? (
            <div className="text-sm text-emerald-600 flex items-center gap-2 py-3">
              <CheckCircle2 className="h-4 w-4" /> All 15 CSE sections have published timetables!
            </div>
          ) : (
            <div className="space-y-2">
              {pending.map((s: any) => (
                <div key={s.sectionId} className="flex items-center justify-between p-3 rounded-lg border border-border text-sm">
                  <div>
                    <div className="font-semibold">{s.label}</div>
                    <div className="text-xs text-muted-foreground">Room: {s.classRoom} · {s.classTeacher}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-semibold">{s.status}</span>
                    <Link to="/timetable" className="text-xs text-primary font-medium hover:underline">
                      Edit →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <h2 className="font-semibold text-base">All 15 CSE Sections Status</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sections.map((s: any) => (
              <Link
                key={s.sectionId}
                to="/timetable"
                className="p-3 rounded-lg border border-border hover:border-primary/40 transition-colors flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-sm">{s.label}</div>
                  <div className="text-muted-foreground">{s.classRoom} · v{s.versionNumber}</div>
                </div>
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full font-semibold',
                    s.status === 'PUBLISHED'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  )}
                >
                  {s.status}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── 2. HOD DASHBOARD ────────────────────────────────────────────────────────
  if (user?.role === 'HOD') {
    const complaints = data?.complaints || [];
    const suggestions = data?.suggestions || [];
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">HOD Oversight Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              Review &amp; resolve student/faculty complaints and department suggestions
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/complaints" className="px-3 py-2 rounded-lg bg-brand-red text-white text-xs font-medium">
              Open Complaints Portal
            </Link>
            <Link to="/suggestions" className="px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium">
              Open Suggestions
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Received Complaints */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-brand-red" />
                Received Complaints ({complaints.length})
              </h2>
              <Link to="/complaints" className="text-xs text-primary hover:underline">Manage all →</Link>
            </div>
            {complaints.length === 0 ? (
              <p className="text-sm text-muted-foreground">No complaints received.</p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto">
                {complaints.map((c: any) => (
                  <div key={c.id} className="p-3 rounded-lg border border-border text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 font-bold">{c.severity}</span>
                        <span className="font-semibold text-sm">{c.title}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-semibold">{c.status}</span>
                    </div>
                    <p className="text-muted-foreground line-clamp-2">{c.description}</p>
                    <div className="text-[11px] text-muted-foreground pt-0.5">
                      {c.category} · {c.isAnonymous ? 'Anonymous' : `${c.author?.name} (${c.author?.usn || c.author?.email})`}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Received Suggestions */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                Received Suggestions ({suggestions.length})
              </h2>
              <Link to="/suggestions" className="text-xs text-primary hover:underline">Respond →</Link>
            </div>
            {suggestions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No suggestions submitted yet.</p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto">
                {suggestions.map((s: any) => (
                  <div key={s.id} className="p-3 rounded-lg border border-border text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{s.title}</span>
                      <span className="px-2 py-0.5 rounded bg-muted font-semibold">{s.status}</span>
                    </div>
                    <p className="text-muted-foreground line-clamp-2">{s.description}</p>
                    <div className="text-[11px] text-muted-foreground">
                      {s.category} · {s.upvoteCount} upvotes · by {s.authorName}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── 3. STUDENT & FACULTY TODAY DASHBOARD ────────────────────────────────────
  const isFaculty = user?.role === 'FACULTY';

  const markAllRead = async () => {
    await api.post('/today/notifications/read-all');
    queryClient.invalidateQueries({ queryKey: ['today-dashboard'] });
  };

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
            {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isFaculty
              ? `Faculty Schedule — ${user?.name} · ${DAY_NAMES[data?.dayOfWeek || 1]}`
              : `${user?.section?.branch ?? 'CSE'} ${user?.section?.semester ?? 5}th '${user?.section?.division ?? 'B'}' ${user?.section?.subDivision ?? ''} · ${DAY_NAMES[data?.dayOfWeek || 1]}`}
            {data?.isSundayPreview && ' (Showing Monday preview)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/chat"
            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-card text-xs font-medium hover:border-primary/40 transition-colors"
          >
            <MessageCircle className="h-4 w-4 text-primary" />
            <span>Unread Chats</span>
            <span className="px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px]">
              {data?.unreadChats ?? 0}
            </span>
          </Link>
          <Link
            to="/timetable"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
          >
            <Calendar className="h-4 w-4" /> Full Timetable
          </Link>
        </div>
      </div>

      {/* Current & Next Class / Lecture Highlight */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> {isFaculty ? 'Current Lecture' : 'Current Period'}
            </span>
            {currentSlot && (
              <span className="text-xs font-medium text-muted-foreground">
                {currentSlot.startTime} – {currentSlot.endTime}
              </span>
            )}
          </div>
          {currentSlot ? (
            <div className="space-y-1.5">
              <div className="text-xl font-bold text-foreground">
                {currentSlot.subject?.name || currentSlot.activityName}
                {currentSlot.subject?.code && (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">({currentSlot.subject.code})</span>
                )}
              </div>
              <div className="text-xs text-muted-foreground flex flex-wrap gap-3">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <MapPin className="h-3.5 w-3.5 text-primary" /> Room: {currentSlot.roomNumber}
                </span>
                {isFaculty ? (
                  <span className="flex items-center gap-1 font-medium text-primary">
                    <Users className="h-3.5 w-3.5" /> Class: {currentSlot.sectionLabel}
                    {currentSlot.batchLabel ? ` (${currentSlot.batchLabel})` : ''}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 font-medium text-foreground">
                    <UserIcon className="h-3.5 w-3.5 text-primary" /> Teacher: {getTeacherDisplay(currentSlot)}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {isFaculty ? 'No lecture scheduled right now.' : 'No class in session right now.'}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <ArrowRight className="h-3.5 w-3.5" /> {isFaculty ? 'Next Lecture' : 'Next Upcoming Period'}
            </span>
            {nextSlot && (
              <span className="text-xs font-medium text-muted-foreground">
                {nextSlot.startTime} – {nextSlot.endTime}
              </span>
            )}
          </div>
          {nextSlot ? (
            <div className="space-y-1.5">
              <div className="text-xl font-bold text-foreground">
                {nextSlot.subject?.name || nextSlot.activityName}
                {nextSlot.subject?.code && (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">({nextSlot.subject.code})</span>
                )}
              </div>
              <div className="text-xs text-muted-foreground flex flex-wrap gap-3">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <MapPin className="h-3.5 w-3.5 text-primary" /> Room: {nextSlot.roomNumber}
                </span>
                {isFaculty ? (
                  <span className="flex items-center gap-1 font-medium text-primary">
                    <Users className="h-3.5 w-3.5" /> Class: {nextSlot.sectionLabel}
                    {nextSlot.batchLabel ? ` (${nextSlot.batchLabel})` : ''}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 font-medium text-foreground">
                    <UserIcon className="h-3.5 w-3.5 text-primary" /> Teacher: {getTeacherDisplay(nextSlot)}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {isFaculty ? 'No more lectures scheduled for today.' : 'No more classes scheduled for today.'}
            </p>
          )}
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Timeline */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-5 space-y-4">
          <h2 className="font-semibold text-base flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            {DAY_NAMES[data?.dayOfWeek || 1]}'s {isFaculty ? 'Teaching Schedule' : 'Classes'}
          </h2>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading schedule...</p>
          ) : (data?.todaySlots?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">No classes scheduled.</p>
          ) : (
            <div className="space-y-2.5">
              {data.todaySlots.map((slot: any) => {
                const startP = periodMap.get(slot.startPeriod);
                const endP = periodMap.get(slot.startPeriod + slot.periodSpan - 1);
                const isCurrent = currentSlot?.id === slot.id;
                return (
                  <div
                    key={slot.id}
                    className={cn(
                      'flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border transition-colors',
                      isCurrent ? 'border-primary bg-primary/5' : 'border-border bg-background/50'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="text-xs font-mono font-semibold text-primary w-24 shrink-0">
                        {startP?.startTime}–{endP?.endTime}
                      </div>
                      <div>
                        <div className="font-semibold text-sm text-foreground">
                          {slot.subject?.shortName || slot.activityName}
                          {slot.subject?.code && (
                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                              ({slot.subject.code})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {isFaculty
                            ? `Class: ${slot.sectionLabel}${slot.batchLabel ? ` (${slot.batchLabel})` : ''}`
                            : getTeacherDisplay(slot)}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs font-medium text-muted-foreground shrink-0">
                      {slot.isBatchSplit ? 'Labs 1 & 2' : slot.roomNumber}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Notifications & Announcements */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm flex items-center gap-2">
                <Bell className="h-4 w-4 text-brand-red" />
                Notifications
                {(data?.unreadNotifications ?? 0) > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-brand-red text-white text-[10px]">
                    {data.unreadNotifications}
                  </span>
                )}
              </h2>
              {(data?.unreadNotifications ?? 0) > 0 && (
                <button onClick={markAllRead} className="text-[11px] text-primary hover:underline">
                  Mark all read
                </button>
              )}
            </div>
            {(data?.notifications?.length ?? 0) === 0 ? (
              <p className="text-xs text-muted-foreground">You're all caught up!</p>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {data.notifications.map((n: any) => (
                  <div
                    key={n.id}
                    className={cn(
                      'p-2.5 rounded-lg border text-xs',
                      n.isRead ? 'border-border/50 opacity-70' : 'border-primary/30 bg-primary/5'
                    )}
                  >
                    <div className="font-semibold">{n.title}</div>
                    <div className="text-muted-foreground mt-0.5">{n.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card border border-border rounded-xl p-5 space-y-3">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary" />
              Latest Announcements
            </h2>
            {(data?.announcements?.length ?? 0) === 0 ? (
              <p className="text-xs text-muted-foreground">No announcements yet.</p>
            ) : (
              <div className="space-y-2">
                {data.announcements.map((a: any) => (
                  <div key={a.id} className="p-2.5 rounded-lg bg-muted/40 text-xs">
                    <div className="font-semibold">{a.sender?.name}</div>
                    <div className="text-muted-foreground mt-0.5 line-clamp-2">{a.content}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
