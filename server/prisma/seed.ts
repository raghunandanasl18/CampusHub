import { config } from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient, Role, SubjectType } from '@prisma/client';
import bcrypt from 'bcrypt';
import { createHash } from 'crypto';
import { seedAll15CseSections } from './seed15Sections.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(__dirname, '../../.env') });

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding CampusHub database...');

  // 1. Academic Term
  const term = await prisma.academicTerm.upsert({
    where: { id: 'term-2026-2027-odd' },
    update: {},
    create: {
      id: 'term-2026-2027-odd',
      name: '2026-2027 ODD',
      startDate: new Date('2026-08-01T00:00:00Z'),
      endDate: new Date('2027-01-31T23:59:59Z'),
      isCurrent: true,
    },
  });
  console.log('✅ AcademicTerm:', term.name);

  // 2. Period Definitions (including breaks)
  const periods = [
    { periodNumber: 1, label: 'I', startTime: '08:30', endTime: '09:25', isBreak: false, breakLabel: null, sortOrder: 1 },
    { periodNumber: 2, label: 'II', startTime: '09:25', endTime: '10:20', isBreak: false, breakLabel: null, sortOrder: 2 },
    { periodNumber: 101, label: 'Break', startTime: '10:20', endTime: '10:40', isBreak: true, breakLabel: 'Short Break', sortOrder: 3 },
    { periodNumber: 3, label: 'III', startTime: '10:40', endTime: '11:35', isBreak: false, breakLabel: null, sortOrder: 4 },
    { periodNumber: 4, label: 'IV', startTime: '11:35', endTime: '12:30', isBreak: false, breakLabel: null, sortOrder: 5 },
    { periodNumber: 102, label: 'Lunch', startTime: '12:30', endTime: '13:25', isBreak: true, breakLabel: 'Lunch Break', sortOrder: 6 },
    { periodNumber: 5, label: 'V', startTime: '13:25', endTime: '14:20', isBreak: false, breakLabel: null, sortOrder: 7 },
    { periodNumber: 6, label: 'VI', startTime: '14:20', endTime: '15:15', isBreak: false, breakLabel: null, sortOrder: 8 },
    { periodNumber: 7, label: 'VII', startTime: '15:15', endTime: '16:10', isBreak: false, breakLabel: null, sortOrder: 9 },
  ];

  for (const p of periods) {
    await prisma.periodDefinition.upsert({
      where: { periodNumber: p.periodNumber },
      update: p,
      create: p,
    });
  }
  console.log('✅ PeriodDefinitions seeded');

  // 3. 15 CSE Sections (5th B Division-1 is real data; 14 editable placeholders)
  const sectionsData = [
    { id: 'sec-cse-5b-1', branch: 'CSE', semester: 5, division: 'B', subDivision: 'Division-1', classRoom: 'Lab-CR-203', classTeacher: 'Mrs. Manjula S D' },
    { id: 'sec-cse-5a-1', branch: 'CSE', semester: 5, division: 'A', subDivision: 'Division-1', classRoom: 'CR-201', classTeacher: 'Dr. Ashwini N' },
    { id: 'sec-cse-5a-2', branch: 'CSE', semester: 5, division: 'A', subDivision: 'Division-2', classRoom: 'CR-202', classTeacher: 'Mrs. Gouthami CH' },
    { id: 'sec-cse-5b-2', branch: 'CSE', semester: 5, division: 'B', subDivision: 'Division-2', classRoom: 'CR-204', classTeacher: 'Mrs. Anusha K L' },
    { id: 'sec-cse-5c-1', branch: 'CSE', semester: 5, division: 'C', subDivision: 'Division-1', classRoom: 'CR-205', classTeacher: 'Dr. Bharathi R' },
    { id: 'sec-cse-3a-1', branch: 'CSE', semester: 3, division: 'A', subDivision: 'Division-1', classRoom: 'CR-101', classTeacher: 'Mr. Tejas C S' },
    { id: 'sec-cse-3a-2', branch: 'CSE', semester: 3, division: 'A', subDivision: 'Division-2', classRoom: 'CR-102', classTeacher: 'Mr. Beerappa' },
    { id: 'sec-cse-3b-1', branch: 'CSE', semester: 3, division: 'B', subDivision: 'Division-1', classRoom: 'CR-103', classTeacher: 'Mrs. Renita' },
    { id: 'sec-cse-3b-2', branch: 'CSE', semester: 3, division: 'B', subDivision: 'Division-2', classRoom: 'CR-104', classTeacher: 'Mr. Pavankumar Patil' },
    { id: 'sec-cse-3c-1', branch: 'CSE', semester: 3, division: 'C', subDivision: 'Division-1', classRoom: 'CR-105', classTeacher: 'Mrs. Kavya Gaur' },
    { id: 'sec-cse-7a-1', branch: 'CSE', semester: 7, division: 'A', subDivision: 'Division-1', classRoom: 'CR-301', classTeacher: 'Dr. Shankar R' },
    { id: 'sec-cse-7a-2', branch: 'CSE', semester: 7, division: 'A', subDivision: 'Division-2', classRoom: 'CR-302', classTeacher: 'Dr. Dhanalakshmi B K' },
    { id: 'sec-cse-7b-1', branch: 'CSE', semester: 7, division: 'B', subDivision: 'Division-1', classRoom: 'CR-303', classTeacher: 'Dr. Nagabhushan S' },
    { id: 'sec-cse-7b-2', branch: 'CSE', semester: 7, division: 'B', subDivision: 'Division-2', classRoom: 'CR-304', classTeacher: 'Mrs. Anusha N' },
    { id: 'sec-cse-7c-1', branch: 'CSE', semester: 7, division: 'C', subDivision: 'Division-1', classRoom: 'CR-305', classTeacher: 'Ms. Chaitanya V' },
  ];

  for (const s of sectionsData) {
    await prisma.section.upsert({
      where: { id: s.id },
      update: { ...s, termId: term.id },
      create: { ...s, termId: term.id },
    });
  }
  console.log('✅ 15 CSE Sections seeded');

  // 4. Demo Users (one per role)
  const usersData = [
    {
      email: 'admin@bmsit.ac.in',
      usn: null,
      name: 'System Admin',
      password: 'Admin@123',
      role: Role.ADMIN,
      sectionId: null,
    },
    {
      email: 'hod@bmsit.ac.in',
      usn: null,
      name: 'Dr. HOD CSE',
      password: 'Hod@123',
      role: Role.HOD,
      sectionId: null,
    },
    {
      email: 'committee@bmsit.ac.in',
      usn: null,
      name: 'Chief Timetable Officer',
      password: 'Committee@123',
      role: Role.TIMETABLE_COMMITTEE,
      sectionId: null,
    },
    {
      email: 'faculty@bmsit.ac.in',
      usn: null,
      name: 'Mrs. Anusha K L',
      password: 'Faculty@123',
      role: Role.FACULTY,
      sectionId: null,
    },
    {
      email: 'student@bmsit.ac.in',
      usn: '1BY24CS001',
      name: 'Aarav Patel (5B)',
      password: 'Student@123',
      role: Role.STUDENT,
      sectionId: 'sec-cse-5b-1',
    },
  ];

  // Remove legacy separate CR account if present
  const oldCr = await prisma.user.findUnique({ where: { email: 'cr@bmsit.ac.in' } });
  if (oldCr) {
    await prisma.chatMessage.deleteMany({ where: { senderId: oldCr.id } });
    await prisma.chatMember.deleteMany({ where: { userId: oldCr.id } });
    await prisma.user.delete({ where: { id: oldCr.id } });
  }

  for (const u of usersData) {
    const passwordHash = await bcrypt.hash(u.password, 12);
    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        usn: u.usn,
        role: u.role,
        sectionId: u.sectionId,
        passwordHash,
      },
      create: {
        email: u.email,
        usn: u.usn,
        name: u.name,
        passwordHash,
        role: u.role,
        department: 'CSE',
        sectionId: u.sectionId,
      },
    });
  }
  console.log('✅ Demo users seeded (all 6 roles)');

  // 5. Subjects for 5th Semester CSE (matching 5B PDF)
  const subjectsData = [
    { code: 'BCS501', name: 'Software Engineering and Project Management', shortName: 'SE', type: SubjectType.THEORY, periodsPerWeek: 3 },
    { code: 'BCS502', name: 'Computer Networks', shortName: 'CN', type: SubjectType.THEORY, periodsPerWeek: 3 },
    { code: 'BCS502L', name: 'Computer Networks Laboratory', shortName: 'CN LAB', type: SubjectType.LAB, periodsPerWeek: 2 },
    { code: 'BCS503', name: 'Theory of Computation', shortName: 'TOC', type: SubjectType.THEORY, periodsPerWeek: 4 },
    { code: 'BCSL504', name: 'Web Technology Laboratory', shortName: 'WEB LAB', type: SubjectType.LAB, periodsPerWeek: 2 },
    { code: 'BCS505B/E', name: 'Artificial Intelligence / Cybersecurity (PE-1)', shortName: 'PE-1', type: SubjectType.THEORY, periodsPerWeek: 3 },
    { code: 'BRMK507', name: 'Research Methodology and IPR', shortName: 'RMIPR', type: SubjectType.THEORY, periodsPerWeek: 2 },
    { code: 'BESK508', name: 'Environmental Studies (Projects)', shortName: 'EVS(PROJECTS)', type: SubjectType.PROJECT, periodsPerWeek: 1 },
    { code: 'BYOK509', name: 'Yoga (NCMC)', shortName: 'YOGA (NCMC)', type: SubjectType.ACTIVITY, periodsPerWeek: 2 },
    { code: 'BCS506', name: 'Mini Project', shortName: 'MINI PROJECT', type: SubjectType.PROJECT, periodsPerWeek: 3 },
    { code: 'PLACEMENTS', name: 'Placements & Training', shortName: 'PLACEMENTS', type: SubjectType.ACTIVITY, periodsPerWeek: 2 },
  ];

  for (const subj of subjectsData) {
    await prisma.subject.upsert({
      where: { code: subj.code },
      update: subj,
      create: subj,
    });
  }
  console.log('✅ Subjects seeded');

  // 6. Faculty Profiles (from 5B PDF)
  const facultyUser = await prisma.user.findFirst({ where: { role: Role.FACULTY } });
  const facultyList = [
    { name: 'Mrs. Anusha K L', email: 'anusha.kl@bmsit.ac.in', userId: facultyUser?.id || null, designation: 'Assistant Professor' },
    { name: 'Mrs. Gouthami CH', email: 'gouthami.ch@bmsit.ac.in', userId: null, designation: 'Assistant Professor' },
    { name: 'Dr. Ashwini N', email: 'ashwini.n@bmsit.ac.in', userId: null, designation: 'Associate Professor' },
    { name: 'Mrs. Renita', email: 'renita@bmsit.ac.in', userId: null, designation: 'Assistant Professor' },
    { name: 'Mr. Pavankumar Patil', email: 'pavankumar.p@bmsit.ac.in', userId: null, designation: 'Assistant Professor' },
    { name: 'Dr. Bharathi R', email: 'bharathi.r@bmsit.ac.in', userId: null, designation: 'Professor' },
    { name: 'Dr. Shankar R', email: 'shankar.r@bmsit.ac.in', userId: null, designation: 'Associate Professor' },
    { name: 'Dr. Dhanalakshmi B K', email: 'dhanalakshmi.bk@bmsit.ac.in', userId: null, designation: 'Associate Professor' },
    { name: 'Mrs. Kavya Gaur', email: 'kavya.gaur@bmsit.ac.in', userId: null, designation: 'Assistant Professor' },
    { name: 'Dr. Nagabhushan S', email: 'nagabhushan.s@bmsit.ac.in', userId: null, designation: 'Professor' },
    { name: 'Mr. Tejas C S', email: 'tejas.cs@bmsit.ac.in', userId: null, designation: 'Assistant Professor' },
    { name: 'Mr. Beerappa', email: 'beerappa@bmsit.ac.in', userId: null, designation: 'Assistant Professor' },
    { name: 'Mrs. Anusha N', email: 'anusha.n@bmsit.ac.in', userId: null, designation: 'Assistant Professor' },
    { name: 'Dr. Aruna N', email: 'aruna.n@bmsit.ac.in', userId: null, designation: 'Associate Professor' },
    { name: 'Ms. Chaitanya V', email: 'chaitanya.v@bmsit.ac.in', userId: null, designation: 'Assistant Professor' },
    { name: 'Mr. Jagadish P', email: 'jagadish.p@bmsit.ac.in', userId: null, designation: 'Assistant Professor' },
    { name: 'Mrs. Manjula S D', email: 'manjula.sd@bmsit.ac.in', userId: null, designation: 'Assistant Professor' },
  ];

  for (const f of facultyList) {
    await prisma.facultyProfile.upsert({
      where: { email: f.email },
      update: { name: f.name, designation: f.designation, userId: f.userId },
      create: { ...f, department: 'CSE', maxWeeklyLoad: 18 },
    });
  }
  console.log('✅ Faculty profiles seeded');

  // 7. Rooms
  const roomsData = [
    { roomNumber: 'Lab-CR-203', name: 'Classroom / Lab CR-203', type: 'CLASSROOM', capacity: 70 },
    { roomNumber: 'Lab-1', name: 'Computer Networks Lab (Lab-1)', type: 'LAB', capacity: 35 },
    { roomNumber: 'Lab-2', name: 'Web Technology Lab (Lab-2)', type: 'LAB', capacity: 35 },
    { roomNumber: 'CR-201', name: 'Classroom 201', type: 'CLASSROOM', capacity: 70 },
    { roomNumber: 'CR-202', name: 'Classroom 202', type: 'CLASSROOM', capacity: 70 },
    { roomNumber: 'CR-204', name: 'Classroom 204', type: 'CLASSROOM', capacity: 70 },
    { roomNumber: 'CR-205', name: 'Classroom 205', type: 'CLASSROOM', capacity: 70 },
    { roomNumber: 'Seminar-Hall', name: 'CSE Seminar Hall', type: 'AUDITORIUM', capacity: 150 },
  ];

  for (const r of roomsData) {
    await prisma.room.upsert({
      where: { roomNumber: r.roomNumber },
      update: r,
      create: r,
    });
  }
  console.log('✅ Rooms seeded');

  // 8. Seed all 15 CSE 5th Semester Sections & Timetables from the 15-page PDF
  const committeeUser = await prisma.user.findUnique({ where: { email: 'committee@bmsit.ac.in' } });
  if (committeeUser) {
    await seedAll15CseSections(prisma, term.id, committeeUser.id);
  }

  // 9. Seed default Chat Channels for 5th B & Subjects
  const existingChannels = await prisma.chatChannel.count();
  if (existingChannels === 0) {
    const subjects = await prisma.subject.findMany({
      where: { code: { in: ['BCS501', 'BCS502', 'BCS503', 'BCSL504', 'BRMK507'] } },
    });

    const generalCh = await prisma.chatChannel.create({
      data: { name: '5th-B-General', type: 'SECTION_GENERAL', sectionId: 'sec-cse-5b-1' },
    });
    const announceCh = await prisma.chatChannel.create({
      data: { name: '5th-B-Announcements', type: 'SECTION_ANNOUNCEMENTS', sectionId: 'sec-cse-5b-1' },
    });

    for (const s of subjects) {
      await prisma.chatChannel.create({
        data: { name: `${s.shortName} (${s.code}) Notes`, type: 'SUBJECT_NOTES', subjectId: s.id, sectionId: 'sec-cse-5b-1' },
      });
    }

    const msgAuthor = await prisma.user.findFirst({ where: { role: Role.FACULTY } });
    const allUsers = await prisma.user.findMany();
    const allChs = await prisma.chatChannel.findMany();
    for (const ch of allChs) {
      for (const u of allUsers) {
        await prisma.chatMember.create({ data: { channelId: ch.id, userId: u.id } });
      }
    }

    if (msgAuthor) {
      await prisma.chatMessage.create({
        data: {
          channelId: announceCh.id,
          senderId: msgAuthor.id,
          content: 'Welcome to CampusHub! 5th Sem B Division-1 timetable (w.e.f. 28-08-2026) is now live.',
          isPinned: true,
        },
      });
      await prisma.chatMessage.create({
        data: {
          channelId: generalCh.id,
          senderId: msgAuthor.id,
          content: 'Hey everyone, please check the subject channels for lab manuals and lecture notes!',
        },
      });
    }
    console.log('✅ Default Chat Channels & welcome messages seeded');
  }

  // 10. Seed Demo Suggestions
  const existingSuggestions = await prisma.suggestion.count();
  if (existingSuggestions === 0) {
    const student = await prisma.user.findUnique({ where: { email: 'student@bmsit.ac.in' } });
    if (student) {
      await prisma.suggestion.create({
        data: {
          category: 'Labs',
          title: 'Extend Web Tech Lab hours before internals',
          description: 'Having Lab-2 open until 5:30 PM during internal assessment weeks would help teams finish mini-project demos.',
          isAnonymous: false,
          authorId: student.id,
          status: 'UNDER_REVIEW',
          staffReply: 'Discussing with lab instructors and HOD for extended evening slots.',
          repliedAt: new Date(),
        },
      });
      await prisma.suggestion.create({
        data: {
          category: 'Campus',
          title: 'Add more power sockets in Library 2nd floor',
          description: 'Several desks near the reference section lack charging ports for laptops.',
          isAnonymous: true,
          authorId: null,
          status: 'ACCEPTED',
          staffReply: 'Forwarded to Campus Maintenance; installation scheduled next month.',
          repliedAt: new Date(),
        },
      });
    }
    console.log('✅ Demo suggestions seeded');
  }

  // 11. Seed Demo Complaints for HOD review
  const existingComplaints = await prisma.complaint.count();
  if (existingComplaints === 0) {
    const student = await prisma.user.findUnique({ where: { email: 'student@bmsit.ac.in' } });
    await prisma.complaint.create({
      data: {
        trackingCodeHash: createHash('sha256').update('BMSIT-DEMO-1001').digest('hex'),
        category: 'FACILITY',
        severity: 'MEDIUM',
        title: 'Projector flickering in Lab-CR-203',
        description: 'The overhead projector in Lab-CR-203 intermittently shuts off during afternoon sessions.',
        isAnonymous: true,
        authorId: null,
        status: 'RECEIVED',
      },
    });
    if (student) {
      await prisma.complaint.create({
        data: {
          trackingCodeHash: createHash('sha256').update('BMSIT-DEMO-1002').digest('hex'),
          category: 'ACADEMIC',
          severity: 'LOW',
          title: 'Request extra CN Lab practice slot before internals',
          description: 'Could we get an extra 2-hour open lab slot in LB-511A before the practical internal exam?',
          isAnonymous: false,
          authorId: student.id,
          status: 'IN_REVIEW',
        },
      });
    }
    console.log('✅ Demo complaints seeded');
  }

  console.log('🎉 Database seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
