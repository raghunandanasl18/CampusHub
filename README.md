# 🎓 CampusHub — BMSIT&M

> **One unified, localhost-first campus platform for BMS Institute of Technology & Management (BMSIT&M), Bengaluru — Department of Computer Science & Engineering.**
> Built to replace fragmented WhatsApp groups, static PDF timetables, and scattered complaint channels for Students, Faculty, the Timetable Committee, and the HOD.

---

## ✨ Key Features & Portals

### 📅 1. Timetable Studio (`TIMETABLE_COMMITTEE` & `ADMIN`)
- **All 15 CSE 5th-Sem Sections Seeded (A – O across Divisions 1–5)** directly from official 2026–2027 ODD timetables (`w.e.f. 28-08-2026`).
- **Drag-and-Drop Grid Editor** (`@dnd-kit/core`) with multi-period spans (Labs, Mini Project, Yoga, Placements, IIC/Departmental Activities) and **batch-split labs** (Batch 1 / Batch 2 with distinct faculty & lab rooms).
- **Pure Conflict Detection Engine** (`conflictEngine.ts`): checks **across all 15 sections** for faculty double-booking, room double-booking, internal overlaps, and weekly faculty overload — **blocking publishing** with inline red alerts naming the clashing section.
- **Draft & Publish Versioning**: Tracks `w.e.f.` effective date, editor, timestamp, and full change log; publishing sends instant **Socket.IO** & in-app notifications.
- **Official Landscape PDF Export** (`pdfmake`): Matches BMSIT&M's official layout with header block, section metadata, merged-period grid, subject-faculty legend, and 6-role signature row.
- **Derived Views**: Auto-generated **Faculty Schedule** (weekly load across sections) and **Room Occupancy** views, plus Master Data CRUD (Subjects, Faculty, Rooms, Sections, Period Timings).

### 🌅 2. Role-Tailored Dashboards
- **🎓 Student Dashboard**: Shows **Current Period** and **Next Upcoming Period** with Subject + Code, **Teacher Name**, and **Classroom**, plus today's full schedule, latest announcements, unread chats, and real-time notifications.
- **👩‍🏫 Faculty Dashboard**: Shows **Current Lecture** and **Next Upcoming Lecture** with **Class & Section** (e.g., `CSE 5th 'B' Division-1`), **Subject**, and **Room**, plus today's teaching timeline.
- **🗂️ Timetable Committee Portal**: Focused exclusively on timetable preparation — shows pending/draft vs. published status across all 15 CSE sections with direct links to Timetable Studio (no chat/complaints clutter).
- **🏛️ HOD Oversight Dashboard**: Displays all received **Complaints** and **Suggestions** directly on the dashboard for rapid review and resolution.

### 💬 3. Real-Time Chat & Secure File Sharing (`STUDENT`, `FACULTY`, `ADMIN`)
- **Channels**: Section General, Section Announcements (Faculty/Committee/Admin post-only), Subject Notes channels, and **1:1 Direct Messages**.
- **Real-Time Socket.IO**: Live message streaming, typing indicators, reply-to, pinned messages, message reporting, and moderator deletion.
- **Secure File Sharing**:
  - Attach via button, drag-and-drop, or clipboard paste (up to **5 files/message**, **25 MB/file**).
  - **Server-side Magic Byte Validation** (PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, JPG/PNG/WEBP — rejects executables, scripts, and archives).
  - Stored with random UUID filenames on local disk (`./uploads/`) and served **only** through authenticated membership-checked routes with `X-Content-Type-Options: nosniff`.
  - **In-App Previews**: Image lightbox, in-app PDF viewer, and searchable **Files** tab per channel.

### 💡 4. Suggestion Box
- Submit campus or academic ideas (named or anonymous), **upvote** ideas, and sort by **Top** or **Recent**.
- Staff (`FACULTY`, `HOD`, `ADMIN`) can update statuses (`NEW`, `UNDER_REVIEW`, `ACCEPTED`, `DONE`, `DECLINED`) and post official public replies.

### 🛡️ 5. Complaints & Reports (with True Cryptographic Anonymity)
- **Smart Routing**: Students can address complaints to either **HOD** or **Faculty / Teacher** (including a specific faculty member) so teachers can resolve classroom/lab issues directly.
- **Document & Photo Attachments**: Upload up to 5 supporting files/photos (magic-byte validated, access-controlled).
- **Zero-Trace Anonymity**:
  - Requires login to prevent spam, but anonymous submissions store **no `authorId` (`NULL`)**, **no IP**, and **no User-Agent**.
  - Rate-limited via an in-memory **daily rotating HMAC** (`HMAC_SHA256(userId, dailySalt)`).
  - Returns a **one-time tracking code** (e.g. `BMSIT-A1B2-C3D4`) while storing only its `SHA-256` hash — allowing anonymous status tracking and two-way replies.
- **Helpline Notice**: Displays BMSIT&M Anti-Ragging cell & 24×7 Women Helpline (`080-26146852`) info.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, shadcn/ui (Radix), TanStack Query, Zustand, dnd-kit, React Router, Lucide Icons |
| **Backend** | Node 20 / Bun, Express, TypeScript, Socket.IO, Zod, JWT (`httpOnly` cookie), bcrypt, Multer, pdfmake, Helmet, express-rate-limit |
| **Database** | PostgreSQL + Prisma ORM (migrations & idempotent seed) |
| **Testing** | Vitest + Supertest |

---

## 🚀 Quick Start (Standard Docker + Node/npm)

### 1. Configure Environment Variables
```bash
cp .env.example .env
```
Update `JWT_SECRET` in `.env` if desired. Default `DATABASE_URL` matches `docker-compose.yml` (`localhost:5432`).

### 2. Start PostgreSQL
```bash
docker compose up -d
```

### 3. Install Dependencies
```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 4. Run Database Migrations & Seed
```bash
cd server
npx prisma generate
npx prisma migrate dev
npx prisma db seed
cd ..
```

### 5. Start Development Servers
```bash
npm run dev
```
- 🌐 **Frontend**: http://localhost:5173
- ⚙️ **Backend API**: http://localhost:3001 (Health check: http://localhost:3001/api/health)

---

## ⚡ Alternative Local Setup (PostgreSQL + Bun)
If running without Docker (using a local PostgreSQL instance and `bun`):
```bash
# Install dependencies
bun install && bun install --cwd server && bun install --cwd client

# Run migrations & seed (ensure DATABASE_URL in .env points to your Postgres port)
cd server && bunx prisma generate && bunx prisma migrate dev && bunx prisma db seed && cd ..

# Start backend & frontend in separate terminals
cd server && bunx tsx watch src/server.ts
cd client && bunx vite --host 127.0.0.1 --port 5173
```

---

## 🔑 Demo Accounts (Seeded)

Login works with **Email** or **USN** (case-insensitive) + **Password**:

| Role | Email | USN | Password |
| :--- | :--- | :--- | :--- |
| **🎓 Student (5th B)** | `student@bmsit.ac.in` | `1BY24CS001` | `Student@123` |
| **👩‍🏫 Faculty (Mrs. Anusha K L)** | `faculty@bmsit.ac.in` | — | `Faculty@123` |
| **🗂️ Timetable Committee** | `committee@bmsit.ac.in` | — | `Committee@123` |
| **🏛️ HOD (CSE)** | `hod@bmsit.ac.in` | — | `Hod@123` |
| **⚙️ Admin** | `admin@bmsit.ac.in` | — | `Admin@123` |

---

## 🗄️ Opening & Inspecting the PostgreSQL Database

- **Visual UI (Prisma Studio)**:
  ```bash
  cd server && bunx prisma studio
  ```
  Opens at `http://localhost:5555`.
- **CLI (`psql`)**:
  ```bash
  psql -h localhost -p 5432 -U campushub -d campushub
  ```
  *(Use `-p 5433` if using the local non-Docker cluster in `.env`.)*
- **DBeaver / pgAdmin**: Connect with user `campushub`, password `campushub_dev_pass`, database `campushub`.

---

## 🧪 Running Tests & Typechecks

```bash
# Server unit & integration tests (Vitest + Supertest)
cd server && bunx vitest run

# TypeScript checks & production build
cd server && bunx tsc --noEmit
cd client && bunx tsc -b && bunx vite build
```

---

## 📁 Monorepo Structure

```text
├── docker-compose.yml        # PostgreSQL 16 service
├── .env.example              # Environment template
├── package.json              # Root scripts (dev, build, test)
├── uploads/                  # Local UUID-named file storage (gitignored)
├── client/                   # React 18 + Vite + Tailwind + shadcn/ui
│   └── src/
│       ├── assets/           # Official BMSIT&M SVG logo
│       ├── components/       # Layout shell, auth guards, UI primitives
│       ├── lib/              # Axios client, Socket.IO client, utils
│       ├── pages/            # Dashboard, Timetable, Chat, Suggestions, Complaints, Login
│       └── stores/           # Zustand auth & theme (dark mode) stores
└── server/                   # Express + Socket.IO + Prisma + Zod
    ├── prisma/
    │   ├── schema.prisma     # Full relational schema
    │   ├── seed.ts           # Users, periods, channels, suggestions, complaints
    │   └── seed15Sections.ts # All 15 CSE 5th-sem sections (A–O) from official PDFs
    └── src/
        ├── config/           # Environment config
        ├── middleware/       # JWT httpOnly auth, RBAC, error handler
        └── modules/          # auth, timetable (+ conflictEngine & pdfExporter), today, chat, suggestions, complaints
```

---

*BMS Institute of Technology & Management, Doddaballapur Main Road, Avalahalli, Yelahanka, Bengaluru - 560119*
