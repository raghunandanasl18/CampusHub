import { describe, it, expect } from 'vitest';
import { detectConflicts, SlotInput } from './conflictEngine.js';

const baseSlot = (overrides: Partial<SlotInput>): SlotInput => ({
  id: 'slot-1',
  sectionId: 'sec-5b',
  sectionLabel: "5th 'B' Division-1",
  dayOfWeek: 1,
  startPeriod: 1,
  periodSpan: 1,
  subjectId: 'sub-se',
  subjectShortName: 'SE',
  facultyId: 'fac-anusha',
  facultyName: 'Mrs. Anusha K L',
  roomId: 'room-203',
  roomNumber: 'Lab-CR-203',
  isBatchSplit: false,
  ...overrides,
});

describe('Timetable Conflict Detection Engine', () => {
  it('returns no conflicts when slots do not overlap', () => {
    const slots: SlotInput[] = [
      baseSlot({ id: 's1', dayOfWeek: 1, startPeriod: 1 }),
      baseSlot({ id: 's2', dayOfWeek: 1, startPeriod: 2, facultyId: 'fac-ashwini', facultyName: 'Dr. Ashwini N' }),
    ];
    expect(detectConflicts(slots)).toEqual([]);
  });

  it('detects faculty double-booking across different sections', () => {
    const slots: SlotInput[] = [
      baseSlot({ id: 's1', sectionId: 'sec-5b', sectionLabel: "5th 'B' Div-1", dayOfWeek: 1, startPeriod: 1 }),
      baseSlot({
        id: 's2',
        sectionId: 'sec-5a',
        sectionLabel: "5th 'A' Div-1",
        dayOfWeek: 1,
        startPeriod: 1,
        roomId: 'room-201',
        roomNumber: 'CR-201',
      }),
    ];
    const conflicts = detectConflicts(slots, [], 'sec-5b');
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].type).toBe('FACULTY_DOUBLE_BOOKED');
    expect(conflicts[0].clashingSectionLabel).toBe("5th 'A' Div-1");
  });

  it('detects room double-booking across sections with multi-period span overlap', () => {
    const slots: SlotInput[] = [
      baseSlot({
        id: 's1',
        sectionId: 'sec-5b',
        sectionLabel: "5th 'B' Div-1",
        dayOfWeek: 3,
        startPeriod: 3,
        periodSpan: 2, // Periods 3 & 4
        facultyId: 'fac-1',
        facultyName: 'Faculty 1',
        roomId: 'room-lab1',
        roomNumber: 'Lab-1',
      }),
      baseSlot({
        id: 's2',
        sectionId: 'sec-5c',
        sectionLabel: "5th 'C' Div-1",
        dayOfWeek: 3,
        startPeriod: 4, // Overlaps with period 4
        periodSpan: 1,
        facultyId: 'fac-2',
        facultyName: 'Faculty 2',
        roomId: 'room-lab1',
        roomNumber: 'Lab-1',
      }),
    ];
    const conflicts = detectConflicts(slots, [], 'sec-5b');
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].type).toBe('ROOM_DOUBLE_BOOKED');
    expect(conflicts[0].periods).toEqual([4]);
  });

  it('detects batch-split lab faculty & internal room clashes', () => {
    const slots: SlotInput[] = [
      baseSlot({
        id: 's-lab',
        sectionId: 'sec-5b',
        sectionLabel: "5th 'B' Div-1",
        dayOfWeek: 2,
        startPeriod: 5,
        periodSpan: 2,
        isBatchSplit: true,
        facultyId: null,
        roomId: null,
        batches: [
          {
            batchNumber: 1,
            batchLabel: 'Batch 1',
            roomId: 'room-lab2',
            roomNumber: 'Lab-2',
            faculty: [{ facultyId: 'fac-bharathi', facultyName: 'Dr. Bharathi R' }],
          },
          {
            batchNumber: 2,
            batchLabel: 'Batch 2',
            roomId: 'room-lab2', // Same room as Batch 1!
            roomNumber: 'Lab-2',
            faculty: [{ facultyId: 'fac-dhana', facultyName: 'Dr. Dhanalakshmi B K' }],
          },
        ],
      }),
    ];
    const conflicts = detectConflicts(slots);
    expect(conflicts.some((c) => c.type === 'ROOM_DOUBLE_BOOKED')).toBe(true);
  });

  it('detects faculty weekly overload', () => {
    const slots: SlotInput[] = [];
    for (let d = 1; d <= 5; d++) {
      slots.push(
        baseSlot({
          id: `s-${d}`,
          dayOfWeek: d,
          startPeriod: 1,
          periodSpan: 4, // 5 * 4 = 20 periods > 18
        })
      );
    }
    const conflicts = detectConflicts(slots, [
      { facultyId: 'fac-anusha', facultyName: 'Mrs. Anusha K L', maxWeeklyLoad: 18 },
    ]);
    expect(conflicts.some((c) => c.type === 'FACULTY_OVERLOAD' && c.severity === 'WARNING')).toBe(true);
  });

  it('detects section internal period overlap', () => {
    const slots: SlotInput[] = [
      baseSlot({ id: 's1', dayOfWeek: 1, startPeriod: 1, periodSpan: 2 }),
      baseSlot({
        id: 's2',
        dayOfWeek: 1,
        startPeriod: 2,
        facultyId: 'fac-other',
        facultyName: 'Other',
        roomId: 'room-other',
        roomNumber: 'CR-201',
      }),
    ];
    const conflicts = detectConflicts(slots);
    expect(conflicts.some((c) => c.type === 'SECTION_OVERLAP')).toBe(true);
  });
});
