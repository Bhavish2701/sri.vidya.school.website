# Sri Vidya E.M High School — Complete Website & Unified ERP User Guide

Welcome to the rebuilt **Sri Vidya E.M High School** web application and unified school ERP (`Vidyathe Vijayam`, Est. 2017, Pendurthi, Visakhapatnam).

Everything now runs on a single unified React + Vite + Tailwind CSS application (**AtoZenius Editorial Minimalist System**) served cleanly by the Node.js + Express backend (`server.js`). Both **desktop monitors** and **mobile / PWA screens** share the same clean design tokens, crisp Poppins typography, custom bottom-sheet/popover controls, and real-time MongoDB API integration.

---

## 1. Site & Portal Navigation Flow

```mermaid
flowchart LR
  Public["Public Website (/)"] -->|"4 Top Links + More"| SubPages["/academics, /admissions, /about, /gallery, /appointments, /contact"]
  Public -->|"Sign In or /portals"| Login["Unified SSO (/login)"]
  Login -->|"Principal / Vice Principal / Office"| Management["Administration Portal (/management)"]
  Login -->|"Teacher / Faculty"| Teacher["Faculty Portal (/teacher)"]
  Login -->|"Student"| Student["Student Portal (/student)"]
  Login -->|"Parent / Guardian"| Parent["Parent Portal (/parent)"]
  Login -->|"Super Admin"| Platform["Platform Admin (/platform-admin)"]
```

---

## 2. Public Website Walkthrough (8 Dedicated Pages)

Instead of cramming every section onto one long scrolling page, the top navigation bar links to **8 dedicated pages** wrapped in a shared header and Obsidian architectural footer ([PublicLayout.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/components/PublicLayout.jsx)).

### Header Controls
- **Primary Links (4)**: `Overview` (`/`), `Academics` (`/academics`), `Admissions` (`/admissions`), and `Portals` (`/portals`).
- **`More` Dropdown**: Opens a compact hairline menu containing `About Us` (`/about`), `Gallery` (`/gallery`), `Appointments` (`/appointments`), and `Contact & Map` (`/contact`).
- **Globe Chip (`EN`)**: Compact language switcher (`English EN`, `తెలుగు TE`, `हिन्दी HI`).
- **`Sign In` Pill**: Opens `/login`.
- **Mobile Drawer**: On phones/tablets (`< 1024px`), tapping the menu button opens a full-screen numbered (`01` to `08`) drawer with quick access to all 8 pages and **Sign In to Portal**.

---

### Page-by-Page Breakdown

1. **`/` — Overview ([HomePage.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/public/HomePage.jsx))**
   - **Full-Viewport Open Hero**: Clean `#FDFBF7` canvas featuring the Admissions `2026–27` status pill, two-line display headline (*“Quiet discipline. Bright academic clarity.”*), primary actions (**Apply for Admission** and **Unified ERP Sign In**), and a 4-column school info bar (**Vidyathe Vijayam**, **AP SSC (BSEAP)**, **Pendurthi, Visakhapatnam**, **+91 93985 78584**).
   - **School Benchmarks**: Highlight card (`Smt. Gorle Varalakshmi` & `Sri Navva Anand`) paired with 4 key metrics (`100%` SSC First Class Pass Rate, `15:1` Student-Mentor Ratio, `35+` Qualified Faculty Target, `1200+` Alumni).
   - **4 Learning Stages Preview**, **Admissions 2026–27 Banner**, and **Role Portals Cards**.

2. **`/academics` — Academic Programs ([AcademicsPage.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/public/AcademicsPage.jsx))**
   Switch cleanly across 4 tabs:
   - **Classes Offered**: `Pre-Primary` (`Nursery, LKG & UKG`), `Primary` (`Class 1 to Class 5`), `Middle School` (`Class 6 to Class 8`), and `Secondary AP SSC` (`Class 9 & Class 10`).
   - **Curriculum (BSEAP)**: First Language Telugu, Second Language Hindi, Third Language English, Mathematics & Vedic Math, General Science, and Social Studies.
   - **Teaching Approach**: 4 pedagogical pillars (`15:1` Mentorship, Concept Mastery, Digital & Visual Learning, Continuous CCE Evaluation `FA1–FA4 / SA1–SA2`).
   - **Academic Calendar 2026–27**: Month-by-month academic & examination milestones from June 2026 reopening to March–April 2027 SSC Board Finals.

3. **`/admissions` — Admissions Desk ([AdmissionsPage.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/public/AdmissionsPage.jsx))**
   Switch cleanly across 5 tabs:
   - **Admission Process**: 4-step workflow plus direct campus walk-in details (`+91 93985 78584`, `81066 36230`, `99664 22096`).
   - **Eligibility Matrix**: Age requirements (as of 31st May) from Nursery (`2.5–3.5 yrs`) through Class 10.
   - **Required Documents**: Checklist (Birth Certificate, Aadhaar Cards, Original TC for Classes 2–10, Previous Marksheet, Passport Photos, Community/Income Certificate).
   - **Online Enquiry Form**: Interactive admission submission (`POST /api/v1/admissions/apply`) returning an official Application Reference Number (e.g., `SV2026...`).
   - **Track Status**: Look up submitted applications live (`GET /api/v1/admissions/status`) using Application Number and Registered Mobile Number.

4. **`/portals` — Unified Portals Directory ([PortalsPage.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/public/PortalsPage.jsx))**
   Role guide explaining Unified SSO access and linking directly to each portal login.

5. **`/about` — About Sri Vidya ([AboutPage.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/public/AboutPage.jsx))**
   - **School Profile**: Official AP Recognition Code (`AP-EDS-2017-SVEMHS`), English medium heritage, and benchmarks.
   - **Leadership Desk**: Interactive switcher between **Principal Smt. Gorle Varalakshmi** (`8106636230`) and **Vice Principal Sri Navva Anand, HOD Mathematics** (`9966422096`) with messages, qualifications, and **Book Meeting** shortcut.
   - **Vision & Mission** and **Infrastructure & Labs** (Smart Classrooms, Science & STEM Lab, Sports Arena, Safe CCTV & RO Water Campus).

6. **`/gallery` — Campus Gallery ([GalleryPage.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/public/GalleryPage.jsx))**
   Category filters (`All Photos`, `Campus & Labs`, `Events & Sports`, `Cultural`) with click-to-enlarge modal/bottom-sheet lightbox.

7. **`/appointments` — Campus Appointments ([AppointmentsPage.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/public/AppointmentsPage.jsx))**
   Displays visiting hours for the Principal, Vice Principal, and Admissions Officer alongside a **Request Campus Meeting Pass** form that issues an instant confirmation pass code.

8. **`/contact` — Contact & Campus Map ([ContactPage.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/public/ContactPage.jsx))**
   Pendurthi campus address (`Near Sai Nagar, Chinnamushidiwada, Pendurthi – 531173`), quick contact form, Google Maps embed pinned at coordinates `17.819940, 83.203886` with driving directions, and School Bus Fleet routes.

---

## 3. Unified SSO Login (`/login`)

Implemented in [LoginPage.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/LoginPage.jsx):

- **Employees (Principal, Vice Principal, Office Staff, Teachers)**:
  - **Username**: Assigned **Employee ID** (e.g., `SV-EXEC-001`, `SV-TEA-001`).
  - **Initial Password**: `Srividya@2026`.
  - After signing in, any staff member can change their password at any time via the **Password** button in the topbar or Settings/Profile module.
- **Students & Parents**: Sign in with assigned admission/parent credentials to launch `/student` or `/parent`.
- **Automatic Routing**: On authentication, `resolveHomeRouteForRole(user.role)` sends each user directly to their authorized workspace and restricts access to unauthorized routes.

---

## 4. Administration / Principal Portal (`/management`)

Built in [ManagementPortal.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/ManagementPortal.jsx), [ManagementOperationsViews.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/components/management/ManagementOperationsViews.jsx), and [StudentDossierModal.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/components/management/StudentDossierModal.jsx).

All **18 modules** are accessible from the desktop left sidebar or the mobile drawer:

| # | Module | Key Capabilities |
|---|---|---|
| 01 | **Dashboard Overview** | Obsidian executive welcome card, live IST campus clock, live counts (Students, Faculty, Classes, Admissions), and honest **Faculty & Syllabus Truth Check** (shows `0% Not Punched` / `Unassigned` rather than placeholder numbers). |
| 02 | **Students & Admissions** | Search by name or Admission No, filter by numeric Class (`Nursery` to `Class 10`) & Section, **Enroll Student**, and open any student's **14-Tab Student Dossier** (*Overview, Personal, Parents, Admission, Enrolment, Documents, Attendance, Performance, Results, Fees, Transport, Discipline, Communication, TC & Audit*) + **4-Step Transfer Certificate (TC) Issuance**. |
| 03 | **Faculty & Staff** | Live staff directory showing Employee IDs, assigned subjects, Class Teacher status, and authentic syllabus progress. Includes **Add Faculty Member** modal (creates login with Employee ID + `Srividya@2026` default password). |
| 04 | **Classes & Syllabus** | Lists every active class numerically (`Class 10`, `Class 9`, ..., `Nursery`, `LKG`, `UKG`). Includes **Add Class / Section** and a **Delete** button (trash icon) to remove unnecessary sections such as extra Section B/C entries. |
| 05 | **Attendance Analytics** | Class + Section attendance sheet (`PRESENT`, `ABSENT`, `LEAVE`) with save control. |
| 06 | **Timetable Builder** | Filter master timetable across all school classes and add period slots (Day, Period, Subject, Faculty). |
| 07 | **Examinations & Marks** | Create exam cycles (e.g. `FA-1`, `SA-1`), view cycles, and **Publish** approved results. |
| 08 | **Discipline & Merits** | Log student conduct/merit entries and inspect campus records. |
| 09 | **Leave Approvals** | Review faculty leave applications and **Approve** or **Reject** requests. |
| 10 | **Fees & Receipts** | Record fee payments (`CASH`, `UPI`, `BANK_TRANSFER`) and inspect pending student fee balances. |
| 11 | **Appointments Desk** | Inspect incoming visitor appointments and admission enquiry statuses. |
| 12 | **Communication** | Publish official campus circulars across school portals. |
| 13 | **Campus Events** | Add or delete upcoming school events and celebrations. |
| 14 | **Transport & Fleet** | View active Pendurthi, Sujathanagar, Vepagunta, and Kothavalasa Road bus routes. |
| 15 | **Inventory & Assets** | Track Smart Classrooms, STEM Lab workstations, and RO Water infrastructure. |
| 16 | **Reports & Exports** | Print Executive Summaries or jump to Certificate generators (`/tc`, `/merit-certificate`). |
| 17 | **Executive Tasks** | Interactive action checklist for Principal/Office reminders. |
| 18 | **Settings & Security** | View active `2026–2027` session and update Executive password. |

---

## 5. Faculty / Teacher Portal (`/teacher`)

Built in [TeacherPortal.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/TeacherPortal.jsx) with **12 faculty modules**:

- **Dashboard Overview**: Shows Faculty Employee ID, authorized class scope, and quick-action buttons (`Mark Attendance`, `Create Assignment`).
- **My Allocated Classes** (with working top tabs & row buttons):
  - **Allocated Classes Table**: Shows only classes assigned to the logged-in teacher, tagged cleanly as `Class Teacher (Lead)` or `Subject Teacher`.
  - **View Roster** & **Student Profiles** tabs: Both work directly on-page (and via sidebar) to load the class roster; clicking **Open Profile** opens the **6-Tab Student Profile Modal** (*Overview, Attendance, Progress, Assignments, Results, Remarks*).
- **Class Attendance (Strict Governance)**:
  - Only classes where the teacher holds `Class Teacher` authority are unlocked for marking attendance.
  - Pure `Subject Teachers` see a clear lock banner confirming attendance is restricted to the designated Class Teacher.
- **Syllabus Progress**: Punch chapter completion percentages for assigned subjects so Administration sees authentic progress.
- **Homework & Assignments**, **Marks Entry Desk**, **My Timetable** (teacher-scoped slots), **PTM & Appointments**, **Class Circulars**, **My Leave Requests**, **Tasks & Deadlines**, and **Faculty Profile / Password Change**.

---

## 6. Student, Parent & Platform Admin Portals

Implemented in [RoleDeskPortal.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/pages/RoleDeskPortal.jsx):

- **Student Portal (`/student`)**: Dashboard, Class Timetable, Attendance Log, Homework Submissions & Study Materials, Published Exam Results, Notices & Bus Routes, and Help Support Desk + Password update.
- **Parent Portal (`/parent`)**: Ward Selector dropdown (if multiple children are enrolled), Family Overview, Ward Attendance, Exam Performance, Fee Ledger & Printable Statements, School Circulars, and Account Security.
- **Platform Admin Portal (`/platform-admin`)**: Multi-tenant Institutions management (+ Provision Tenant), Platform User Directory, Security & Audit Trail, and Database Backups & Health telemetry.

---

## 7. Mobile App & Responsive Behavior

- **Numbered Editorial Drawer**: On mobile screens, the hamburger menu opens [MobileDrawer.jsx](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/web-app/src/components/MobileDrawer.jsx), listing every page or portal module with `01`, `02`, `03` indexes, active highlight pill, and a sticky bottom Sign In / Sign Out action.
- **Bottom Sheet Dropdowns**: Every selector (`MinimalSelect.jsx`) opens as a smooth touch-friendly **Bottom Sheet** on mobile viewports (`< 640px`) and a crisp floating **Popover** on desktop (`>= 640px`) — zero awkward native browser `<select>` popups.
- **PWA Ready**: Includes [manifest.json](file:///c:/Users/yandr/OneDrive/Documents/Desktop/School-Website-1-main/frontend/manifest.json) and service worker registration so mobile browsers can install the site to the Home Screen as an app.

---

## 8. Running & Rebuilding Locally

1. **Rebuild Frontend UI** (after any edit inside `web-app/`):
   ```powershell
   npm run build --prefix web-app
   ```
2. **Start Full-Stack Express + ERP Server**:
   ```powershell
   node server.js
   ```
3. **Access Locally**: Open `http://localhost:5000/` in your browser (`5000` is the default `PORT`, configurable via `.env`). Note that live login, student/teacher records, attendance, and fees require an active MongoDB connection configured in your environment.
