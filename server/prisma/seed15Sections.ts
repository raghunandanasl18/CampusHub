import { PrismaClient, SubjectType } from '@prisma/client';

type SlotDef = {
  day: number;
  start: number;
  span: number;
  code?: string;
  activity?: string;
  faculty?: string | null;
  room?: string;
  batchSplit?: { b1Fac: string[]; b1Room: string; b2Fac: string[]; b2Room: string };
};

interface SectionSeed {
  id: string;
  division: string;
  subDivision: string;
  classRoom: string;
  classTeacher: string;
  slots: SlotDef[];
}

export async function seedAll15CseSections(prisma: PrismaClient, termId: string, editorId: string) {
  // Ensure extra subjects & activities exist
  const extraSubjects = [
    { code: 'BCS501', name: 'Software Engineering and Project Management', shortName: 'SEPM', type: SubjectType.THEORY, periodsPerWeek: 3 },
    { code: 'BCS502', name: 'Computer Networks', shortName: 'CN', type: SubjectType.THEORY, periodsPerWeek: 3 },
    { code: 'BCS502L', name: 'Computer Networks Laboratory', shortName: 'CN LAB', type: SubjectType.LAB, periodsPerWeek: 2 },
    { code: 'BCS503', name: 'Theory of Computation', shortName: 'TOC', type: SubjectType.THEORY, periodsPerWeek: 4 },
    { code: 'BCSL504', name: 'Web Technology Laboratory', shortName: 'WEB LAB', type: SubjectType.LAB, periodsPerWeek: 2 },
    { code: 'BCS505B/E', name: 'Artificial Intelligence / Cybersecurity (PE-1)', shortName: 'PE-1', type: SubjectType.THEORY, periodsPerWeek: 3 },
    { code: 'BRMK507', name: 'Research Methodology and IPR', shortName: 'RMIPR', type: SubjectType.THEORY, periodsPerWeek: 2 },
    { code: 'BESK508', name: 'Environmental Science Project', shortName: 'EVS(PROJECT)', type: SubjectType.PROJECT, periodsPerWeek: 2 },
    { code: 'BYOK509', name: 'Yoga / Cultural / Sports (NCMC)', shortName: 'NCMC', type: SubjectType.ACTIVITY, periodsPerWeek: 2 },
    { code: 'BCS506', name: 'Mini Project', shortName: 'MINI PROJECT', type: SubjectType.PROJECT, periodsPerWeek: 3 },
    { code: 'PLACEMENTS', name: 'Placements / CRC', shortName: 'PLACEMENTS', type: SubjectType.ACTIVITY, periodsPerWeek: 2 },
  ];

  for (const s of extraSubjects) {
    await prisma.subject.upsert({
      where: { code: s.code },
      update: { name: s.name, shortName: s.shortName, type: s.type },
      create: s,
    });
  }

  // Ensure all rooms from the 15-page PDF exist
  const roomNumbers = [
    'Lab-CR-202', 'Lab-CR-203', 'Lab-CR-204', 'Lab-CR-205',
    'EAB-201', 'EAB-202', 'EAB-203', 'EAB-204', 'EAB-205', 'EAB-206', 'EAB-207', 'EAB-209',
    'BSN-CR-101', 'BSN-CR-102', 'Lab-411C', 'LB-511A', 'LB-511B', 'Lab-1', 'Lab-2', 'Seminar-Hall',
  ];
  for (const rn of roomNumbers) {
    await prisma.room.upsert({
      where: { roomNumber: rn },
      update: {},
      create: {
        roomNumber: rn,
        name: rn,
        type: rn.toLowerCase().includes('lab') || rn.startsWith('LB-') ? 'LAB' : 'CLASSROOM',
        capacity: 70,
      },
    });
  }

  // Ensure all faculty from the 15-page PDF exist
  const facultyNames = [
    'Mrs. Anusha K L', 'Mrs. Gouthami CH', 'Dr. Ashwini N', 'Mrs. Renita Blossom', 'Mr. Pavankumar Patil',
    'Dr. Bharathi R', 'Dr. Shankar R', 'Dr. Dhanalakshmi B K', 'Mrs. Kavya Gaur', 'Dr. Nagabhushan S',
    'Mr. Tejas C S', 'Mr. Beerappa', 'Mrs. Anusha N', 'Dr. Aruna N', 'Ms. Chaitanya V', 'Mr. Jagadish P',
    'Mrs. Manjula S D', 'Mrs. B. Vidhya Banu', 'Dr. Khurram', 'Dr. Usha B A', 'Dr. Kalaivani Y S',
    'Prof. Chetan D S', 'Dr. Muneshwara M S', 'Prof. Deepu K', 'Prof. Priyanka M R', 'Dr. Gireesh Babu C N',
    'Prof. Shama H M', 'Prof. Keerthi P', 'Prof. Yamuna B R', 'Dr. Jayakrishna R', 'Dr. Lakshmi B N',
    'Prof. Bhagyashree P', 'Prof. Indra Kumar D R', 'Prof. Srujana S', 'Dr. Jayashree', 'Prof. Soujanya S D',
    'Prof. Gururaj P', 'Dr. Anil G N', 'Prof. Umme Kulsum', 'Prof. Tanishq Nanda', 'Prof. Vishakha Yadav',
    'Dr. Vidya R Pai', 'Prof. Varshini S', 'Dr. Aruna Kumari B N', 'Dr. Anand R', 'Dr. Ravi Kumar B N',
    'Prof. Mari Kirthima', 'Prof. Megha M A', 'Prof. Tanya Chandra', 'Dr. Soumyashree M S', 'Prof. Belji T',
    'Prof. Ashwini A N', 'Prof. Sanju D J', 'Prof. Likitha M', 'Mrs. Geetha P L', 'Dr. Swetha M S',
    'Dr. Surekha K B', 'Ms. Sanjana V Hunashikatti', 'Mrs. Kusuma H P', 'Prof. Spandana L', 'Dr. Mohan B A',
    'Dr. Savitha S', 'Prof. Mahalakshmi S', 'Ms. Bhavya G', 'Ms. Chaitra DB', 'Dr. Shanthi D L',
    'Prof. Malini M', 'Dr. Narasimha Murthy', 'Mr. AkshayArya', 'Prof. Shweta V T', 'Dr. Koushik S',
    'Dr. Durga Bhavani A', 'Prof. Sowmya K', 'Prof. Arnab P', 'Prof. Manjunath P V', 'Prof. Pushpanathan G',
    'Dr. Chandrashekar K T', 'Dr. Geeta Patil', 'Prof. Mamatha M', 'Prof. Amulya P', 'Prof. Nagasushma K',
    'Prof. Chandana D M', 'Dr. Basavaraj G N', 'Dr. Bhuvaneshwari C M', 'Prof. Sonnegowda K',
  ];

  for (const name of facultyNames) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');
    const email = `${slug}@bmsit.ac.in`;
    await prisma.facultyProfile.upsert({
      where: { email },
      update: { name },
      create: { name, email, designation: name.startsWith('Dr.') ? 'Associate Professor' : 'Assistant Professor', department: 'CSE', maxWeeklyLoad: 18 },
    });
  }

  const subMap = new Map((await prisma.subject.findMany()).map((s) => [s.code, s.id]));
  const facMap = new Map((await prisma.facultyProfile.findMany()).map((f) => [f.name, f.id]));
  const roomMap = new Map((await prisma.room.findMany()).map((r) => [r.roomNumber, r.id]));

  const sections: SectionSeed[] = [
    {
      id: 'sec-cse-5a-1', division: 'A', subDivision: 'Division-1', classRoom: 'Lab-CR-202', classTeacher: 'Mrs. Manjula S D',
      slots: [
        { day: 1, start: 1, span: 2, code: 'BCS502L', room: 'Lab-1', batchSplit: { b1Fac: ['Mrs. Renita Blossom'], b1Room: 'Lab-1', b2Fac: ['Mrs. Gouthami CH'], b2Room: 'Lab-2' } },
        { day: 1, start: 3, span: 1, code: 'BCS502', faculty: 'Mrs. Renita Blossom', room: 'Lab-CR-202' },
        { day: 1, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Dr. Nagabhushan S', room: 'Lab-CR-202' },
        { day: 1, start: 5, span: 2, code: 'BESK508', room: 'Lab-CR-202' },
        { day: 2, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Dr. Nagabhushan S', room: 'Lab-CR-202' },
        { day: 2, start: 2, span: 1, code: 'BCS503', faculty: 'Mrs. Manjula S D', room: 'Lab-CR-202' },
        { day: 2, start: 3, span: 1, code: 'BCS502', faculty: 'Mrs. Renita Blossom', room: 'Lab-CR-202' },
        { day: 2, start: 4, span: 1, code: 'BCS501', faculty: 'Dr. Dhanalakshmi B K', room: 'Lab-CR-202' },
        { day: 2, start: 5, span: 2, code: 'BCS506', faculty: 'Dr. Dhanalakshmi B K', room: 'Lab-CR-202' },
        { day: 3, start: 1, span: 1, code: 'BCS502', faculty: 'Mrs. Renita Blossom', room: 'Lab-CR-202' },
        { day: 3, start: 2, span: 1, code: 'BCS501', faculty: 'Dr. Dhanalakshmi B K', room: 'Lab-CR-202' },
        { day: 3, start: 3, span: 1, code: 'BCS503', faculty: 'Mrs. Manjula S D', room: 'Lab-CR-202' },
        { day: 3, start: 4, span: 1, code: 'PLACEMENTS', room: 'Lab-CR-202' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Aruna N', room: 'Seminar-Hall' },
        { day: 4, start: 1, span: 1, code: 'BCS503', faculty: 'Mrs. Manjula S D', room: 'Lab-CR-202' },
        { day: 4, start: 2, span: 1, code: 'BRMK507', faculty: 'Mrs. B. Vidhya Banu', room: 'Lab-CR-202' },
        { day: 4, start: 3, span: 2, code: 'BCSL504', room: 'Lab-1', batchSplit: { b1Fac: ['Dr. Bharathi R'], b1Room: 'Lab-1', b2Fac: ['Dr. Dhanalakshmi B K'], b2Room: 'Lab-2' } },
        { day: 4, start: 5, span: 1, code: 'BCS505B/E', faculty: 'Dr. Nagabhushan S', room: 'Lab-CR-202' },
        { day: 5, start: 1, span: 1, code: 'BCS501', faculty: 'Dr. Dhanalakshmi B K', room: 'Lab-CR-202' },
        { day: 5, start: 2, span: 1, code: 'BCS503', faculty: 'Mrs. Manjula S D', room: 'Lab-CR-202' },
        { day: 5, start: 3, span: 1, code: 'BRMK507', faculty: 'Mrs. B. Vidhya Banu', room: 'Lab-CR-202' },
        { day: 5, start: 4, span: 1, code: 'PLACEMENTS', room: 'Lab-CR-202' },
        { day: 5, start: 5, span: 1, activity: 'PROCTORING', faculty: 'Mrs. Manjula S D', room: 'Lab-CR-202' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activities', room: 'Lab-CR-202' },
        { day: 6, start: 3, span: 2, activity: 'Departmental Activities', room: 'Lab-CR-202' },
      ],
    },
    {
      id: 'sec-cse-5b-1', division: 'B', subDivision: 'Division-1', classRoom: 'Lab-CR-203', classTeacher: 'Mrs. Manjula S D',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS501', faculty: 'Mrs. Anusha K L', room: 'Lab-CR-203' },
        { day: 1, start: 2, span: 1, code: 'BCS503', faculty: 'Dr. Ashwini N', room: 'Lab-CR-203' },
        { day: 1, start: 3, span: 1, code: 'BCS502', faculty: 'Mrs. Gouthami CH', room: 'Lab-CR-203' },
        { day: 1, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Dr. Nagabhushan S', room: 'Lab-CR-203' },
        { day: 1, start: 5, span: 2, code: 'BCS506', faculty: 'Dr. Dhanalakshmi B K', room: 'Lab-CR-203' },
        { day: 2, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Dr. Nagabhushan S', room: 'Lab-CR-203' },
        { day: 2, start: 2, span: 1, code: 'BRMK507', faculty: 'Mrs. Anusha N', room: 'Lab-CR-203' },
        { day: 2, start: 3, span: 1, code: 'BCS503', faculty: 'Dr. Ashwini N', room: 'Lab-CR-203' },
        { day: 2, start: 4, span: 1, code: 'PLACEMENTS', faculty: 'Ms. Chaitanya V', room: 'Lab-CR-203' },
        { day: 2, start: 5, span: 2, code: 'BCSL504', room: 'Lab-1', batchSplit: { b1Fac: ['Dr. Bharathi R', 'Dr. Shankar R'], b1Room: 'Lab-1', b2Fac: ['Dr. Dhanalakshmi B K', 'Mrs. Kavya Gaur'], b2Room: 'Lab-2' } },
        { day: 3, start: 1, span: 1, code: 'BCS502', faculty: 'Mrs. Gouthami CH', room: 'Lab-CR-203' },
        { day: 3, start: 2, span: 1, code: 'BCS503', faculty: 'Dr. Ashwini N', room: 'Lab-CR-203' },
        { day: 3, start: 3, span: 2, code: 'BCS502L', room: 'Lab-1', batchSplit: { b1Fac: ['Mrs. Gouthami CH', 'Mr. Beerappa'], b1Room: 'Lab-1', b2Fac: ['Mrs. Renita Blossom', 'Mr. Pavankumar Patil'], b2Room: 'Lab-2' } },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Aruna N', room: 'Seminar-Hall' },
        { day: 4, start: 1, span: 1, code: 'BRMK507', faculty: 'Mrs. Anusha N', room: 'Lab-CR-203' },
        { day: 4, start: 2, span: 1, code: 'BCS502', faculty: 'Mrs. Gouthami CH', room: 'Lab-CR-203' },
        { day: 4, start: 3, span: 1, code: 'BCS501', faculty: 'Mrs. Anusha K L', room: 'Lab-CR-203' },
        { day: 4, start: 4, span: 1, code: 'BESK508', room: 'Lab-CR-203' },
        { day: 4, start: 5, span: 1, code: 'BCS505B/E', faculty: 'Dr. Nagabhushan S', room: 'Lab-CR-203' },
        { day: 5, start: 1, span: 1, code: 'BCS503', faculty: 'Dr. Ashwini N', room: 'Lab-CR-203' },
        { day: 5, start: 2, span: 1, code: 'BCS501', faculty: 'Mrs. Anusha K L', room: 'Lab-CR-203' },
        { day: 5, start: 3, span: 1, code: 'PLACEMENTS', faculty: 'Ms. Chaitanya V', room: 'Lab-CR-203' },
        { day: 5, start: 4, span: 1, code: 'BESK508', room: 'Lab-CR-203' },
        { day: 5, start: 5, span: 1, activity: 'PROCTORING', faculty: 'Mrs. Manjula S D', room: 'Lab-CR-203' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activities', room: 'Lab-CR-203' },
        { day: 6, start: 3, span: 2, activity: 'Departmental Activities', room: 'Lab-CR-203' },
      ],
    },
    {
      id: 'sec-cse-5c-1', division: 'C', subDivision: 'Division-1', classRoom: 'Lab-CR-204', classTeacher: 'Mrs. Anusha K L',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS503', faculty: 'Mrs. Manjula S D', room: 'Lab-CR-204' },
        { day: 1, start: 2, span: 1, code: 'BRMK507', faculty: 'Dr. Dhanalakshmi B K', room: 'Lab-CR-204' },
        { day: 1, start: 3, span: 1, code: 'BCS502', faculty: 'Mr. Pavankumar Patil', room: 'Lab-CR-204' },
        { day: 1, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Mr. Tejas C S', room: 'Lab-CR-204' },
        { day: 1, start: 5, span: 2, code: 'BESK508', room: 'Lab-CR-204' },
        { day: 2, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Mr. Tejas C S', room: 'Lab-CR-204' },
        { day: 2, start: 2, span: 1, code: 'BCS502', faculty: 'Mr. Pavankumar Patil', room: 'Lab-CR-204' },
        { day: 2, start: 3, span: 1, code: 'BCS501', faculty: 'Mrs. Anusha K L', room: 'Lab-CR-204' },
        { day: 2, start: 4, span: 1, code: 'BCS503', faculty: 'Mrs. Manjula S D', room: 'Lab-CR-204' },
        { day: 2, start: 5, span: 2, code: 'BCS506', faculty: 'Dr. Dhanalakshmi B K', room: 'Lab-CR-204' },
        { day: 3, start: 1, span: 2, code: 'BCSL504', room: 'Lab-1', batchSplit: { b1Fac: ['Dr. Khurram'], b1Room: 'Lab-1', b2Fac: ['Mrs. Kavya Gaur'], b2Room: 'Lab-2' } },
        { day: 3, start: 3, span: 1, code: 'BCS501', faculty: 'Mrs. Anusha K L', room: 'Lab-CR-204' },
        { day: 3, start: 4, span: 1, code: 'BCS503', faculty: 'Mrs. Manjula S D', room: 'Lab-CR-204' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Aruna N', room: 'Seminar-Hall' },
        { day: 4, start: 1, span: 1, code: 'BCS501', faculty: 'Mrs. Anusha K L', room: 'Lab-CR-204' },
        { day: 4, start: 2, span: 1, code: 'BCS502', faculty: 'Mr. Pavankumar Patil', room: 'Lab-CR-204' },
        { day: 4, start: 3, span: 1, code: 'BCS503', faculty: 'Mrs. Manjula S D', room: 'Lab-CR-204' },
        { day: 4, start: 4, span: 1, code: 'PLACEMENTS', room: 'Lab-CR-204' },
        { day: 4, start: 5, span: 1, code: 'BCS505B/E', faculty: 'Mr. Tejas C S', room: 'Lab-CR-204' },
        { day: 5, start: 1, span: 2, code: 'BCS502L', room: 'Lab-1', batchSplit: { b1Fac: ['Mr. Pavankumar Patil'], b1Room: 'Lab-1', b2Fac: ['Mrs. Gouthami CH'], b2Room: 'Lab-2' } },
        { day: 5, start: 3, span: 1, code: 'BRMK507', faculty: 'Dr. Dhanalakshmi B K', room: 'Lab-CR-204' },
        { day: 5, start: 4, span: 1, code: 'PLACEMENTS', room: 'Lab-CR-204' },
        { day: 5, start: 5, span: 1, activity: 'PROCTORING', faculty: 'Mrs. Anusha K L', room: 'Lab-CR-204' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activities', room: 'Lab-CR-204' },
        { day: 6, start: 3, span: 2, activity: 'Departmental Activities', room: 'Lab-CR-204' },
      ],
    },
    {
      id: 'sec-cse-5d-2', division: 'D', subDivision: 'Division-2', classRoom: 'Lab-CR-205', classTeacher: 'Prof. Deepu K',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS503', faculty: 'Prof. Chetan D S', room: 'Lab-CR-205' },
        { day: 1, start: 2, span: 1, code: 'BCS501', faculty: 'Dr. Usha B A', room: 'Lab-CR-205' },
        { day: 1, start: 3, span: 2, code: 'BCSL504', faculty: 'Dr. Muneshwara M S', room: 'Lab-411C' },
        { day: 1, start: 5, span: 2, code: 'BESK508', faculty: 'Dr. Gireesh Babu C N', room: 'Lab-CR-205' },
        { day: 2, start: 1, span: 1, code: 'BCS502', faculty: 'Dr. Kalaivani Y S', room: 'Lab-CR-205' },
        { day: 2, start: 2, span: 1, code: 'BCS505B/E', faculty: 'Prof. Deepu K', room: 'Lab-CR-205' },
        { day: 2, start: 3, span: 2, code: 'BCS502L', faculty: 'Dr. Kalaivani Y S', room: 'Lab-411C' },
        { day: 2, start: 5, span: 2, code: 'BCS506', faculty: 'Dr. Gireesh Babu C N', room: 'Lab-CR-205' },
        { day: 3, start: 1, span: 1, code: 'BRMK507', faculty: 'Prof. Priyanka M R', room: 'Lab-CR-205' },
        { day: 3, start: 2, span: 1, code: 'BCS503', faculty: 'Prof. Chetan D S', room: 'Lab-CR-205' },
        { day: 3, start: 3, span: 1, code: 'BCS501', faculty: 'Dr. Usha B A', room: 'Lab-CR-205' },
        { day: 3, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Prof. Deepu K', room: 'Lab-CR-205' },
        { day: 3, start: 5, span: 1, code: 'PLACEMENTS', room: 'Lab-CR-205' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Aruna N', room: 'Seminar-Hall' },
        { day: 4, start: 1, span: 1, code: 'BCS503', faculty: 'Prof. Chetan D S', room: 'Lab-CR-205' },
        { day: 4, start: 2, span: 1, code: 'BCS501', faculty: 'Dr. Usha B A', room: 'Lab-CR-205' },
        { day: 4, start: 3, span: 1, code: 'BCS502', faculty: 'Dr. Kalaivani Y S', room: 'Lab-CR-205' },
        { day: 4, start: 4, span: 1, code: 'BRMK507', faculty: 'Prof. Priyanka M R', room: 'Lab-CR-205' },
        { day: 4, start: 5, span: 1, activity: 'Mentoring', faculty: 'Prof. Deepu K', room: 'Lab-CR-205' },
        { day: 5, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Prof. Deepu K', room: 'Lab-CR-205' },
        { day: 5, start: 2, span: 1, code: 'BCS503', faculty: 'Prof. Chetan D S', room: 'Lab-CR-205' },
        { day: 5, start: 3, span: 1, code: 'BCS502', faculty: 'Dr. Kalaivani Y S', room: 'Lab-CR-205' },
        { day: 5, start: 4, span: 1, code: 'PLACEMENTS', room: 'Lab-CR-205' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activities', room: 'Lab-CR-205' },
        { day: 6, start: 3, span: 2, activity: 'Department Activities', room: 'Lab-CR-205' },
      ],
    },
    {
      id: 'sec-cse-5e-2', division: 'E', subDivision: 'Division-2', classRoom: 'EAB-201', classTeacher: 'Prof. Keerthi P',
      slots: [
        { day: 1, start: 1, span: 2, code: 'BCS502L', faculty: 'Dr. Gireesh Babu C N', room: 'Lab-411C' },
        { day: 1, start: 3, span: 1, code: 'BCS503', faculty: 'Prof. Keerthi P', room: 'EAB-201' },
        { day: 1, start: 4, span: 1, code: 'BCS501', faculty: 'Prof. Shama H M', room: 'EAB-201' },
        { day: 1, start: 5, span: 2, code: 'BESK508', faculty: 'Dr. Lakshmi B N', room: 'EAB-201' },
        { day: 2, start: 1, span: 1, code: 'BCS502', faculty: 'Dr. Gireesh Babu C N', room: 'EAB-201' },
        { day: 2, start: 2, span: 1, code: 'BCS505B/E', faculty: 'Prof. Deepu K', room: 'EAB-201' },
        { day: 2, start: 3, span: 1, code: 'BCS503', faculty: 'Prof. Keerthi P', room: 'EAB-201' },
        { day: 2, start: 4, span: 1, code: 'BRMK507', faculty: 'Dr. Jayakrishna R', room: 'EAB-201' },
        { day: 2, start: 5, span: 2, code: 'BCS506', faculty: 'Dr. Lakshmi B N', room: 'EAB-201' },
        { day: 3, start: 1, span: 1, code: 'BCS501', faculty: 'Prof. Shama H M', room: 'EAB-201' },
        { day: 3, start: 2, span: 1, code: 'BCS502', faculty: 'Dr. Gireesh Babu C N', room: 'EAB-201' },
        { day: 3, start: 3, span: 1, code: 'BCS503', faculty: 'Prof. Keerthi P', room: 'EAB-201' },
        { day: 3, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Prof. Deepu K', room: 'EAB-201' },
        { day: 3, start: 5, span: 1, code: 'PLACEMENTS', room: 'EAB-201' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Aruna N', room: 'Seminar-Hall' },
        { day: 4, start: 1, span: 1, code: 'BRMK507', faculty: 'Dr. Jayakrishna R', room: 'EAB-201' },
        { day: 4, start: 2, span: 1, code: 'BCS501', faculty: 'Prof. Shama H M', room: 'EAB-201' },
        { day: 4, start: 3, span: 2, code: 'BCSL504', faculty: 'Prof. Yamuna B R', room: 'Lab-411C' },
        { day: 4, start: 5, span: 1, activity: 'Mentoring', faculty: 'Prof. Keerthi P', room: 'EAB-201' },
        { day: 5, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Prof. Deepu K', room: 'EAB-201' },
        { day: 5, start: 2, span: 1, code: 'BCS503', faculty: 'Prof. Keerthi P', room: 'EAB-201' },
        { day: 5, start: 3, span: 1, code: 'BCS502', faculty: 'Dr. Gireesh Babu C N', room: 'EAB-201' },
        { day: 5, start: 4, span: 1, code: 'PLACEMENTS', room: 'EAB-201' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activities', room: 'EAB-201' },
        { day: 6, start: 3, span: 2, activity: 'Department Activities', room: 'EAB-201' },
      ],
    },
    {
      id: 'sec-cse-5f-2', division: 'F', subDivision: 'Division-2', classRoom: 'EAB-202', classTeacher: 'Prof. Bhagyashree P',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS501', faculty: 'Prof. Bhagyashree P', room: 'EAB-202' },
        { day: 1, start: 2, span: 1, code: 'BCS503', faculty: 'Prof. Srujana S', room: 'EAB-202' },
        { day: 1, start: 3, span: 1, code: 'BRMK507', faculty: 'Dr. Gireesh Babu C N', room: 'EAB-202' },
        { day: 1, start: 4, span: 1, code: 'PLACEMENTS', room: 'EAB-202' },
        { day: 1, start: 5, span: 2, code: 'BESK508', faculty: 'Prof. Soujanya S D', room: 'EAB-202' },
        { day: 2, start: 1, span: 1, code: 'BCS502', faculty: 'Prof. Indra Kumar D R', room: 'EAB-202' },
        { day: 2, start: 2, span: 1, code: 'BCS505B/E', faculty: 'Prof. Deepu K', room: 'EAB-202' },
        { day: 2, start: 3, span: 1, code: 'BCS501', faculty: 'Prof. Bhagyashree P', room: 'EAB-202' },
        { day: 2, start: 4, span: 1, code: 'BCS503', faculty: 'Prof. Srujana S', room: 'EAB-202' },
        { day: 2, start: 5, span: 2, code: 'BCS506', faculty: 'Prof. Soujanya S D', room: 'EAB-202' },
        { day: 3, start: 1, span: 1, code: 'BCS503', faculty: 'Prof. Srujana S', room: 'EAB-202' },
        { day: 3, start: 2, span: 1, code: 'BCS502', faculty: 'Prof. Indra Kumar D R', room: 'EAB-202' },
        { day: 3, start: 3, span: 1, code: 'BRMK507', faculty: 'Dr. Gireesh Babu C N', room: 'EAB-202' },
        { day: 3, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Prof. Deepu K', room: 'EAB-202' },
        { day: 3, start: 5, span: 1, code: 'PLACEMENTS', room: 'EAB-202' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Aruna N', room: 'Seminar-Hall' },
        { day: 4, start: 1, span: 2, code: 'BCS502L', faculty: 'Prof. Indra Kumar D R', room: 'Lab-411C' },
        { day: 4, start: 3, span: 1, code: 'BCS501', faculty: 'Prof. Bhagyashree P', room: 'EAB-202' },
        { day: 4, start: 4, span: 1, code: 'BCS502', faculty: 'Prof. Indra Kumar D R', room: 'EAB-202' },
        { day: 4, start: 5, span: 1, activity: 'Mentoring', faculty: 'Prof. Bhagyashree P', room: 'EAB-202' },
        { day: 5, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Prof. Deepu K', room: 'EAB-202' },
        { day: 5, start: 2, span: 1, code: 'BCS503', faculty: 'Prof. Srujana S', room: 'EAB-202' },
        { day: 5, start: 3, span: 2, code: 'BCSL504', faculty: 'Dr. Jayashree', room: 'Lab-411C' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activities', room: 'EAB-202' },
        { day: 6, start: 3, span: 2, activity: 'Department Activities', room: 'EAB-202' },
      ],
    },
    {
      id: 'sec-cse-5g-3', division: 'G (Sec-7)', subDivision: 'Division-3', classRoom: 'EAB-203', classTeacher: 'Prof. Umme Kulsum',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS503', faculty: 'Prof. Umme Kulsum', room: 'EAB-203' },
        { day: 1, start: 2, span: 1, code: 'BCS505B/E', faculty: 'Prof. Vishakha Yadav', room: 'EAB-203' },
        { day: 1, start: 3, span: 1, code: 'BCS501', faculty: 'Prof. Gururaj P', room: 'EAB-203' },
        { day: 1, start: 4, span: 1, code: 'BRMK507', faculty: 'Prof. Varshini S', room: 'EAB-203' },
        { day: 1, start: 5, span: 2, code: 'BCS502L', faculty: 'Dr. Vidya R Pai', room: 'LB-511A' },
        { day: 1, start: 7, span: 1, activity: 'Library', room: 'EAB-203' },
        { day: 2, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Prof. Vishakha Yadav', room: 'EAB-203' },
        { day: 2, start: 2, span: 1, code: 'BCS502', faculty: 'Dr. Anil G N', room: 'EAB-203' },
        { day: 2, start: 3, span: 1, code: 'BCS503', faculty: 'Prof. Umme Kulsum', room: 'EAB-203' },
        { day: 2, start: 4, span: 1, code: 'BCS501', faculty: 'Prof. Gururaj P', room: 'EAB-203' },
        { day: 2, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Vidya R Pai', room: 'EAB-203' },
        { day: 3, start: 1, span: 1, code: 'BCS501', faculty: 'Prof. Gururaj P', room: 'EAB-203' },
        { day: 3, start: 2, span: 1, code: 'PLACEMENTS', faculty: 'Dr. Anand R', room: 'EAB-203' },
        { day: 3, start: 3, span: 1, code: 'BCS502', faculty: 'Dr. Anil G N', room: 'EAB-203' },
        { day: 3, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Prof. Vishakha Yadav', room: 'EAB-203' },
        { day: 3, start: 5, span: 1, activity: 'Library', room: 'EAB-203' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Aruna Kumari B N', room: 'EAB-203' },
        { day: 4, start: 1, span: 2, code: 'BCSL504', faculty: 'Prof. Tanishq Nanda', room: 'LB-511B' },
        { day: 4, start: 3, span: 1, code: 'BCS502', faculty: 'Dr. Anil G N', room: 'EAB-203' },
        { day: 4, start: 4, span: 1, code: 'BCS503', faculty: 'Prof. Umme Kulsum', room: 'EAB-203' },
        { day: 4, start: 5, span: 2, code: 'BESK508', faculty: 'Dr. Vidya R Pai', room: 'EAB-203' },
        { day: 4, start: 7, span: 1, activity: 'Library', room: 'EAB-203' },
        { day: 5, start: 1, span: 1, code: 'BCS503', faculty: 'Prof. Umme Kulsum', room: 'EAB-203' },
        { day: 5, start: 2, span: 1, code: 'PLACEMENTS', faculty: 'Dr. Anand R', room: 'EAB-203' },
        { day: 5, start: 3, span: 1, code: 'BRMK507', faculty: 'Prof. Varshini S', room: 'EAB-203' },
        { day: 5, start: 4, span: 1, activity: 'Proctoring', faculty: 'Prof. Umme Kulsum', room: 'EAB-203' },
        { day: 5, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Vidya R Pai', room: 'EAB-203' },
      ],
    },
    {
      id: 'sec-cse-5h-3', division: 'H (Sec-8)', subDivision: 'Division-3', classRoom: 'EAB-204', classTeacher: 'Prof. Mari Kirthima',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS503', faculty: 'Prof. Mari Kirthima', room: 'EAB-204' },
        { day: 1, start: 2, span: 1, code: 'BCS505B/E', faculty: 'Prof. Vishakha Yadav', room: 'EAB-204' },
        { day: 1, start: 3, span: 1, code: 'BCS503', faculty: 'Prof. Mari Kirthima', room: 'EAB-204' },
        { day: 1, start: 4, span: 1, code: 'BCS501', faculty: 'Dr. Ravi Kumar B N', room: 'EAB-204' },
        { day: 1, start: 5, span: 2, code: 'BCSL504', faculty: 'Prof. Megha M A', room: 'LB-511B' },
        { day: 1, start: 7, span: 1, activity: 'Library', room: 'EAB-204' },
        { day: 2, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Prof. Vishakha Yadav', room: 'EAB-204' },
        { day: 2, start: 2, span: 1, code: 'BRMK507', faculty: 'Prof. Tanya Chandra', room: 'EAB-204' },
        { day: 2, start: 3, span: 1, code: 'BCS502', faculty: 'Dr. Vidya R Pai', room: 'EAB-204' },
        { day: 2, start: 4, span: 1, activity: 'Proctoring', faculty: 'Prof. Mari Kirthima', room: 'EAB-204' },
        { day: 2, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Vidya R Pai', room: 'EAB-204' },
        { day: 3, start: 1, span: 1, code: 'BCS502', faculty: 'Dr. Vidya R Pai', room: 'EAB-204' },
        { day: 3, start: 2, span: 1, code: 'BCS501', faculty: 'Dr. Ravi Kumar B N', room: 'EAB-204' },
        { day: 3, start: 3, span: 1, code: 'BCS503', faculty: 'Prof. Mari Kirthima', room: 'EAB-204' },
        { day: 3, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Prof. Vishakha Yadav', room: 'EAB-204' },
        { day: 3, start: 5, span: 1, activity: 'Library', room: 'EAB-204' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Soumyashree M S', room: 'EAB-204' },
        { day: 4, start: 1, span: 1, code: 'BRMK507', faculty: 'Prof. Tanya Chandra', room: 'EAB-204' },
        { day: 4, start: 2, span: 1, code: 'BCS502', faculty: 'Dr. Vidya R Pai', room: 'EAB-204' },
        { day: 4, start: 3, span: 2, code: 'BCS502L', faculty: 'Dr. Vidya R Pai', room: 'LB-511A' },
        { day: 4, start: 5, span: 2, code: 'BESK508', faculty: 'Dr. Vidya R Pai', room: 'EAB-204' },
        { day: 4, start: 7, span: 1, activity: 'Library', room: 'EAB-204' },
        { day: 5, start: 1, span: 1, code: 'BCS501', faculty: 'Dr. Ravi Kumar B N', room: 'EAB-204' },
        { day: 5, start: 2, span: 1, code: 'BCS503', faculty: 'Prof. Mari Kirthima', room: 'EAB-204' },
        { day: 5, start: 3, span: 1, code: 'PLACEMENTS', faculty: 'Prof. Umme Kulsum', room: 'EAB-204' },
        { day: 5, start: 4, span: 1, code: 'PLACEMENTS', faculty: 'Prof. Umme Kulsum', room: 'EAB-204' },
        { day: 5, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Vidya R Pai', room: 'EAB-204' },
      ],
    },
    {
      id: 'sec-cse-5i-3', division: 'I (Sec-9)', subDivision: 'Division-3', classRoom: 'EAB-205', classTeacher: 'Prof. Likitha M',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS503', faculty: 'Prof. Sanju D J', room: 'EAB-205' },
        { day: 1, start: 2, span: 1, code: 'BCS505B/E', faculty: 'Prof. Vishakha Yadav', room: 'EAB-205' },
        { day: 1, start: 3, span: 1, code: 'BCS502', faculty: 'Prof. Ashwini A N', room: 'EAB-205' },
        { day: 1, start: 4, span: 1, code: 'PLACEMENTS', faculty: 'Prof. Megha M A', room: 'EAB-205' },
        { day: 1, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Vidya R Pai', room: 'EAB-205' },
        { day: 2, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Prof. Vishakha Yadav', room: 'EAB-205' },
        { day: 2, start: 2, span: 1, code: 'BCS501', faculty: 'Prof. Belji T', room: 'EAB-205' },
        { day: 2, start: 3, span: 1, code: 'BRMK507', faculty: 'Prof. Likitha M', room: 'EAB-205' },
        { day: 2, start: 4, span: 1, code: 'BCS503', faculty: 'Prof. Sanju D J', room: 'EAB-205' },
        { day: 2, start: 5, span: 2, code: 'BCSL504', faculty: 'Prof. Tanishq Nanda', room: 'LB-511B' },
        { day: 2, start: 7, span: 1, activity: 'Library', room: 'EAB-205' },
        { day: 3, start: 1, span: 1, code: 'BCS502', faculty: 'Prof. Ashwini A N', room: 'EAB-205' },
        { day: 3, start: 2, span: 1, code: 'BCS503', faculty: 'Prof. Sanju D J', room: 'EAB-205' },
        { day: 3, start: 3, span: 1, code: 'BCS501', faculty: 'Prof. Belji T', room: 'EAB-205' },
        { day: 3, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Prof. Vishakha Yadav', room: 'EAB-205' },
        { day: 3, start: 5, span: 1, activity: 'Library', room: 'EAB-205' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Soumyashree M S', room: 'EAB-205' },
        { day: 4, start: 1, span: 1, code: 'BRMK507', faculty: 'Prof. Likitha M', room: 'EAB-205' },
        { day: 4, start: 2, span: 1, code: 'BCS502', faculty: 'Prof. Ashwini A N', room: 'EAB-205' },
        { day: 4, start: 3, span: 2, code: 'BCS502L', faculty: 'Prof. Ashwini A N', room: 'LB-511B' },
        { day: 4, start: 5, span: 2, code: 'BESK508', faculty: 'Dr. Vidya R Pai', room: 'EAB-205' },
        { day: 4, start: 7, span: 1, activity: 'Library', room: 'EAB-205' },
        { day: 5, start: 1, span: 1, code: 'BCS501', faculty: 'Prof. Belji T', room: 'EAB-205' },
        { day: 5, start: 2, span: 1, code: 'PLACEMENTS', faculty: 'Prof. Megha M A', room: 'EAB-205' },
        { day: 5, start: 3, span: 1, code: 'BCS503', faculty: 'Prof. Sanju D J', room: 'EAB-205' },
        { day: 5, start: 4, span: 1, activity: 'Proctoring', faculty: 'Prof. Likitha M', room: 'EAB-205' },
        { day: 5, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Vidya R Pai', room: 'EAB-205' },
      ],
    },
    {
      id: 'sec-cse-5j-4', division: 'J', subDivision: 'Division-4', classRoom: 'EAB-206', classTeacher: 'Dr. Savitha S',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS501', faculty: 'Mrs. Geetha P L', room: 'EAB-206' },
        { day: 1, start: 2, span: 1, code: 'BCS503', faculty: 'Dr. Surekha K B', room: 'EAB-206' },
        { day: 1, start: 3, span: 1, code: 'BCS502', faculty: 'Dr. Swetha M S', room: 'EAB-206' },
        { day: 1, start: 4, span: 1, activity: 'Library', room: 'EAB-206' },
        { day: 1, start: 5, span: 3, code: 'BCS506', faculty: 'Prof. Spandana L', room: 'EAB-206' },
        { day: 2, start: 1, span: 1, code: 'BCS502', faculty: 'Dr. Swetha M S', room: 'EAB-206' },
        { day: 2, start: 2, span: 1, code: 'BCS505B/E', faculty: 'Mrs. Kusuma H P', room: 'EAB-206' },
        { day: 2, start: 3, span: 1, code: 'BCS503', faculty: 'Dr. Surekha K B', room: 'EAB-206' },
        { day: 2, start: 4, span: 1, code: 'PLACEMENTS', room: 'EAB-206' },
        { day: 2, start: 5, span: 2, code: 'BCSL504', faculty: 'Ms. Sanjana V Hunashikatti', room: 'Lab-1' },
        { day: 2, start: 7, span: 1, activity: 'Sports', room: 'EAB-206' },
        { day: 3, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Mrs. Kusuma H P', room: 'EAB-206' },
        { day: 3, start: 2, span: 1, code: 'BCS502', faculty: 'Dr. Swetha M S', room: 'EAB-206' },
        { day: 3, start: 3, span: 2, code: 'BCS502L', faculty: 'Dr. Swetha M S', room: 'Lab-2' },
        { day: 3, start: 5, span: 1, activity: 'Library', room: 'EAB-206' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Soumyashree M S', room: 'EAB-206' },
        { day: 4, start: 1, span: 1, code: 'BRMK507', faculty: 'Dr. Mohan B A', room: 'EAB-206' },
        { day: 4, start: 2, span: 1, code: 'BCS501', faculty: 'Mrs. Geetha P L', room: 'EAB-206' },
        { day: 4, start: 3, span: 1, code: 'BCS503', faculty: 'Dr. Surekha K B', room: 'EAB-206' },
        { day: 4, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Mrs. Kusuma H P', room: 'EAB-206' },
        { day: 4, start: 5, span: 2, code: 'BESK508', room: 'EAB-206' },
        { day: 4, start: 7, span: 1, activity: 'Library', room: 'EAB-206' },
        { day: 5, start: 1, span: 1, code: 'BCS503', faculty: 'Dr. Surekha K B', room: 'EAB-206' },
        { day: 5, start: 2, span: 1, code: 'BRMK507', faculty: 'Dr. Mohan B A', room: 'EAB-206' },
        { day: 5, start: 3, span: 1, code: 'BCS501', faculty: 'Mrs. Geetha P L', room: 'EAB-206' },
        { day: 5, start: 4, span: 1, code: 'PLACEMENTS', room: 'EAB-206' },
        { day: 5, start: 5, span: 2, activity: 'Proctoring', faculty: 'Dr. Savitha S', room: 'EAB-206' },
        { day: 5, start: 7, span: 1, activity: 'Sports', room: 'EAB-206' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activity', room: 'EAB-206' },
        { day: 6, start: 3, span: 2, activity: 'Department Activity', room: 'EAB-206' },
        { day: 6, start: 5, span: 3, activity: 'IIC Activity', room: 'EAB-206' },
      ],
    },
    {
      id: 'sec-cse-5k-4', division: 'K', subDivision: 'Division-4', classRoom: 'EAB-207', classTeacher: 'Prof. Malini M',
      slots: [
        { day: 1, start: 1, span: 2, code: 'BCSL504', faculty: 'Ms. Chaitra DB', room: 'Lab-1' },
        { day: 1, start: 3, span: 1, code: 'BCS501', faculty: 'Ms. Sanjana V Hunashikatti', room: 'EAB-207' },
        { day: 1, start: 4, span: 1, code: 'BCS503', faculty: 'Ms. Bhavya G', room: 'EAB-207' },
        { day: 1, start: 5, span: 2, code: 'BCS506', faculty: 'Prof. Spandana L', room: 'EAB-207' },
        { day: 1, start: 7, span: 1, activity: 'Library', room: 'EAB-207' },
        { day: 2, start: 1, span: 1, code: 'BCS501', faculty: 'Ms. Sanjana V Hunashikatti', room: 'EAB-207' },
        { day: 2, start: 2, span: 1, code: 'BCS505B/E', faculty: 'Mrs. Kusuma H P', room: 'EAB-207' },
        { day: 2, start: 3, span: 2, code: 'BCS502L', faculty: 'Prof. Mahalakshmi S', room: 'Lab-2' },
        { day: 2, start: 5, span: 2, code: 'BESK508', room: 'EAB-207' },
        { day: 2, start: 7, span: 1, activity: 'Sports', room: 'EAB-207' },
        { day: 3, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Mrs. Kusuma H P', room: 'EAB-207' },
        { day: 3, start: 2, span: 1, code: 'BCS503', faculty: 'Ms. Bhavya G', room: 'EAB-207' },
        { day: 3, start: 3, span: 1, code: 'BCS502', faculty: 'Prof. Mahalakshmi S', room: 'EAB-207' },
        { day: 3, start: 4, span: 1, code: 'PLACEMENTS', room: 'EAB-207' },
        { day: 3, start: 5, span: 1, code: 'PLACEMENTS', room: 'EAB-207' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Soumyashree M S', room: 'EAB-207' },
        { day: 4, start: 1, span: 1, code: 'BRMK507', faculty: 'Dr. Shanthi D L', room: 'EAB-207' },
        { day: 4, start: 2, span: 1, code: 'BCS502', faculty: 'Prof. Mahalakshmi S', room: 'EAB-207' },
        { day: 4, start: 3, span: 1, code: 'BCS503', faculty: 'Ms. Bhavya G', room: 'EAB-207' },
        { day: 4, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Mrs. Kusuma H P', room: 'EAB-207' },
        { day: 4, start: 5, span: 1, activity: 'Library', room: 'EAB-207' },
        { day: 4, start: 6, span: 2, activity: 'Department Activity', room: 'EAB-207' },
        { day: 5, start: 1, span: 1, code: 'BCS503', faculty: 'Ms. Bhavya G', room: 'EAB-207' },
        { day: 5, start: 2, span: 1, code: 'BRMK507', faculty: 'Dr. Shanthi D L', room: 'EAB-207' },
        { day: 5, start: 3, span: 1, code: 'BCS502', faculty: 'Prof. Mahalakshmi S', room: 'EAB-207' },
        { day: 5, start: 4, span: 1, code: 'BCS501', faculty: 'Ms. Sanjana V Hunashikatti', room: 'EAB-207' },
        { day: 5, start: 5, span: 2, activity: 'Proctoring', faculty: 'Prof. Malini M', room: 'EAB-207' },
        { day: 5, start: 7, span: 1, activity: 'Department Activity', room: 'EAB-207' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activity', room: 'EAB-207' },
        { day: 6, start: 3, span: 2, activity: 'Department Activity', room: 'EAB-207' },
        { day: 6, start: 5, span: 3, activity: 'IIC Activity', room: 'EAB-207' },
      ],
    },
    {
      id: 'sec-cse-5l-4', division: 'L', subDivision: 'Cluster-5', classRoom: 'EAB-209', classTeacher: 'Dr. Savitha S',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS502', faculty: 'Mr. AkshayArya', room: 'EAB-209' },
        { day: 1, start: 2, span: 1, code: 'BCS501', faculty: 'Dr. Narasimha Murthy', room: 'EAB-209' },
        { day: 1, start: 3, span: 1, code: 'BCS503', faculty: 'Dr. Savitha S', room: 'EAB-209' },
        { day: 1, start: 4, span: 1, code: 'PLACEMENTS', room: 'EAB-209' },
        { day: 1, start: 5, span: 2, code: 'BCSL504', faculty: 'Dr. Savitha S', room: 'Lab-1' },
        { day: 1, start: 7, span: 1, activity: 'Sports', room: 'EAB-209' },
        { day: 2, start: 1, span: 1, code: 'BCS503', faculty: 'Dr. Savitha S', room: 'EAB-209' },
        { day: 2, start: 2, span: 1, code: 'BCS505B/E', faculty: 'Mrs. Kusuma H P', room: 'EAB-209' },
        { day: 2, start: 3, span: 2, code: 'BCS502L', faculty: 'Mr. AkshayArya', room: 'Lab-2' },
        { day: 2, start: 5, span: 2, code: 'BESK508', room: 'EAB-209' },
        { day: 2, start: 7, span: 1, activity: 'Department Activity', room: 'EAB-209' },
        { day: 3, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Mrs. Kusuma H P', room: 'EAB-209' },
        { day: 3, start: 2, span: 1, code: 'BCS501', faculty: 'Dr. Narasimha Murthy', room: 'EAB-209' },
        { day: 3, start: 3, span: 1, code: 'BCS503', faculty: 'Dr. Savitha S', room: 'EAB-209' },
        { day: 3, start: 4, span: 1, code: 'PLACEMENTS', room: 'EAB-209' },
        { day: 3, start: 5, span: 1, activity: 'Library', room: 'EAB-209' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Soumyashree M S', room: 'EAB-209' },
        { day: 4, start: 1, span: 1, code: 'BRMK507', faculty: 'Ms. Bhavya G', room: 'EAB-209' },
        { day: 4, start: 2, span: 1, code: 'BCS503', faculty: 'Dr. Savitha S', room: 'EAB-209' },
        { day: 4, start: 3, span: 1, code: 'BCS502', faculty: 'Mr. AkshayArya', room: 'EAB-209' },
        { day: 4, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Mrs. Kusuma H P', room: 'EAB-209' },
        { day: 4, start: 5, span: 2, code: 'BCS506', faculty: 'Prof. Spandana L', room: 'EAB-209' },
        { day: 4, start: 7, span: 1, activity: 'Sports', room: 'EAB-209' },
        { day: 5, start: 1, span: 1, code: 'BCS502', faculty: 'Mr. AkshayArya', room: 'EAB-209' },
        { day: 5, start: 2, span: 1, code: 'BCS501', faculty: 'Dr. Narasimha Murthy', room: 'EAB-209' },
        { day: 5, start: 3, span: 1, code: 'BRMK507', faculty: 'Ms. Bhavya G', room: 'EAB-209' },
        { day: 5, start: 4, span: 1, activity: 'Library', room: 'EAB-209' },
        { day: 5, start: 5, span: 2, activity: 'Proctoring', faculty: 'Dr. Savitha S', room: 'EAB-209' },
        { day: 5, start: 7, span: 1, activity: 'Department Activity', room: 'EAB-209' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activity', room: 'EAB-209' },
        { day: 6, start: 3, span: 2, activity: 'Department Activity', room: 'EAB-209' },
        { day: 6, start: 5, span: 3, activity: 'IIC Activity', room: 'EAB-209' },
      ],
    },
    {
      id: 'sec-cse-5m-5', division: 'M', subDivision: 'Division-5', classRoom: 'EAB-209', classTeacher: 'Prof. Pushpanathan G',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Prof. Arnab P', room: 'EAB-209' },
        { day: 1, start: 2, span: 1, code: 'BCS502', faculty: 'Dr. Koushik S', room: 'EAB-209' },
        { day: 1, start: 3, span: 1, code: 'BCS501', faculty: 'Prof. Shweta V T', room: 'EAB-209' },
        { day: 1, start: 4, span: 1, code: 'BCS503', faculty: 'Dr. Durga Bhavani A', room: 'EAB-209' },
        { day: 1, start: 5, span: 2, code: 'BCS506', faculty: 'Dr. Durga Bhavani A', room: 'EAB-209' },
        { day: 1, start: 7, span: 1, activity: 'SPORTS', room: 'EAB-209' },
        { day: 2, start: 1, span: 2, code: 'BCSL504', faculty: 'Prof. Sowmya K', room: 'Lab-1' },
        { day: 2, start: 3, span: 1, code: 'BCS502', faculty: 'Dr. Koushik S', room: 'EAB-209' },
        { day: 2, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Prof. Arnab P', room: 'EAB-209' },
        { day: 2, start: 5, span: 2, code: 'BESK508', room: 'EAB-209' },
        { day: 2, start: 7, span: 1, activity: 'SPORTS', room: 'EAB-209' },
        { day: 3, start: 1, span: 1, code: 'BRMK507', faculty: 'Prof. Manjunath P V', room: 'EAB-209' },
        { day: 3, start: 2, span: 1, code: 'BCS503', faculty: 'Dr. Durga Bhavani A', room: 'EAB-209' },
        { day: 3, start: 3, span: 1, code: 'BCS501', faculty: 'Prof. Shweta V T', room: 'EAB-209' },
        { day: 3, start: 4, span: 1, code: 'PLACEMENTS', room: 'EAB-209' },
        { day: 3, start: 5, span: 1, activity: 'PROCTORING', faculty: 'Prof. Pushpanathan G', room: 'EAB-209' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', faculty: 'Dr. Soumyashree M S', room: 'EAB-209' },
        { day: 4, start: 1, span: 1, code: 'BCS503', faculty: 'Dr. Durga Bhavani A', room: 'EAB-209' },
        { day: 4, start: 2, span: 1, code: 'BCS502', faculty: 'Dr. Koushik S', room: 'EAB-209' },
        { day: 4, start: 3, span: 1, code: 'BRMK507', faculty: 'Prof. Manjunath P V', room: 'EAB-209' },
        { day: 4, start: 4, span: 1, code: 'PLACEMENTS', room: 'EAB-209' },
        { day: 4, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Durga Bhavani A', room: 'EAB-209' },
        { day: 5, start: 1, span: 1, code: 'BCS501', faculty: 'Prof. Shweta V T', room: 'EAB-209' },
        { day: 5, start: 2, span: 1, code: 'BCS503', faculty: 'Dr. Durga Bhavani A', room: 'EAB-209' },
        { day: 5, start: 3, span: 1, code: 'BCS505B/E', faculty: 'Prof. Arnab P', room: 'EAB-209' },
        { day: 5, start: 4, span: 1, activity: 'LIBRARY', room: 'EAB-209' },
        { day: 5, start: 5, span: 2, code: 'BCS502L', faculty: 'Dr. Koushik S', room: 'Lab-2' },
        { day: 5, start: 7, span: 1, activity: 'SPORTS', room: 'EAB-209' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activity', room: 'EAB-209' },
        { day: 6, start: 3, span: 2, activity: 'IIC Activity', room: 'EAB-209' },
        { day: 6, start: 5, span: 3, activity: 'IIC Activity', room: 'EAB-209' },
      ],
    },
    {
      id: 'sec-cse-5n-5', division: 'N', subDivision: 'Division-5', classRoom: 'BSN-CR-101', classTeacher: 'Prof. Sowmya K',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Prof. Arnab P', room: 'BSN-CR-101' },
        { day: 1, start: 2, span: 1, code: 'BCS502', faculty: 'Dr. Geeta Patil', room: 'BSN-CR-101' },
        { day: 1, start: 3, span: 1, code: 'BCS503', faculty: 'Prof. Mamatha M', room: 'BSN-CR-101' },
        { day: 1, start: 4, span: 1, code: 'PLACEMENTS', room: 'BSN-CR-101' },
        { day: 1, start: 5, span: 2, code: 'BCSL504', faculty: 'Prof. Amulya P', room: 'Lab-1' },
        { day: 1, start: 7, span: 1, activity: 'SPORTS', room: 'BSN-CR-101' },
        { day: 2, start: 1, span: 1, code: 'BCS502', faculty: 'Dr. Geeta Patil', room: 'BSN-CR-101' },
        { day: 2, start: 2, span: 1, code: 'BCS503', faculty: 'Prof. Mamatha M', room: 'BSN-CR-101' },
        { day: 2, start: 3, span: 1, code: 'BCS501', faculty: 'Dr. Chandrashekar K T', room: 'BSN-CR-101' },
        { day: 2, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Prof. Arnab P', room: 'BSN-CR-101' },
        { day: 2, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Chandrashekar K T', room: 'BSN-CR-101' },
        { day: 3, start: 1, span: 1, code: 'BCS501', faculty: 'Dr. Chandrashekar K T', room: 'BSN-CR-101' },
        { day: 3, start: 2, span: 1, code: 'BCS503', faculty: 'Prof. Mamatha M', room: 'BSN-CR-101' },
        { day: 3, start: 3, span: 2, code: 'BCS502L', faculty: 'Dr. Geeta Patil', room: 'Lab-2' },
        { day: 3, start: 5, span: 1, activity: 'PROCTORING', faculty: 'Prof. Sowmya K', room: 'BSN-CR-101' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', room: 'BSN-CR-101' },
        { day: 4, start: 1, span: 1, code: 'BCS503', faculty: 'Prof. Mamatha M', room: 'BSN-CR-101' },
        { day: 4, start: 2, span: 1, code: 'BCS501', faculty: 'Dr. Chandrashekar K T', room: 'BSN-CR-101' },
        { day: 4, start: 3, span: 1, code: 'BRMK507', faculty: 'Prof. Nagasushma K', room: 'BSN-CR-101' },
        { day: 4, start: 4, span: 1, code: 'PLACEMENTS', room: 'BSN-CR-101' },
        { day: 4, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Chandrashekar K T', room: 'BSN-CR-101' },
        { day: 5, start: 1, span: 1, code: 'BRMK507', faculty: 'Prof. Nagasushma K', room: 'BSN-CR-101' },
        { day: 5, start: 2, span: 1, code: 'BCS502', faculty: 'Dr. Geeta Patil', room: 'BSN-CR-101' },
        { day: 5, start: 3, span: 1, code: 'BCS505B/E', faculty: 'Prof. Arnab P', room: 'BSN-CR-101' },
        { day: 5, start: 4, span: 1, activity: 'LIBRARY', room: 'BSN-CR-101' },
        { day: 5, start: 5, span: 2, code: 'BESK508', room: 'BSN-CR-101' },
        { day: 5, start: 7, span: 1, activity: 'SPORTS', room: 'BSN-CR-101' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activity', room: 'BSN-CR-101' },
        { day: 6, start: 3, span: 2, activity: 'IIC Activity', room: 'BSN-CR-101' },
        { day: 6, start: 5, span: 3, activity: 'IIC Activity', room: 'BSN-CR-101' },
      ],
    },
    {
      id: 'sec-cse-5o-5', division: 'O', subDivision: 'Division-5', classRoom: 'BSN-CR-102', classTeacher: 'Prof. Sonnegowda K',
      slots: [
        { day: 1, start: 1, span: 1, code: 'BCS505B/E', faculty: 'Prof. Arnab P', room: 'BSN-CR-102' },
        { day: 1, start: 2, span: 1, code: 'BCS503', faculty: 'Dr. Basavaraj G N', room: 'BSN-CR-102' },
        { day: 1, start: 3, span: 1, code: 'BCS502', faculty: 'Prof. Amulya P', room: 'BSN-CR-102' },
        { day: 1, start: 4, span: 1, code: 'BRMK507', faculty: 'Dr. Bhuvaneshwari C M', room: 'BSN-CR-102' },
        { day: 1, start: 5, span: 2, code: 'BESK508', room: 'BSN-CR-102' },
        { day: 1, start: 7, span: 1, activity: 'SPORTS', room: 'BSN-CR-102' },
        { day: 2, start: 1, span: 1, code: 'BCS501', faculty: 'Prof. Chandana D M', room: 'BSN-CR-102' },
        { day: 2, start: 2, span: 1, code: 'BCS502', faculty: 'Prof. Amulya P', room: 'BSN-CR-102' },
        { day: 2, start: 3, span: 1, code: 'BCS503', faculty: 'Dr. Basavaraj G N', room: 'BSN-CR-102' },
        { day: 2, start: 4, span: 1, code: 'BCS505B/E', faculty: 'Prof. Arnab P', room: 'BSN-CR-102' },
        { day: 2, start: 5, span: 2, code: 'BCSL504', faculty: 'Prof. Sowmya K', room: 'Lab-1' },
        { day: 2, start: 7, span: 1, activity: 'SPORTS', room: 'BSN-CR-102' },
        { day: 3, start: 1, span: 1, code: 'BRMK507', faculty: 'Dr. Bhuvaneshwari C M', room: 'BSN-CR-102' },
        { day: 3, start: 2, span: 1, code: 'BCS503', faculty: 'Dr. Basavaraj G N', room: 'BSN-CR-102' },
        { day: 3, start: 3, span: 1, code: 'BCS501', faculty: 'Prof. Chandana D M', room: 'BSN-CR-102' },
        { day: 3, start: 4, span: 1, code: 'PLACEMENTS', room: 'BSN-CR-102' },
        { day: 3, start: 5, span: 1, activity: 'PROCTORING', faculty: 'Prof. Sonnegowda K', room: 'BSN-CR-102' },
        { day: 3, start: 6, span: 2, code: 'BYOK509', room: 'BSN-CR-102' },
        { day: 4, start: 1, span: 1, code: 'BCS502', faculty: 'Prof. Amulya P', room: 'BSN-CR-102' },
        { day: 4, start: 2, span: 1, code: 'BCS501', faculty: 'Prof. Chandana D M', room: 'BSN-CR-102' },
        { day: 4, start: 3, span: 1, code: 'BCS503', faculty: 'Dr. Basavaraj G N', room: 'BSN-CR-102' },
        { day: 4, start: 4, span: 1, code: 'PLACEMENTS', room: 'BSN-CR-102' },
        { day: 4, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Koushik S', room: 'BSN-CR-102' },
        { day: 5, start: 1, span: 2, code: 'BCS502L', faculty: 'Prof. Amulya P', room: 'Lab-2' },
        { day: 5, start: 3, span: 1, code: 'BCS505B/E', faculty: 'Prof. Arnab P', room: 'BSN-CR-102' },
        { day: 5, start: 4, span: 1, activity: 'LIBRARY', room: 'BSN-CR-102' },
        { day: 5, start: 5, span: 3, code: 'BCS506', faculty: 'Dr. Koushik S', room: 'BSN-CR-102' },
        { day: 6, start: 1, span: 2, activity: 'IIC Activity', room: 'BSN-CR-102' },
        { day: 6, start: 3, span: 2, activity: 'IIC Activity', room: 'BSN-CR-102' },
        { day: 6, start: 5, span: 3, activity: 'IIC Activity', room: 'BSN-CR-102' },
      ],
    },
  ];

  // Clear old placeholder sections (3rd/7th sem) that aren't part of the 15 5th-sem CSE sections
  const validIds = sections.map((s) => s.id);
  await prisma.user.updateMany({ where: { sectionId: { notIn: validIds } }, data: { sectionId: 'sec-cse-5b-1' } });
  await prisma.chatChannel.deleteMany({ where: { sectionId: { notIn: validIds } } });
  await prisma.timetableChangeLog.deleteMany({ where: { timetableVersion: { sectionId: { notIn: validIds } } } });
  await prisma.timetableVersion.deleteMany({ where: { sectionId: { notIn: validIds } } });
  await prisma.section.deleteMany({ where: { id: { notIn: validIds } } });

  for (const sec of sections) {
    await prisma.section.upsert({
      where: { id: sec.id },
      update: {
        branch: 'CSE',
        semester: 5,
        division: sec.division,
        subDivision: sec.subDivision,
        classRoom: sec.classRoom,
        classTeacher: sec.classTeacher,
        termId,
      },
      create: {
        id: sec.id,
        branch: 'CSE',
        semester: 5,
        division: sec.division,
        subDivision: sec.subDivision,
        classRoom: sec.classRoom,
        classTeacher: sec.classTeacher,
        termId,
      },
    });

    const existingTv = await prisma.timetableVersion.findFirst({
      where: { sectionId: sec.id, versionNumber: 1 },
    });

    if (!existingTv) {
      const tv = await prisma.timetableVersion.create({
        data: {
          sectionId: sec.id,
          versionNumber: 1,
          status: 'PUBLISHED',
          effectiveDate: new Date('2026-08-28T00:00:00Z'),
          editorId,
        },
      });

      for (const s of sec.slots) {
        const subjectId = s.code ? subMap.get(s.code) || null : null;
        const facultyId = s.faculty ? facMap.get(s.faculty) || null : null;
        const roomId = s.room ? roomMap.get(s.room) || null : null;

        await prisma.timetableSlot.create({
          data: {
            timetableVersionId: tv.id,
            dayOfWeek: s.day,
            startPeriod: s.start,
            periodSpan: s.span,
            subjectId,
            activityName: s.activity || null,
            facultyId: s.batchSplit ? null : facultyId,
            roomId: s.batchSplit ? null : roomId,
            isBatchSplit: !!s.batchSplit,
            batches: s.batchSplit
              ? {
                  create: [
                    {
                      batchNumber: 1,
                      batchLabel: 'Batch 1',
                      roomId: roomMap.get(s.batchSplit.b1Room) || null,
                      faculty: {
                        create: s.batchSplit.b1Fac
                          .map((fn) => facMap.get(fn))
                          .filter((id): id is string => !!id)
                          .map((fId) => ({ facultyId: fId })),
                      },
                    },
                    {
                      batchNumber: 2,
                      batchLabel: 'Batch 2',
                      roomId: roomMap.get(s.batchSplit.b2Room) || null,
                      faculty: {
                        create: s.batchSplit.b2Fac
                          .map((fn) => facMap.get(fn))
                          .filter((id): id is string => !!id)
                          .map((fId) => ({ facultyId: fId })),
                      },
                    },
                  ],
                }
              : undefined,
          },
        });
      }

      await prisma.timetableChangeLog.create({
        data: {
          timetableVersionId: tv.id,
          changedById: editorId,
          changeSummary: `Seeded 5th ${sec.division} (${sec.subDivision}) from official 2026-27 ODD timetable PDF`,
          diffJson: { source: '15-section-pdf' },
        },
      });
    }
  }

  console.log('✅ All 15 CSE 5th-Sem sections (A through O) & timetables seeded');
}
