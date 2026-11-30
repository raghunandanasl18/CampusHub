export interface SlotInput {
  id: string;
  sectionId: string;
  sectionLabel: string; // e.g., "5th 'B' Division-1"
  dayOfWeek: number; // 1=Mon .. 6=Sat
  startPeriod: number; // 1..7
  periodSpan: number; // 1..3
  subjectId?: string | null;
  subjectShortName?: string | null;
  activityName?: string | null;
  facultyId?: string | null;
  facultyName?: string | null;
  roomId?: string | null;
  roomNumber?: string | null;
  isBatchSplit: boolean;
  batches?: {
    batchNumber: number;
    batchLabel: string;
    roomId?: string | null;
    roomNumber?: string | null;
    faculty: { facultyId: string; facultyName: string }[];
  }[];
}

export interface FacultyLoadLimit {
  facultyId: string;
  facultyName: string;
  maxWeeklyLoad: number;
}

export type ConflictType =
  | 'FACULTY_DOUBLE_BOOKED'
  | 'ROOM_DOUBLE_BOOKED'
  | 'FACULTY_OVERLOAD'
  | 'SECTION_OVERLAP';

export interface TimetableConflict {
  type: ConflictType;
  severity: 'ERROR' | 'WARNING';
  message: string;
  dayOfWeek?: number;
  periods?: number[];
  sectionId: string;
  clashingSectionId?: string;
  clashingSectionLabel?: string;
  slotIds: string[];
  facultyId?: string;
  roomId?: string;
}

const DAY_NAMES = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function expandPeriods(startPeriod: number, periodSpan: number): number[] {
  const periods: number[] = [];
  for (let i = 0; i < periodSpan; i++) {
    periods.push(startPeriod + i);
  }
  return periods;
}

function getSlotFaculty(slot: SlotInput): { facultyId: string; facultyName: string }[] {
  if (!slot.isBatchSplit) {
    if (slot.facultyId && slot.facultyName) {
      return [{ facultyId: slot.facultyId, facultyName: slot.facultyName }];
    }
    return [];
  }
  const list: { facultyId: string; facultyName: string }[] = [];
  for (const b of slot.batches || []) {
    for (const f of b.faculty) {
      list.push(f);
    }
  }
  return list;
}

function getSlotRooms(slot: SlotInput): { roomId: string; roomNumber: string; batchLabel?: string }[] {
  if (!slot.isBatchSplit) {
    if (slot.roomId && slot.roomNumber) {
      return [{ roomId: slot.roomId, roomNumber: slot.roomNumber }];
    }
    return [];
  }
  const rooms: { roomId: string; roomNumber: string; batchLabel?: string }[] = [];
  for (const b of slot.batches || []) {
    if (b.roomId && b.roomNumber) {
      rooms.push({ roomId: b.roomId, roomNumber: b.roomNumber, batchLabel: b.batchLabel });
    }
  }
  return rooms;
}

/**
 * Pure conflict detection across all sections' active slots.
 * Checks:
 * 1. Section internal period overlap
 * 2. Faculty double-booking across sections
 * 3. Room double-booking across sections or within batch-split labs
 * 4. Faculty weekly period overload
 */
export function detectConflicts(
  allSlots: SlotInput[],
  facultyLimits: FacultyLoadLimit[] = [],
  targetSectionId?: string
): TimetableConflict[] {
  const conflicts: TimetableConflict[] = [];
  const limitMap = new Map(facultyLimits.map((f) => [f.facultyId, f]));

  // Track occupancy per (day, period)
  const sectionCellMap = new Map<string, SlotInput[]>();
  const facultyCellMap = new Map<string, { slot: SlotInput; facultyName: string }[]>();
  const roomCellMap = new Map<string, { slot: SlotInput; roomNumber: string; batchLabel?: string }[]>();
  const facultyWeeklyHours = new Map<string, { count: number; name: string; sectionIds: Set<string>; slotIds: string[] }>();

  for (const slot of allSlots) {
    const periods = expandPeriods(slot.startPeriod, slot.periodSpan);

    // Check internal batch room clash within the same slot
    if (slot.isBatchSplit && slot.batches && slot.batches.length > 1) {
      const seenBatchRooms = new Map<string, string>();
      for (const b of slot.batches) {
        if (b.roomId && b.roomNumber) {
          if (seenBatchRooms.has(b.roomId)) {
            if (!targetSectionId || slot.sectionId === targetSectionId) {
              conflicts.push({
                type: 'ROOM_DOUBLE_BOOKED',
                severity: 'ERROR',
                message: `${DAY_NAMES[slot.dayOfWeek]} P${periods.join('-')}: Room ${b.roomNumber} assigned to both ${seenBatchRooms.get(b.roomId)} and ${b.batchLabel}`,
                dayOfWeek: slot.dayOfWeek,
                periods,
                sectionId: slot.sectionId,
                clashingSectionId: slot.sectionId,
                clashingSectionLabel: slot.sectionLabel,
                slotIds: [slot.id],
                roomId: b.roomId,
              });
            }
          } else {
            seenBatchRooms.set(b.roomId, b.batchLabel);
          }
        }
      }
    }

    const faculties = getSlotFaculty(slot);
    const rooms = getSlotRooms(slot);

    for (const f of faculties) {
      const prev = facultyWeeklyHours.get(f.facultyId) || {
        count: 0,
        name: f.facultyName,
        sectionIds: new Set<string>(),
        slotIds: [],
      };
      prev.count += slot.periodSpan;
      prev.sectionIds.add(slot.sectionId);
      prev.slotIds.push(slot.id);
      facultyWeeklyHours.set(f.facultyId, prev);
    }

    for (const p of periods) {
      const secKey = `${slot.sectionId}:${slot.dayOfWeek}:${p}`;
      const secList = sectionCellMap.get(secKey) || [];
      secList.push(slot);
      sectionCellMap.set(secKey, secList);

      for (const f of faculties) {
        const fKey = `${f.facultyId}:${slot.dayOfWeek}:${p}`;
        const fList = facultyCellMap.get(fKey) || [];
        fList.push({ slot, facultyName: f.facultyName });
        facultyCellMap.set(fKey, fList);
      }

      for (const r of rooms) {
        const rKey = `${r.roomId}:${slot.dayOfWeek}:${p}`;
        const rList = roomCellMap.get(rKey) || [];
        rList.push({ slot, roomNumber: r.roomNumber, batchLabel: r.batchLabel });
        roomCellMap.set(rKey, rList);
      }
    }
  }

  // 1. Section overlap
  const seenSectionPairs = new Set<string>();
  for (const [key, list] of sectionCellMap.entries()) {
    if (list.length > 1) {
      const [sectionId, dayStr, periodStr] = key.split(':');
      if (targetSectionId && sectionId !== targetSectionId) continue;
      const pairKey = list.map((s) => s.id).sort().join('|') + `:${dayStr}`;
      if (seenSectionPairs.has(pairKey)) continue;
      seenSectionPairs.add(pairKey);

      conflicts.push({
        type: 'SECTION_OVERLAP',
        severity: 'ERROR',
        message: `${DAY_NAMES[Number(dayStr)]} Period ${periodStr}: Multiple classes scheduled in ${list[0].sectionLabel}`,
        dayOfWeek: Number(dayStr),
        periods: [Number(periodStr)],
        sectionId,
        clashingSectionId: sectionId,
        clashingSectionLabel: list[0].sectionLabel,
        slotIds: list.map((s) => s.id),
      });
    }
  }

  // 2. Faculty double-booking across sections
  const seenFacultyPairs = new Set<string>();
  for (const [key, list] of facultyCellMap.entries()) {
    if (list.length > 1) {
      const [facultyId, dayStr, periodStr] = key.split(':');
      // Only conflict if across different slots (or different sections)
      const uniqueSlotIds = Array.from(new Set(list.map((i) => i.slot.id)));
      if (uniqueSlotIds.length <= 1) continue;

      if (targetSectionId && !list.some((i) => i.slot.sectionId === targetSectionId)) continue;

      const pairKey = `${facultyId}:${uniqueSlotIds.sort().join('|')}:${dayStr}:${periodStr}`;
      if (seenFacultyPairs.has(pairKey)) continue;
      seenFacultyPairs.add(pairKey);

      const primary = targetSectionId
        ? list.find((i) => i.slot.sectionId === targetSectionId) || list[0]
        : list[0];
      const clashing = list.find((i) => i.slot.id !== primary.slot.id) || list[1];

      conflicts.push({
        type: 'FACULTY_DOUBLE_BOOKED',
        severity: 'ERROR',
        message: `${DAY_NAMES[Number(dayStr)]} Period ${periodStr}: ${primary.facultyName} is double-booked with ${clashing.slot.sectionLabel}`,
        dayOfWeek: Number(dayStr),
        periods: [Number(periodStr)],
        sectionId: primary.slot.sectionId,
        clashingSectionId: clashing.slot.sectionId,
        clashingSectionLabel: clashing.slot.sectionLabel,
        slotIds: uniqueSlotIds,
        facultyId,
      });
    }
  }

  // 3. Room double-booking across sections
  const seenRoomPairs = new Set<string>();
  for (const [key, list] of roomCellMap.entries()) {
    if (list.length > 1) {
      const [roomId, dayStr, periodStr] = key.split(':');
      const uniqueSlotIds = Array.from(new Set(list.map((i) => i.slot.id)));
      if (uniqueSlotIds.length <= 1) continue;

      if (targetSectionId && !list.some((i) => i.slot.sectionId === targetSectionId)) continue;

      const pairKey = `${roomId}:${uniqueSlotIds.sort().join('|')}:${dayStr}:${periodStr}`;
      if (seenRoomPairs.has(pairKey)) continue;
      seenRoomPairs.add(pairKey);

      const primary = targetSectionId
        ? list.find((i) => i.slot.sectionId === targetSectionId) || list[0]
        : list[0];
      const clashing = list.find((i) => i.slot.id !== primary.slot.id) || list[1];

      conflicts.push({
        type: 'ROOM_DOUBLE_BOOKED',
        severity: 'ERROR',
        message: `${DAY_NAMES[Number(dayStr)]} Period ${periodStr}: Room ${primary.roomNumber} is double-booked with ${clashing.slot.sectionLabel}`,
        dayOfWeek: Number(dayStr),
        periods: [Number(periodStr)],
        sectionId: primary.slot.sectionId,
        clashingSectionId: clashing.slot.sectionId,
        clashingSectionLabel: clashing.slot.sectionLabel,
        slotIds: uniqueSlotIds,
        roomId,
      });
    }
  }

  // 4. Faculty overload
  for (const [facultyId, info] of facultyWeeklyHours.entries()) {
    const limit = limitMap.get(facultyId)?.maxWeeklyLoad ?? 18;
    if (info.count > limit) {
      if (targetSectionId && !info.sectionIds.has(targetSectionId)) continue;
      conflicts.push({
        type: 'FACULTY_OVERLOAD',
        severity: 'WARNING',
        message: `${info.name} has ${info.count} periods/week (exceeds max ${limit})`,
        sectionId: targetSectionId || Array.from(info.sectionIds)[0],
        slotIds: info.slotIds,
        facultyId,
      });
    }
  }

  return conflicts;
}
