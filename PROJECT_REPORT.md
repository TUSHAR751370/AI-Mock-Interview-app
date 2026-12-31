# AI Mock Interview Web Application

**Project Title:** AI Mock Interview Web Application  
**Intern Name:** Tushar Jatti  
**Domain:** Full Stack Development  
**Organization:** Elevance Skills  
**Submission Date (End Date):** December 31, 2026  
**Live URL:** https://ai-mock-interview-app-virid.vercel.app  
**Backend API URL:** https://ai-mock-interview-app-9p7u.onrender.com  
**GitHub Repository:** https://github.com/TUSHAR751370/AI-Mock-Interview-app  

---

## 1. Executive Summary

The **AI Mock Interview Web Application** is a full-stack, responsive platform that helps students and job seekers practice realistic technical, behavioral, and company-specific interviews using AI. Traditional mock interview tools rely on static question lists and generic feedback, which fail to reflect real hiring processes or show candidates how ready they actually are for placements. During the internship, I extended my original training prototype into a complete career-readiness ecosystem by building six major modules: an **Adaptive Interview Engine**, an **AI Placement Readiness Engine**, an **AI Recruiter Simulator**, a **Peer Challenge Arena**, **Enterprise Authentication & Security** (with real Brevo email delivery), and a scalable **Role-Based Access Control (RBAC)** system—all deployed live on Vercel, Render, and MongoDB Atlas.

---

## 2. Project Background & Training Baseline

### Original Training Project
During the training phase, I built the foundational full-stack prototype consisting of:
- Basic JWT user authentication (`register`, `login`, and protected `me` route with `bcryptjs` password hashing).
- A PDF/text resume analyzer powered by `pdfjs-dist` and Groq AI that extracts skills, detects experience level, and recommends interview domains.
- A basic 3-question mock interview chat UI with per-answer AI feedback and a simple final score.
- Core Next.js App Router pages (Landing page, Dashboard, Interview History, Login, Register) connected to an Express + MongoDB backend.

### Problem Statement
While the training baseline allowed users to run basic practice sessions, it had major gaps compared to real-world placement preparation:
- **Static interviews:** Questions did not adapt dynamically to answer quality, handle skipped/repeated answers, or prevent duplicate questions.
- **No holistic readiness guidance:** Resume analysis, interview scores, and skill levels were disconnected with no unified readiness score, gap breakdown, or personalized roadmap.
- **No company realism or peer motivation:** Every interview felt identical regardless of target company (e.g., Google vs. TCS vs. a startup), with no gamified peer competition or streak tracking.
- **Basic auth & single-role model:** The initial app lacked email verification, password reset via email, lockout protection, active session control, mentor feedback workflows, or admin governance.

---

## 3. Internship Tasks & New Features Implemented

| Task # | Assigned Internship Task | Feature Implemented | Status |
|---|---|---|---|
| **Task 1** | Build an **Adaptive Interview Engine** with dynamic difficulty, context, follow-ups, progression reports, skip/repeat handling, and duplicate question prevention. | Built `adaptiveEngine.js` with `Easy`/`Medium`/`Hard` transitions based on structured AI evaluation (`strong`/`average`/`weak`), conversation-aware follow-ups, Jaccard-similarity duplicate question prevention (`>= 0.70`) with domain/difficulty fallback banks, **Skip** button + skip-phrase detection, repeated-answer detection (`>= 0.85`), live difficulty badges, and a complete progression timeline & breakdown report persisted in MongoDB. | Completed |
| **Task 2** | Develop an **AI Placement Readiness Engine** combining resume analysis, interview performance, and skill assessment with roadmaps, categories, persona rules, and historical tracking. | Persisted resume analyses on `User`, added `ReadinessProfile` model and `readinessEngine.js`, and built the **Placement Readiness** dashboard tab combining interview scores (`45%`), resume strength (`25%`), and skill ratings (`30%`) with configurable weights/thresholds. Classifies candidates as **Placement Ready**, **High Potential Candidate**, or **Needs Improvement**; detects weak technical areas, communication gaps, and missing role skills; generates distinct roadmaps for **Internship Seekers**, **Freshers**, and **Experienced Candidates**; and logs historical snapshots automatically as new interviews are completed. | Completed |
| **Task 3** | Build an **AI Recruiter Simulator** adapting style, question patterns, difficulty, evaluation criteria, and hiring-bar verdicts to specific companies. | Created `companyProfiles.js` with 8 predefined profiles (**Standard**, **Google**, **Amazon**, **Microsoft**, **Meta**, **TCS**, **Infosys**, and **High-Growth Startup**). Integrated company personas, starting difficulties, weighted evaluation rubrics, and hiring-bar verdicts (`Strong Hire`, `Hire`, `Borderline`, `Not Ready Yet`) into live interviews, final reports, and history cards, with a two-step Company → Domain launch modal. | Completed |
| **Task 4** | Develop a **Peer Challenge Arena** with daily/weekly AI challenges, categories, leaderboard, badges, ranks, streaks, and ranking history. | Created `Challenge`, `ChallengeAttempt`, and `ArenaStats` models plus `arenaEngine.js` and the **Peer Arena** tab. Generates shared daily & weekly AI challenges across **HR**, **Technical**, **Aptitude**, and **Domain-Specific** rounds; grades submissions with streak bonuses and blocks duplicate attempts (`409`); powers scoped leaderboards (`All-Time`, `Daily`, `Weekly`, category); unlocks 6 rank tiers (`Rookie` → `Grandmaster`) and 8 badges; and tracks streaks, category mastery, and `rankHistory`. | Completed |
| **Task 5** | Enhance authentication with **enterprise-level security** (email verification, password rules, reset tokens, lockout, session control, login history, alerts, and encryption). | Implemented `authSecurity.js` and `mailer.js` with 24-hour email verification tokens, 15-minute password-reset tokens (delivered via **Brevo HTTPS API** on Render), SHA-256 token hashing, `bcryptjs` (cost 12), password strength validation & full non-reuse history, 5-attempt account lockout (`423`), single-device duplicate session prevention (`401 SESSION_REVOKED`), AES-256-GCM IP encryption (masked in UI), suspicious-login alerts, 90-day password update policy, active session revocation UI (`SecurityPanel.tsx`), and dedicated `/verify-email`, `/forgot-password`, and `/reset-password` pages. | Completed |
| **Task 6** | Implement a scalable **Role-Based Access Control (RBAC)** system for Student, Mentor, and Administrator roles with API guards, route protection, dynamic UI, and custom permissions. | Built `config/rbac.js`, `models/rbac.js` (`RoleDefinition`, `SystemSettings`, `AuditLog`), `middleware/rbac.js`, and `middleware/settings.js`. Enforces granular permissions across all routes, logs unauthorized (`403`) attempts in `AuditLog`, protects `/mentor` and `/admin` with `RoleGuard`, dynamically renders Navbar links & role pills, enables mentors to review students and submit star-rated feedback (visible in students' Interview Details modal), lets admins manage users/permissions/custom roles, and enforces runtime `SystemSettings` (`maintenanceMode`, `allowRegistrations`, `arenaEnabled`, `defaultInterviewQuestions`, `maxFailedLoginAttempts`, `passwordPolicyDays`). | Completed |

---

## 4. Tech Stack & System Architecture

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Radix UI, Lucide Icons, Axios
- **Backend:** Node.js, Express 5, Multer (in-memory uploads), `pdfjs-dist` (PDF text extraction)
- **Database:** MongoDB Atlas (Mongoose 8 ODM)
- **AI / APIs / Tools:** Groq SDK with 4-model fallback (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`, `llama-3.3-70b-versatile`), Brevo HTTPS Email API, Node `crypto` (SHA-256 & AES-256-GCM), `bcryptjs`, JWT, Git, GitHub
- **Deployment & Hosting:** Frontend on **Vercel**, Backend on **Render**, Database on **MongoDB Atlas**

### Architecture Flowchart

```mermaid
flowchart LR
    User["User (Desktop / Tablet / Mobile)"] --> Vercel["Next.js 16 Frontend (Vercel)"]
    Vercel -->|"HTTPS + Bearer JWT"| Render["Express 5 API Server (Render)"]
    Render --> AuthMW["Auth & Session Middleware"]
    AuthMW --> RBACMW["RBAC Permission & Settings Middleware"]
    RBACMW --> Controllers["Controllers (Auth, Interview, Resume, Readiness, Arena, Mentor, Admin)"]
    Controllers --> Mongo["MongoDB Atlas (Mongoose ODM)"]
    Controllers --> Groq["Groq LLM API (4-Model Fallback)"]
    Controllers --> Brevo["Brevo HTTPS Email API (Port 443)"]
```

---

## 5. UI Screenshots & Responsiveness Proof

> *Insert your captured live screenshots from https://ai-mock-interview-app-virid.vercel.app below before exporting to PDF/Word:*

- **Desktop View (1440px):**
  - *[Insert Screenshot: Home Page (`/`)]*
  - *[Insert Screenshot: Dashboard — Placement Readiness / Peer Arena / AI Recruiter Simulator Modal]*
  - *[Insert Screenshot: Adaptive Live Interview & Final Report / Admin or Mentor Portal]*
- **Tablet View (768px):**
  - *[Insert Screenshot: Dashboard / Adaptive Interview layout adaptation at 768px]*
- **Mobile View (375px):**
  - *[Insert Screenshot: Mobile Home Page + Hamburger Navbar / Dashboard with Details button visible and no horizontal overflow]*

---

## 6. Deployment & Testing Verification

- **Live Link Testing:** Verified via HTTP requests with no login headers and confirmed ready for Incognito/Private browser testing:
  - Frontend (Vercel): `GET /` → `200` (all 10 routes: `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/dashboard`, `/interview`, `/mentor`, `/admin` return `200`).
  - Backend (Render): `GET /health` → `200 {"status":"ok"}`; CORS verified matching `https://ai-mock-interview-app-virid.vercel.app`; MongoDB Atlas connected live.
  - GitHub Repository: Publicly accessible (`200`) with latest commits pushed and `server/.env` excluded via `.gitignore`.
- **End-to-End Functional Testing:**
  - `npx tsc --noEmit` passed with `0` errors; clean `next build` generated all **15 static pages**.
  - Automated E2E verification passed across Auth (verification, lockout, non-reuse reset, single-device session revocation, logout), Adaptive Interview & Google Recruiter simulation (difficulty adaptation, skip & repeat detection, hiring-bar verdict), Placement Readiness (score, gaps, roadmap, snapshot history), Peer Challenge Arena (8 challenges, grading, `409` duplicate block, leaderboard, badges), and RBAC (role enforcement, `AuditLog` `403` tracking, dynamic custom role creation, user suspension, and runtime `SystemSettings` enforcement).
  - Real password-reset email delivery verified live via **Brevo HTTPS API** on Render Free Tier.
- **Cross-Device Testing:** Responsive Tailwind grids (`sm:`, `md:`, `lg:`), `overflow-x-auto` tables/tabs, `max-h-[85–90vh]` scrollable modals, mobile-visible **Details** action on Interview History cards, scaled narrow-screen typography/padding, and `min-h-dvh` live interview height verified across desktop, tablet, and mobile breakpoints.
- **Known Limitations & Future Improvements:**
  - **Resume format support:** PDF and TXT resumes parse cleanly; adding a dedicated DOCX parser (e.g., `mammoth`) and OCR for image-only scanned PDFs would broaden support.
  - **Resume-conditioned live interviews:** Passing extracted resume projects/skills directly into the live Adaptive Interview Engine prompt would enable deeper project-specific questioning.
  - **Voice interviews & custom email domain:** Adding Web Speech API / TTS voice rounds and migrating from a verified Gmail sender to a custom domain with SPF/DKIM records would further elevate production readiness.
  - **Render Free Tier cold start:** The free backend spins down after 15 minutes of inactivity, so the first request after idle time may take ~30–50 seconds to wake up.

---

## 7. Key Learnings & Conclusion

- **Production Security & Hybrid Auth Architecture:** Implemented enterprise auth patterns—SHA-256 hashed time-limited tokens, AES-256-GCM encryption at rest, DB-backed JWT session revocation, brute-force lockout, audit logging, and scalable permission-based RBAC with dynamic custom roles.
- **Resilient AI Engineering:** Learned to combine structured LLM prompting with multi-model fallback chains, Jaccard similarity checks (for duplicate question and repeated-answer detection), and deterministic fallbacks so AI features stay reliable.
- **Cloud Deployment & Real-World Debugging:** Resolved real production issues including Linux case-sensitive module paths (`SRC/index.js`), Windows DNS SRV resolution for MongoDB Atlas, Mongoose 8 async `pre("save")` behavior, and switching from blocked SMTP ports on Render Free Tier to HTTPS email delivery via Brevo.

All six assigned internship tasks are fully implemented, tested, verified responsive across devices, and deployed live on Vercel, Render, and MongoDB Atlas.
