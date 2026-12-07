# EGSA Space Academy — Real Database Test Accounts

**Unified Login URL:** `http://localhost:3000/login`  
**Backend API Gateway:** `http://localhost:5500`  
**Generated:** 2026-12-03

---

## Database & Collection Mapping

- **Student Accounts:**
  - Primary Database / Collections: `egsa_academy.users`, `egsa_academy.studentprofiles`
  - Admin Mirror Collections: `esa_academy.users`, `esa_academy.studentprofiles`
  - Authentication Endpoint: `POST /api/auth/login`
- **Instructor Accounts:**
  - Admin Provisioning Collections: `esa_academy.users`, `esa_academy.instructorprofiles`
  - Instructor Portal Collections: `egsa_instructor.users`, `egsa_instructor.courses`, `egsa_instructor.cohorts`
  - Authentication Endpoint: `POST /api/v1/auth/login`

---

## STUDENT ACCOUNTS (5 Accounts)

All 5 student accounts are registered with `role: "student"`, `division: "UNIVERSITY"`, verified email status, complete `StudentProfile` records (`profileCompleted: true`), and verified access to `/api/dashboard` and `/api/courses`.

| # | Full Name | Email | Password | Role | Account Creation Status | Login Verification Status |
|---|-----------|-------|----------|------|------------------------|---------------------------|
| 1 | Nourhan Tarek Mansour | `nourhan.mansour@egsa-test.org` | `Nourhan#Space2026!` | `student` | Created (HTTP 201, synced to Admin DB) | Verified (HTTP 200 via `/api/auth/login`, Dashboard 200) |
| 2 | Omar Sherif Abdelrahman | `omar.abdelrahman@egsa-test.org` | `Omar#Space2026!` | `student` | Created (HTTP 201, synced to Admin DB) | Verified (HTTP 200 via `/api/auth/login`, Dashboard 200) |
| 3 | Salma Hesham El-Sayed | `salma.elsayed@egsa-test.org` | `Salma#Space2026!` | `student` | Created (HTTP 201, synced to Admin DB) | Verified (HTTP 200 via `/api/auth/login`, Dashboard 200) |
| 4 | Youssef Adel Ibrahim | `youssef.ibrahim@egsa-test.org` | `Youssef#Space2026!` | `student` | Created (HTTP 201, synced to Admin DB) | Verified (HTTP 200 via `/api/auth/login`, Dashboard 200) |
| 5 | Mariam Khaled Nassar | `mariam.nassar@egsa-test.org` | `Mariam#Space2026!` | `student` | Created (HTTP 201, synced to Admin DB) | Verified (HTTP 200 via `/api/auth/login`, Dashboard 200) |

### Student Profile Details

1. **Nourhan Tarek Mansour** — Phone: `01023456701` | National ID: `30201150101121` | Cairo University, Faculty of Engineering (Aerospace Engineering, 4th Year, Class of 2027)
2. **Omar Sherif Abdelrahman** — Phone: `01123456702` | National ID: `30107220102232` | Ain Shams University, Faculty of Engineering (Mechatronics & Robotics, 3rd Year, Class of 2028)
3. **Salma Hesham El-Sayed** — Phone: `01223456703` | National ID: `30011050103343` | Alexandria University, Faculty of Engineering (Electrical & Electronics Engineering, Graduate 2024)
4. **Youssef Adel Ibrahim** — Phone: `01523456704` | National ID: `30304180104454` | Zewail City of Science and Technology, Aerospace & Space Sciences (Spacecraft Propulsion, 3rd Year, Class of 2028)
5. **Mariam Khaled Nassar** — Phone: `01023456705` | National ID: `30209290105565` | Helwan University, Faculty of Engineering (Communications & Electronics, Graduate 2025)

---

## INSTRUCTOR ACCOUNTS (3 Accounts)

All 3 instructor accounts are provisioned with `role: "instructor"`, `division: "UNIVERSITY"`, complete `InstructorProfile` and `professional` records, assigned to existing Open/Active courses in the database, and verified against `/api/v1/instructor/dashboard` and `/api/v1/instructor/courses`.

| # | Full Name | Email | Password | Role | Assigned Courses | Account Creation Status | Login Verification Status |
|---|-----------|-------|----------|------|------------------|------------------------|---------------------------|
| 1 | Dr. Ahmed Samir El-Gamal | `ahmed.elgamal@egsa-test.org` | `DrAhmed#Inst2026!` | `instructor` | Measurement & Instrumentation Program (`6ac4d86097697105dd986f60`) | Created (HTTP 201, synced to `egsa_instructor`) | Verified (HTTP 200 via `/api/v1/auth/login`, Dashboard 200) |
| 2 | Eng. Rania Moustafa Hassan | `rania.hassan@egsa-test.org` | `EngRania#Inst2026!` | `instructor` | Circuit Design Program (`6ac4d86097697105dd986f67`) | Created (HTTP 201, synced to `egsa_instructor`) | Verified (HTTP 200 via `/api/v1/auth/login`, Dashboard 200) |
| 3 | Dr. Karim Nabil El-Shenawy | `karim.elshenawy@egsa-test.org` | `DrKarim#Inst2026!` | `instructor` | Embedded Robotics Program (`6ac4d86097697105dd986fb1`) | Created (HTTP 201, synced to `egsa_instructor`) | Verified (HTTP 200 via `/api/v1/auth/login`, Dashboard 200) |

### Instructor Profile Details

1. **Dr. Ahmed Samir El-Gamal** — Phone: `+20109876501` | Title: `Senior Spacecraft Instrumentation Lead` | Organization: `Egyptian Space Agency (EGSA) — AIT Center` | Specialization: `Spacecraft Sensors, Measurement & Telemetry Instrumentation`
2. **Eng. Rania Moustafa Hassan** — Phone: `+20119876502` | Title: `Principal Avionics & PCB Hardware Architect` | Organization: `Egyptian Space Agency (EGSA) — Avionics Lab` | Specialization: `Space-Grade Circuit Design & Power Electronics`
3. **Dr. Karim Nabil El-Shenawy** — Phone: `+20129876503` | Title: `Embedded Flight Systems & Robotics Scientist` | Organization: `Egyptian Space Agency (EGSA) — Robotics & Control Division` | Specialization: `Embedded Real-Time Control & Autonomous Rovers`
