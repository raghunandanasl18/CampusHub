import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DndContext, useDraggable, useDroppable, DragEndEvent } from '@dnd-kit/core';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  History,
  Plus,
  Save,
  Send,
  Trash2,
  Users,
  Building2,
  Settings,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';

const DAYS = [
  { id: 1, label: 'MONDAY' },
  { id: 2, label: 'TUESDAY' },
  { id: 3, label: 'WEDNESDAY' },
  { id: 4, label: 'THURSDAY' },
  { id: 5, label: 'FRIDAY' },
  { id: 6, label: 'SATURDAY' },
];

const COMMITTEE_ROLES = ['TIMETABLE_COMMITTEE', 'HOD', 'ADMIN'];

function DraggableSubject({ subject }: { subject: any }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `palette-${subject.id}`,
    data: { subject },
  });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        'px-3 py-2 rounded-lg border border-border bg-card text-xs cursor-grab active:cursor-grabbing hover:border-primary transition-colors shadow-sm',
        isDragging && 'opacity-50 ring-2 ring-primary z-50'
      )}
    >
      <div className="font-semibold text-foreground">{subject.shortName}</div>
      <div className="text-[10px] text-muted-foreground truncate">{subject.code} · {subject.type}</div>
    </div>
  );
}

function DroppableCell({
  id,
  colSpan,
  children,
  hasConflict,
  onClick,
  canEdit,
}: {
  id: string;
  colSpan?: number;
  children: React.ReactNode;
  hasConflict?: boolean;
  onClick?: () => void;
  canEdit?: boolean;
}) {
  const { isOver, setNodeRef } = useDroppable({ id });

  return (
    <td
      ref={setNodeRef}
      colSpan={colSpan}
      onClick={onClick}
      tabIndex={canEdit ? 0 : undefined}
      onKeyDown={(e) => {
        if (canEdit && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={cn(
        'border border-border p-1.5 align-middle text-center transition-colors min-w-[95px] h-16 relative',
        canEdit && 'cursor-pointer hover:bg-primary/5 focus:outline-none focus:ring-2 focus:ring-primary inset-0',
        isOver && 'bg-primary/15 ring-2 ring-primary',
        hasConflict && 'bg-red-50 dark:bg-red-950/30 ring-2 ring-red-500'
      )}
    >
      {children}
    </td>
  );
}

export function TimetablePage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const canEdit = user ? ['TIMETABLE_COMMITTEE', 'ADMIN'].includes(user.role) : false;

  const [activeTab, setActiveTab] = useState<'grid' | 'faculty' | 'rooms' | 'master'>('grid');
  const [selectedSectionId, setSelectedSectionId] = useState<string>(user?.section?.id || 'sec-cse-5b-1');
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>('');
  const [editingSlot, setEditingSlot] = useState<any | null>(null);
  const [showChangeLog, setShowChangeLog] = useState(false);

  const { data: master, isLoading: masterLoading } = useQuery({
    queryKey: ['timetable-master'],
    queryFn: async () => (await api.get('/timetable/master')).data,
  });

  const { data: sectionData, isLoading: sectionLoading } = useQuery({
    queryKey: ['timetable-section', selectedSectionId],
    queryFn: async () => (await api.get(`/timetable/section/${selectedSectionId}`)).data,
    enabled: !!selectedSectionId,
  });

  const effectiveFacultyId = selectedFacultyId || master?.faculty?.[0]?.id || '';
  const { data: facultySchedule } = useQuery({
    queryKey: ['timetable-faculty', effectiveFacultyId],
    queryFn: async () => (await api.get(`/timetable/faculty/${effectiveFacultyId}`)).data,
    enabled: activeTab === 'faculty' && !!effectiveFacultyId,
  });

  const { data: roomOccupancy } = useQuery({
    queryKey: ['timetable-rooms'],
    queryFn: async () => (await api.get('/timetable/rooms/occupancy')).data,
    enabled: activeTab === 'rooms',
  });

  const activeVersion = sectionData?.activeVersion;
  const conflicts: any[] = sectionData?.conflicts || [];
  const selectedSection = master?.sections?.find((s: any) => s.id === selectedSectionId);

  const createDraftMut = useMutation({
    mutationFn: async (copyFromVersionId?: string) =>
      (await api.post(`/timetable/section/${selectedSectionId}/draft`, { copyFromVersionId })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timetable-section', selectedSectionId] });
      toast({ title: 'Draft created', description: 'You can now edit slots and publish when ready.' });
    },
    onError: (err: any) => toast({ title: 'Error', description: err.response?.data?.error || 'Failed', variant: 'destructive' }),
  });

  const saveSlotsMut = useMutation({
    mutationFn: async (payload: { slots: any[]; changeSummary?: string }) =>
      (await api.put(`/timetable/version/${activeVersion.id}/slots`, payload)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['timetable-section', selectedSectionId] });
      if (res.conflicts?.length > 0) {
        toast({ title: 'Saved with conflicts', description: `${res.conflicts.length} conflict(s) detected.`, variant: 'destructive' });
      } else {
        toast({ title: 'Timetable saved', description: 'Zero conflicts detected.' });
      }
    },
    onError: (err: any) => toast({ title: 'Save failed', description: err.response?.data?.error || 'Failed', variant: 'destructive' }),
  });

  const publishMut = useMutation({
    mutationFn: async () => (await api.post(`/timetable/version/${activeVersion.id}/publish`)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timetable-section', selectedSectionId] });
      toast({ title: 'Timetable Published!', description: 'Students and faculty have been notified.' });
    },
    onError: (err: any) => {
      toast({
        title: 'Publish Blocked',
        description: err.response?.data?.error || 'Resolve conflicts before publishing.',
        variant: 'destructive',
      });
    },
  });

  const sortedPeriods = useMemo(() => {
    if (!master?.periods) return [];
    return [...master.periods].sort((a: any, b: any) => a.sortOrder - b.sortOrder);
  }, [master?.periods]);

  const conflictSlotIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of conflicts) {
      for (const id of c.slotIds || []) set.add(id);
    }
    return set;
  }, [conflicts]);

  const handleDragEnd = (event: DragEndEvent) => {
    if (!canEdit || !activeVersion || activeVersion.status !== 'DRAFT') {
      if (canEdit && activeVersion?.status === 'PUBLISHED') {
        toast({ title: 'Published version', description: 'Click "New Draft" to make edits.', variant: 'destructive' });
      }
      return;
    }
    const { active, over } = event;
    if (!over) return;
    const subject = active.data.current?.subject;
    if (!subject) return;

    const [, dayStr, periodStr] = String(over.id).split('-');
    const dayOfWeek = Number(dayStr);
    const startPeriod = Number(periodStr);

    const existingSlots: any[] = activeVersion.slots || [];
    const filtered = existingSlots.filter(
      (s) => !(s.dayOfWeek === dayOfWeek && s.startPeriod === startPeriod)
    );

    const mapped = [
      ...filtered.map(toSlotPayload),
      {
        dayOfWeek,
        startPeriod,
        periodSpan: subject.type === 'LAB' ? 2 : 1,
        subjectId: subject.id,
        activityName: null,
        facultyId: null,
        roomId: master?.rooms?.find((r: any) => r.roomNumber === selectedSection?.classRoom)?.id || null,
        isBatchSplit: false,
      },
    ];
    saveSlotsMut.mutate({
      slots: mapped,
      changeSummary: `Assigned ${subject.shortName} to ${DAYS[dayOfWeek - 1]?.label} Period ${startPeriod}`,
    });
  };

  function toSlotPayload(s: any) {
    return {
      dayOfWeek: s.dayOfWeek,
      startPeriod: s.startPeriod,
      periodSpan: s.periodSpan,
      subjectId: s.subjectId || null,
      activityName: s.activityName || null,
      facultyId: s.facultyId || null,
      roomId: s.roomId || null,
      isBatchSplit: !!s.isBatchSplit,
      batches: s.isBatchSplit
        ? (s.batches || []).map((b: any) => ({
            batchNumber: b.batchNumber,
            batchLabel: b.batchLabel,
            roomId: b.roomId || null,
            facultyIds: (b.faculty || []).map((f: any) => f.facultyId),
          }))
        : undefined,
    };
  }

  const handleSaveSlotModal = (updated: any) => {
    if (!activeVersion) return;
    const existingSlots: any[] = activeVersion.slots || [];
    const filtered = existingSlots.filter(
      (s) => !(s.dayOfWeek === updated.dayOfWeek && s.startPeriod === updated.startPeriod)
    );
    const nextSlots = updated._delete ? filtered.map(toSlotPayload) : [...filtered.map(toSlotPayload), updated];
    saveSlotsMut.mutate({
      slots: nextSlots,
      changeSummary: updated._delete
        ? `Cleared ${DAYS[updated.dayOfWeek - 1]?.label} Period ${updated.startPeriod}`
        : `Updated ${DAYS[updated.dayOfWeek - 1]?.label} Period ${updated.startPeriod}`,
    });
    setEditingSlot(null);
  };

  if (masterLoading) {
    return <div className="p-8 text-center text-muted-foreground">Loading Timetable Studio...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Calendar className="h-6 w-6 text-primary" />
            Timetable Studio
          </h1>
          <p className="text-sm text-muted-foreground">
            BMSIT&amp;M CSE Department · Live conflict detection &amp; official PDF export
          </p>
        </div>

        <div className="flex flex-wrap gap-1 bg-muted p-1 rounded-lg">
          {[
            { id: 'grid', label: 'Section Grid', icon: Calendar },
            { id: 'faculty', label: 'Faculty View', icon: Users },
            { id: 'rooms', label: 'Room Occupancy', icon: Building2 },
            ...(canEdit ? [{ id: 'master', label: 'Master Data', icon: Settings }] : []),
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
                activeTab === tab.id ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── TAB 1: SECTION TIMETABLE GRID ─────────────────────────────────────── */}
      {activeTab === 'grid' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedSectionId}
                onChange={(e) => setSelectedSectionId(e.target.value)}
                className="rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium"
                aria-label="Select section"
              >
                {master?.sections?.map((sec: any) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.branch} {sec.semester}th '{sec.division}' {sec.subDivision || ''} ({sec.classRoom})
                  </option>
                ))}
              </select>

              {activeVersion && (
                <span
                  className={cn(
                    'px-2.5 py-0.5 rounded-full text-xs font-semibold',
                    activeVersion.status === 'PUBLISHED'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  )}
                >
                  v{activeVersion.versionNumber} · {activeVersion.status}
                </span>
              )}

              {activeVersion && (
                <span className="text-xs text-muted-foreground">
                  w.e.f. {new Date(activeVersion.effectiveDate).toLocaleDateString('en-IN')} · Class Teacher:{' '}
                  <strong>{selectedSection?.classTeacher}</strong>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeVersion && (
                <>
                  <button
                    onClick={() => setShowChangeLog(!showChangeLog)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-muted"
                  >
                    <History className="h-3.5 w-3.5" /> History
                  </button>
                  <a
                    href={`/api/timetable/version/${activeVersion.id}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-muted"
                  >
                    <Download className="h-3.5 w-3.5" /> Export PDF
                  </a>
                </>
              )}

              {canEdit && (
                <>
                  {(!activeVersion || activeVersion.status === 'PUBLISHED') && (
                    <button
                      onClick={() => createDraftMut.mutate(activeVersion?.id)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-secondary text-secondary-foreground text-xs font-medium hover:bg-secondary/80"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> New Draft
                    </button>
                  )}
                  {!activeVersion && (
                    <button
                      onClick={() => {
                        const sec5B = master?.sections?.find((s: any) => s.id === 'sec-cse-5b-1');
                        if (sec5B) {
                          api.get(`/timetable/section/sec-cse-5b-1`).then((res) => {
                            const vId = res.data.activeVersion?.id;
                            if (vId) createDraftMut.mutate(vId);
                          });
                        }
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-muted"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy from 5th B
                    </button>
                  )}
                  {activeVersion?.status === 'DRAFT' && (
                    <button
                      onClick={() => publishMut.mutate()}
                      disabled={conflicts.some((c) => c.severity === 'ERROR') || publishMut.isPending}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" /> Publish
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Conflict Banner (Committee / Admin only) */}
          {canEdit && conflicts.length > 0 && (
            <div className="bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-red-700 dark:text-red-300 font-semibold text-sm">
                <AlertTriangle className="h-4 w-4" />
                {conflicts.length} Timetable Conflict{conflicts.length > 1 ? 's' : ''} Detected (Publishing Blocked)
              </div>
              <ul className="list-disc list-inside text-xs text-red-600 dark:text-red-400 space-y-0.5">
                {conflicts.map((c, idx) => (
                  <li key={idx}>{c.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Change Log Panel */}
          {showChangeLog && activeVersion && (
            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
              <h3 className="text-sm font-semibold">Version Change Log</h3>
              <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                {activeVersion.changeLogs?.map((log: any) => (
                  <div key={log.id} className="flex justify-between text-muted-foreground border-b border-border/50 pb-1">
                    <span>
                      <strong className="text-foreground">{log.changedBy?.name}:</strong> {log.changeSummary}
                    </span>
                    <span>{new Date(log.createdAt).toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grid + Palette */}
          <DndContext onDragEnd={handleDragEnd}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {canEdit && activeVersion?.status === 'DRAFT' && (
                <div className="lg:col-span-2 bg-card border border-border rounded-xl p-3 space-y-2 h-fit">
                  <div className="text-xs font-semibold text-foreground">Subject Palette</div>
                  <p className="text-[11px] text-muted-foreground">Drag onto grid or click any cell to edit.</p>
                  <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {master?.subjects?.map((subj: any) => (
                      <DraggableSubject key={subj.id} subject={subj} />
                    ))}
                  </div>
                </div>
              )}

              <div className={cn(canEdit && activeVersion?.status === 'DRAFT' ? 'lg:col-span-10' : 'lg:col-span-12')}>
                <div className="bg-card border border-border rounded-xl overflow-x-auto shadow-sm">
                  {sectionLoading ? (
                    <div className="p-12 text-center text-muted-foreground">Loading timetable...</div>
                  ) : !activeVersion ? (
                    <div className="p-12 text-center space-y-3">
                      <p className="text-muted-foreground">No timetable created yet for this section.</p>
                      {canEdit && (
                        <button
                          onClick={() => createDraftMut.mutate(undefined)}
                          className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium"
                        >
                          Create Initial Draft
                        </button>
                      )}
                    </div>
                  ) : (
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-primary/10 text-foreground">
                          <th className="border border-border p-2 font-bold w-24">DAY / TIME</th>
                          {sortedPeriods.map((p: any) => (
                            <th
                              key={p.id}
                              className={cn(
                                'border border-border p-1.5 text-center',
                                p.isBreak && 'bg-muted/70 w-10 text-[10px]'
                              )}
                            >
                              {p.isBreak ? (
                                <div>
                                  <div>{p.startTime}</div>
                                  <div>{p.endTime}</div>
                                </div>
                              ) : (
                                <div>
                                  <div className="font-bold">{p.label}</div>
                                  <div className="text-[10px] font-normal text-muted-foreground">
                                    {p.startTime}-{p.endTime}
                                  </div>
                                </div>
                              )}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {DAYS.map((day) => {
                          const daySlots = (activeVersion.slots || []).filter((s: any) => s.dayOfWeek === day.id);
                          let skip = 0;
                          return (
                            <tr key={day.id}>
                              <td className="border border-border p-2 font-bold text-center bg-muted/30">
                                {day.label}
                              </td>
                              {sortedPeriods.map((col: any) => {
                                if (col.isBreak) {
                                  return (
                                    <td
                                      key={col.id}
                                      className="border border-border bg-muted/40 text-center text-[9px] text-muted-foreground font-semibold"
                                    >
                                      {day.id === 3 ? (col.breakLabel === 'Short Break' ? 'BREAK' : 'LUNCH') : ''}
                                    </td>
                                  );
                                }
                                if (skip > 0) {
                                  skip--;
                                  return null;
                                }
                                const slot = daySlots.find((s: any) => s.startPeriod === col.periodNumber);
                                const span = slot ? Math.max(1, slot.periodSpan) : 1;
                                if (span > 1) skip = span - 1;
                                const isEditable = canEdit && activeVersion.status === 'DRAFT';

                                return (
                                  <DroppableCell
                                    key={col.id}
                                    id={`cell-${day.id}-${col.periodNumber}`}
                                    colSpan={span > 1 ? span : undefined}
                                    hasConflict={canEdit && slot ? conflictSlotIds.has(slot.id) : false}
                                    canEdit={isEditable}
                                    onClick={() => {
                                      if (!isEditable) return;
                                      setEditingSlot(
                                        slot
                                          ? toSlotPayload(slot)
                                          : {
                                              dayOfWeek: day.id,
                                              startPeriod: col.periodNumber,
                                              periodSpan: 1,
                                              subjectId: '',
                                              activityName: '',
                                              facultyId: '',
                                              roomId: '',
                                              isBatchSplit: false,
                                              batches: [],
                                            }
                                      );
                                    }}
                                  >
                                    {slot ? (
                                      <div className="space-y-0.5">
                                        <div className="font-bold text-primary">
                                          {slot.subject?.shortName || slot.activityName}
                                        </div>
                                        {slot.isBatchSplit ? (
                                          <div className="text-[10px] text-muted-foreground space-y-0.5">
                                            {slot.batches?.map((b: any) => (
                                              <div key={b.id}>
                                                <span className="font-medium">{b.batchLabel}:</span>{' '}
                                                {b.faculty?.map((f: any) => f.faculty?.name).join(', ')}
                                              </div>
                                            ))}
                                          </div>
                                        ) : (
                                          <>
                                            {slot.faculty && (
                                              <div className="text-[10px] text-muted-foreground truncate">
                                                {slot.faculty.name}
                                              </div>
                                            )}
                                            {slot.room && (
                                              <div className="text-[9px] text-muted-foreground/80">
                                                {slot.room.roomNumber}
                                              </div>
                                            )}
                                          </>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-muted-foreground/30 text-[10px]">—</span>
                                    )}
                                  </DroppableCell>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          </DndContext>

          {/* Subject-Code-Faculty Legend Table */}
          {activeVersion && activeVersion.slots?.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-4 overflow-x-auto">
              <h3 className="text-sm font-semibold mb-3">Subject &amp; Faculty Allocation</h3>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-muted/50 text-left">
                    <th className="border border-border p-2">Subject</th>
                    <th className="border border-border p-2">Code</th>
                    <th className="border border-border p-2">Faculty</th>
                    <th className="border border-border p-2">Faculty for Practical</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from(
                    new Map(
                      activeVersion.slots
                        .filter((s: any) => s.subject)
                        .map((s: any) => [s.subject.code, s])
                    ).values()
                  ).map((s: any) => {
                    const batchInfo = activeVersion.slots.find(
                      (x: any) => x.subjectId === s.subjectId && x.isBatchSplit
                    );
                    return (
                      <tr key={s.subject.code}>
                        <td className="border border-border p-2 font-medium">
                          {s.subject.name} ({s.subject.shortName})
                        </td>
                        <td className="border border-border p-2">{s.subject.code}</td>
                        <td className="border border-border p-2">{s.faculty?.name || '-'}</td>
                        <td className="border border-border p-2">
                          {batchInfo?.batches?.map((b: any) => (
                            <div key={b.id}>
                              <strong>{b.batchLabel}:</strong>{' '}
                              {b.faculty?.map((f: any) => f.faculty?.name).join(', ')} ({b.room?.roomNumber})
                            </div>
                          )) || '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: FACULTY DERIVED VIEW ───────────────────────────────────────── */}
      {activeTab === 'faculty' && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium">Select Faculty:</label>
            <select
              value={effectiveFacultyId}
              onChange={(e) => setSelectedFacultyId(e.target.value)}
              className="rounded-md border border-input bg-background px-3 py-1.5 text-sm"
            >
              {master?.faculty?.map((f: any) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.designation})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {DAYS.map((day) => {
              const items = (facultySchedule?.slots || []).filter((s: any) => s.dayOfWeek === day.id);
              return (
                <div key={day.id} className="border border-border rounded-lg p-3 space-y-2">
                  <div className="font-semibold text-xs text-primary">{day.label}</div>
                  {items.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No scheduled classes</p>
                  ) : (
                    items.map((item: any) => (
                      <div key={item.id} className="bg-muted/40 rounded-md p-2 text-xs">
                        <div className="font-semibold">
                          P{item.startPeriod}
                          {item.periodSpan > 1 ? `-P${item.startPeriod + item.periodSpan - 1}` : ''}:{' '}
                          {item.subject?.shortName || item.activityName}
                        </div>
                        <div className="text-muted-foreground">
                          {item.sectionLabel} {item.batchLabel ? `(${item.batchLabel})` : ''} · Room {item.roomNumber}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── TAB 3: ROOM OCCUPANCY VIEW ────────────────────────────────────────── */}
      {activeTab === 'rooms' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roomOccupancy?.rooms?.map((r: any) => {
            const slots = roomOccupancy.occupancy[r.id] || [];
            return (
              <div key={r.id} className="bg-card border border-border rounded-xl p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <h3 className="font-semibold text-sm">{r.roomNumber} — {r.name}</h3>
                  <span className="text-xs bg-muted px-2 py-0.5 rounded">{r.type} · Cap {r.capacity}</span>
                </div>
                {slots.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Currently unallocated in published timetables</p>
                ) : (
                  <div className="space-y-1 max-h-48 overflow-y-auto text-xs">
                    {slots.map((s: any, idx: number) => (
                      <div key={idx} className="flex justify-between border-b border-border/40 py-1">
                        <span>
                          <strong>{DAYS[s.dayOfWeek - 1]?.label.slice(0, 3)} P{s.startPeriod}</strong>
                          {s.periodSpan > 1 ? `-P${s.startPeriod + s.periodSpan - 1}` : ''} · {s.subjectShortName}
                        </span>
                        <span className="text-muted-foreground">{s.sectionLabel}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── TAB 4: MASTER DATA CRUD ───────────────────────────────────────────── */}
      {activeTab === 'master' && canEdit && (
        <MasterDataPanel master={master} onUpdated={() => queryClient.invalidateQueries({ queryKey: ['timetable-master'] })} />
      )}

      {/* ── CELL EDITOR MODAL ─────────────────────────────────────────────────── */}
      {editingSlot && (
        <SlotEditModal
          slot={editingSlot}
          master={master}
          onClose={() => setEditingSlot(null)}
          onSave={handleSaveSlotModal}
        />
      )}
    </div>
  );
}

function SlotEditModal({ slot, master, onClose, onSave }: { slot: any; master: any; onClose: () => void; onSave: (s: any) => void }) {
  const [form, setForm] = useState({
    ...slot,
    subjectId: slot.subjectId || '',
    activityName: slot.activityName || '',
    facultyId: slot.facultyId || '',
    roomId: slot.roomId || '',
    batches: slot.batches?.length
      ? slot.batches
      : [
          { batchNumber: 1, batchLabel: 'Batch 1', roomId: '', facultyIds: [] },
          { batchNumber: 2, batchLabel: 'Batch 2', roomId: '', facultyIds: [] },
        ],
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h3 className="font-bold text-base">
            Edit Slot — {DAYS[form.dayOfWeek - 1]?.label}, Period {form.startPeriod}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground text-sm">✕</button>
        </div>

        <div className="space-y-3 text-sm">
          <div>
            <label className="text-xs font-medium">Subject</label>
            <select
              value={form.subjectId}
              onChange={(e) => setForm({ ...form, subjectId: e.target.value, activityName: '' })}
              className="w-full rounded-md border border-input bg-background px-3 py-1.5 mt-1"
            >
              <option value="">-- Non-teaching Activity --</option>
              {master?.subjects?.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.shortName} ({s.code}) — {s.name}
                </option>
              ))}
            </select>
          </div>

          {!form.subjectId && (
            <div>
              <label className="text-xs font-medium">Activity Name (e.g. PROCTORING, IIC Activities)</label>
              <input
                type="text"
                value={form.activityName}
                onChange={(e) => setForm({ ...form, activityName: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 mt-1"
                placeholder="PROCTORING"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium">Period Span</label>
              <select
                value={form.periodSpan}
                onChange={(e) => setForm({ ...form, periodSpan: Number(e.target.value) })}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 mt-1"
              >
                <option value={1}>1 Period</option>
                <option value={2}>2 Periods (Lab / Activity)</option>
                <option value={3}>3 Periods</option>
              </select>
            </div>
            <div className="flex items-end pb-1.5">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isBatchSplit}
                  onChange={(e) => setForm({ ...form, isBatchSplit: e.target.checked })}
                />
                Batch-split Lab (Batch 1 / 2)
              </label>
            </div>
          </div>

          {!form.isBatchSplit ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium">Faculty</label>
                <select
                  value={form.facultyId}
                  onChange={(e) => setForm({ ...form, facultyId: e.target.value })}
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 mt-1"
                >
                  <option value="">-- Unassigned --</option>
                  {master?.faculty?.map((f: any) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium">Room</label>
                <select
                  value={form.roomId}
                  onChange={(e) => setForm({ ...form, roomId: e.target.value })}
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 mt-1"
                >
                  <option value="">-- Unassigned --</option>
                  {master?.rooms?.map((r: any) => (
                    <option key={r.id} value={r.id}>{r.roomNumber}</option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-3 border-t border-border pt-3">
              {form.batches.map((b: any, idx: number) => (
                <div key={b.batchNumber} className="bg-muted/40 rounded-lg p-3 space-y-2">
                  <div className="font-semibold text-xs">{b.batchLabel}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={b.roomId || ''}
                      onChange={(e) => {
                        const next = [...form.batches];
                        next[idx] = { ...b, roomId: e.target.value };
                        setForm({ ...form, batches: next });
                      }}
                      className="rounded-md border border-input bg-background px-2 py-1 text-xs"
                    >
                      <option value="">-- Lab Room --</option>
                      {master?.rooms?.map((r: any) => (
                        <option key={r.id} value={r.id}>{r.roomNumber}</option>
                      ))}
                    </select>
                    <select
                      value={b.facultyIds?.[0] || ''}
                      onChange={(e) => {
                        const next = [...form.batches];
                        next[idx] = { ...b, facultyIds: e.target.value ? [e.target.value] : [] };
                        setForm({ ...form, batches: next });
                      }}
                      className="rounded-md border border-input bg-background px-2 py-1 text-xs"
                    >
                      <option value="">-- Lead Faculty --</option>
                      {master?.faculty?.map((f: any) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-between pt-2">
          <button
            type="button"
            onClick={() => onSave({ ...form, _delete: true })}
            className="flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear Cell
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-md border border-border text-xs">
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                onSave({
                  dayOfWeek: form.dayOfWeek,
                  startPeriod: form.startPeriod,
                  periodSpan: form.periodSpan,
                  subjectId: form.subjectId || null,
                  activityName: form.subjectId ? null : form.activityName || null,
                  facultyId: form.isBatchSplit ? null : form.facultyId || null,
                  roomId: form.isBatchSplit ? null : form.roomId || null,
                  isBatchSplit: form.isBatchSplit,
                  batches: form.isBatchSplit ? form.batches : undefined,
                })
              }
              className="flex items-center gap-1 px-4 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium"
            >
              <Save className="h-3.5 w-3.5" /> Save Slot
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MasterDataPanel({ master, onUpdated }: { master: any; onUpdated: () => void }) {
  const [subForm, setSubForm] = useState({ code: '', name: '', shortName: '', type: 'THEORY' });
  const [roomForm, setRoomForm] = useState({ roomNumber: '', name: '', type: 'CLASSROOM', capacity: 70 });
  const [facForm, setFacForm] = useState({ name: '', designation: 'Assistant Professor', email: '' });

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/timetable/subjects', subForm);
    setSubForm({ code: '', name: '', shortName: '', type: 'THEORY' });
    onUpdated();
    toast({ title: 'Subject added' });
  };

  const addRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/timetable/rooms', roomForm);
    setRoomForm({ roomNumber: '', name: '', type: 'CLASSROOM', capacity: 70 });
    onUpdated();
    toast({ title: 'Room added' });
  };

  const addFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/timetable/faculty', { ...facForm, email: facForm.email || null });
    setFacForm({ name: '', designation: 'Assistant Professor', email: '' });
    onUpdated();
    toast({ title: 'Faculty added' });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <form onSubmit={addSubject} className="bg-card border border-border rounded-xl p-4 space-y-3">
        <h3 className="font-semibold text-sm flex items-center gap-1.5">
          <Plus className="h-4 w-4 text-primary" /> Add Subject ({master?.subjects?.length})
        </h3>
        <input required placeholder="Code (e.g. BCS508)" value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs" />
        <input required placeholder="Full Name" value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs" />
        <input required placeholder="Short Name (e.g. AI)" value={subForm.shortName} onChange={(e) => setSubForm({ ...subForm, shortName: e.target.value })} className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs" />
        <select value={subForm.type} onChange={(e) => setSubForm({ ...subForm, type: e.target.value })} className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs">
          <option value="THEORY">THEORY</option>
          <option value="LAB">LAB</option>
          <option value="PROJECT">PROJECT</option>
          <option value="ACTIVITY">ACTIVITY</option>
        </select>
        <button className="w-full py-1.5 rounded bg-primary text-primary-foreground text-xs font-medium">Add Subject</button>
      </form>

      <form onSubmit={addFaculty} className="bg-card border border-border rounded-xl p-4 space-y-3">
        <h3 className="font-semibold text-sm flex items-center gap-1.5">
          <Plus className="h-4 w-4 text-primary" /> Add Faculty ({master?.faculty?.length})
        </h3>
        <input required placeholder="Name (e.g. Dr. Ramesh K)" value={facForm.name} onChange={(e) => setFacForm({ ...facForm, name: e.target.value })} className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs" />
        <input required placeholder="Designation" value={facForm.designation} onChange={(e) => setFacForm({ ...facForm, designation: e.target.value })} className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs" />
        <input type="email" placeholder="Email (optional)" value={facForm.email} onChange={(e) => setFacForm({ ...facForm, email: e.target.value })} className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs" />
        <button className="w-full py-1.5 rounded bg-primary text-primary-foreground text-xs font-medium">Add Faculty</button>
      </form>

      <form onSubmit={addRoom} className="bg-card border border-border rounded-xl p-4 space-y-3">
        <h3 className="font-semibold text-sm flex items-center gap-1.5">
          <Plus className="h-4 w-4 text-primary" /> Add Room ({master?.rooms?.length})
        </h3>
        <input required placeholder="Room Number (e.g. CR-306)" value={roomForm.roomNumber} onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })} className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs" />
        <input required placeholder="Room Name" value={roomForm.name} onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })} className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs" />
        <select value={roomForm.type} onChange={(e) => setRoomForm({ ...roomForm, type: e.target.value })} className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs">
          <option value="CLASSROOM">CLASSROOM</option>
          <option value="LAB">LAB</option>
          <option value="AUDITORIUM">AUDITORIUM</option>
        </select>
        <button className="w-full py-1.5 rounded bg-primary text-primary-foreground text-xs font-medium">Add Room</button>
      </form>
    </div>
  );
}
