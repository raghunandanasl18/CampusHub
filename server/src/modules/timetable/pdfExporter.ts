import PdfPrinter from 'pdfmake';
import type { TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';

const fonts = {
  Helvetica: {
    normal: 'Helvetica',
    bold: 'Helvetica-Bold',
    italics: 'Helvetica-Oblique',
    bolditalics: 'Helvetica-BoldOblique',
  },
};

export interface PdfTimetableData {
  termName: string;
  semester: number;
  division: string;
  subDivision?: string | null;
  effectiveDate: Date;
  classRoom: string;
  classTeacher: string;
  periods: {
    periodNumber: number;
    label: string;
    startTime: string;
    endTime: string;
    isBreak: boolean;
    breakLabel?: string | null;
    sortOrder: number;
  }[];
  slots: {
    dayOfWeek: number;
    startPeriod: number;
    periodSpan: number;
    activityName?: string | null;
    subject?: { code: string; name: string; shortName: string } | null;
    faculty?: { name: string } | null;
    isBatchSplit: boolean;
    batches: {
      batchLabel: string;
      faculty: { faculty: { name: string } }[];
    }[];
  }[];
}

const DAY_LABELS = ['', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

function formatDate(d: Date): string {
  const dt = new Date(d);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function generateTimetablePdfBuffer(data: PdfTimetableData): Promise<Buffer> {
  const printer = new PdfPrinter(fonts);
  const sortedPeriods = [...data.periods].sort((a, b) => a.sortOrder - b.sortOrder);

  // Header row for grid: Day + 9 columns (I, II, Break, III, IV, Lunch, V, VI, VII)
  const headerRow: TableCell[] = [
    { text: 'DAY / TIME', bold: true, alignment: 'center', fontSize: 8, fillColor: '#eef3f9', margin: [0, 6, 0, 6] },
    ...sortedPeriods.map((p) => ({
      text: p.isBreak ? `${p.startTime}-\n${p.endTime}` : `${p.label}\n${p.startTime}-${p.endTime}`,
      bold: true,
      alignment: 'center' as const,
      fontSize: 7.5,
      fillColor: p.isBreak ? '#f3f4f6' : '#eef3f9',
      margin: [0, 3, 0, 3] as [number, number, number, number],
    })),
  ];

  const gridBody: TableCell[][] = [headerRow];

  for (let day = 1; day <= 6; day++) {
    const row: TableCell[] = [
      { text: DAY_LABELS[day], bold: true, alignment: 'center', fontSize: 8, margin: [0, 6, 0, 6] },
    ];
    const daySlots = data.slots.filter((s) => s.dayOfWeek === day);

    let skipCount = 0;
    for (const col of sortedPeriods) {
      if (col.isBreak) {
        row.push({
          text: day === 1 ? (col.breakLabel === 'Short Break' ? 'B\nR\nE\nA\nK' : 'L\nU\nN\nC\nH') : '',
          alignment: 'center',
          fontSize: 6.5,
          bold: true,
          fillColor: '#f9fafb',
          color: '#6b7280',
        });
        continue;
      }

      if (skipCount > 0) {
        skipCount--;
        row.push({ text: '' }); // placeholder for colSpan
        continue;
      }

      const slot = daySlots.find((s) => s.startPeriod === col.periodNumber);
      if (slot) {
        const label = slot.subject?.shortName || slot.activityName || '—';
        const span = Math.max(1, slot.periodSpan);
        if (span > 1) {
          skipCount = span - 1;
        }
        row.push({
          text: label,
          colSpan: span > 1 ? span : undefined,
          alignment: 'center',
          bold: true,
          fontSize: 8,
          margin: [0, 6, 0, 6],
        });
      } else {
        row.push({ text: '', alignment: 'center', margin: [0, 6, 0, 6] });
      }
    }
    gridBody.push(row);
  }

  // Subject-Code-Faculty-Practical-Faculty table
  const subjectMap = new Map<
    string,
    { name: string; code: string; theoryFaculty: Set<string>; practicalText: string[] }
  >();

  for (const s of data.slots) {
    if (!s.subject) continue;
    const key = s.subject.code;
    if (!subjectMap.has(key)) {
      subjectMap.set(key, {
        name: `${s.subject.name} (${s.subject.shortName})`,
        code: s.subject.code,
        theoryFaculty: new Set(),
        practicalText: [],
      });
    }
    const entry = subjectMap.get(key)!;
    if (s.faculty?.name) {
      entry.theoryFaculty.add(s.faculty.name);
    }
    if (s.isBatchSplit && s.batches.length > 0 && entry.practicalText.length === 0) {
      for (const b of s.batches) {
        const names = b.faculty.map((f) => f.faculty.name).join(', ');
        entry.practicalText.push(`${b.batchLabel}: ${names}`);
      }
    }
  }

  const legendBody: TableCell[][] = [
    [
      { text: 'SUBJECT', bold: true, fontSize: 8, fillColor: '#eef3f9', alignment: 'center' },
      { text: 'CODE', bold: true, fontSize: 8, fillColor: '#eef3f9', alignment: 'center' },
      { text: 'FACULTY', bold: true, fontSize: 8, fillColor: '#eef3f9', alignment: 'center' },
      { text: 'FACULTY FOR PRACTICAL', bold: true, fontSize: 8, fillColor: '#eef3f9', alignment: 'center' },
    ],
  ];

  for (const entry of subjectMap.values()) {
    legendBody.push([
      { text: entry.name, fontSize: 7.5 },
      { text: entry.code, fontSize: 7.5, alignment: 'center' },
      { text: Array.from(entry.theoryFaculty).join(', ') || '-', fontSize: 7.5, alignment: 'center' },
      { text: entry.practicalText.join('\n') || '', fontSize: 7.5 },
    ]);
  }

  const romanSem = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][data.semester] || String(data.semester);

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [24, 20, 24, 20],
    defaultStyle: { font: 'Helvetica' },
    content: [
      { text: 'BMS INSTITUTE OF TECHNOLOGY & MANAGEMENT', alignment: 'center', fontSize: 14, bold: true },
      { text: 'AVALAHALLI, YELAHANKA, BENGALURU-560064', alignment: 'center', fontSize: 9, bold: true, margin: [0, 1, 0, 1] },
      { text: 'DEPARTMENT OF COMPUTER SCIENCE AND ENGINEERING', alignment: 'center', fontSize: 11, bold: true, margin: [0, 0, 0, 6] },
      {
        text: `${romanSem} Semester B.E Timetable for the Academic Year ${data.termName}`,
        alignment: 'center',
        fontSize: 10,
        bold: true,
        margin: [0, 0, 0, 6],
      },
      {
        columns: [
          { text: `Semester/ Section: ${data.semester}th '${data.division}'   ${data.subDivision || ''}`, fontSize: 8.5, bold: true, width: '34%' },
          { text: `w.e.f.: ${formatDate(data.effectiveDate)}`, fontSize: 8.5, bold: true, width: '20%' },
          { text: `Class Room: ${data.classRoom}`, fontSize: 8.5, bold: true, width: '22%' },
          { text: `Class Teacher: ${data.classTeacher}`, fontSize: 8.5, bold: true, alignment: 'right', width: '24%' },
        ],
        margin: [0, 0, 0, 6],
      },
      {
        table: {
          headerRows: 1,
          widths: [70, '*', '*', 34, '*', '*', 34, '*', '*', '*'],
          body: gridBody,
        },
        layout: {
          hLineWidth: () => 0.6,
          vLineWidth: () => 0.6,
          hLineColor: () => '#374151',
          vLineColor: () => '#374151',
        },
        margin: [0, 0, 0, 10],
      },
      {
        table: {
          headerRows: 1,
          widths: ['32%', '14%', '24%', '30%'],
          body: legendBody,
        },
        layout: {
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          hLineColor: () => '#6b7280',
          vLineColor: () => '#6b7280',
        },
        margin: [0, 0, 0, 22],
      },
      {
        columns: [
          { text: 'TIMETABLE OFFICERS', bold: true, fontSize: 8, alignment: 'left' },
          { text: 'CHIEF TIMETABLE OFFICER', bold: true, fontSize: 8, alignment: 'center' },
          { text: 'HEAD(CSE-C1)', bold: true, fontSize: 8, alignment: 'center' },
          { text: 'HOD', bold: true, fontSize: 8, alignment: 'center' },
          { text: 'DEAN (ACA)', bold: true, fontSize: 8, alignment: 'center' },
          { text: 'PRINCIPAL', bold: true, fontSize: 8, alignment: 'right' },
        ],
      },
    ],
  };

  return new Promise((resolve, reject) => {
    const pdfDoc = printer.createPdfKitDocument(docDefinition);
    const chunks: Buffer[] = [];
    pdfDoc.on('data', (chunk: Buffer) => chunks.push(chunk));
    pdfDoc.on('end', () => resolve(Buffer.concat(chunks)));
    pdfDoc.on('error', reject);
    pdfDoc.end();
  });
}
