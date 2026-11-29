# Product Requirements Document (PRD): Sprint Risk & Capacity Planning Studio

**Document Status:** Draft v1.0 (Synthesized from Project Synopsis & Mid-Project Progress Deck)  
**Project Title:** Sprint Risk & Capacity Planning Studio (`Sprint Risk Studio`)  
**Institution:** GLA University — Department of Computer Engineering & Applications (Batch 5, Section 3BA, Semester V)  
**Faculty Mentor / Guide:** Mr. Anurag Das  
**Submission / Target Reference:** 17 September 2026 (Synopsis) | Mid-Project MVP Target: +3 Weeks  

---

## 1. Executive Summary & Problem Statement

### 1.1 Problem Statement
Agile teams frequently struggle to objectively determine which sprint backlog stories are genuinely risky and whether the team has the capacity to deliver them. In practice, this assessment is often left to informal "gut-feel" during sprint planning meetings, leading to over-committed sprints, hidden dependency bottlenecks, and late-sprint carryovers.

### 1.2 Product Vision
**Sprint Risk & Capacity Planning Studio** is an interactive web application that makes sprint risk and capacity judgement **visible, real-time, and explainable**. Instead of hiding risk behind a black box, the studio provides a drag-and-drop sprint planning board paired with a transparent risk-scoring heuristic and a velocity simulator. As planners move stories between the backlog and sprint lanes, adjust scope, or modify team profiles, story-level risk badges and sprint-level capacity indicators update in real time with clear contributing factors.

### 1.3 Source Documents & Architectural Evolution
This PRD consolidates requirements from two workspace artifacts:
1. **Initial Synopsis** (`Final Synopsis Batch 5 (1).pdf`): Defined a purely front-end React application using `localStorage` / `IndexedDB` for persistence.
2. **Mid-Project Progress Deck** (`Sprint Risk Studio Final (1).pdf`): Evolved the architecture into a full-stack application with a **Node.js/Express** backend, **PostgreSQL** database, and a formal **REST API contract**, while retaining the core React drag-and-drop UX, transparent risk heuristic, and velocity simulator.

> **Architecture Decision Note:** The active target architecture follows the **Mid-Project Deck** (React Frontend + Node.js/Express API + PostgreSQL), while maintaining local/client-side responsiveness (optimistic UI updates and optional offline/local persistence enhancements in future scope).

---

## 2. Team & Ownership

| S.No. | Team Member | Roll No. | Primary Role & PRD Ownership |
| :--- | :--- | :--- | :--- |
| 1 | **Manish** | 2415000932 | Risk Heuristic Logic & Backend API Contract Integration |
| 2 | **Nipun Pandey** | 2415001039 | Drag-and-Drop Board Interactions & Optimistic State Sync |
| 3 | **Priyanshu Yadav** | 2415001214 | Velocity Data Simulation, Calibration Datasets & Testing |
| 4 | **Radhika Agrawal** | 2415001229 | UI/UX Design System, Wireframes & Accessibility |
| 5 | **Raj Aryan** | 2415001248 | Documentation (OpenAPI, README, User Guide) & Presentation |

---

## 3. Target Users & Personas

1. **Scrum Master / Agile Delivery Lead:** Facilitates sprint planning, monitors sprint over-commitment, and identifies blocked or high-dependency stories early.
2. **Product Owner / Planner:** Prioritizes backlog items and evaluates trade-offs when adding or removing scope.
3. **Engineering Team Member:** Reviews story-level risk breakdowns (size, dependencies, historical variance) to calibrate estimates before committing.

---

## 4. Functional Requirements

### 4.1 Interactive Drag-and-Drop Sprint Planning Board
- **FR-1.1:** Provide a multi-lane planning board with at least a **Backlog** lane and an **Active Sprint** lane (responsive grid flowing stories across lanes).
- **FR-1.2:** Users must be able to drag and drop story cards between the Backlog and Active Sprint lanes, as well as reorder cards within a lane.
- **FR-1.3:** **Optimistic UI & State Sync:**
  - Moving a card immediately updates local UI state optimistically.
  - The frontend emits a `PATCH` request to the sprint API with the updated lane and position.
  - The backend validates dependencies and recomputes risk, returning the canonical card state for frontend reconciliation.
- **FR-1.4:** **Conflict Handling:** Implement version tokens on story/board updates to prevent lost updates during concurrent edits.
- **FR-1.5:** **Undo Window:** Provide a temporary 5-second hold/undo window after drag-and-drop actions to allow quick reversal.

### 4.2 Transparent Risk-Scoring Heuristic
The risk engine evaluates each story and aggregates risk at the sprint level using a 5-stage pipeline:

1. **Inputs (Per-Story):**
   - Story points (estimate size)
   - Dependency count (number of linked dependencies on other stories)
   - Blocker flag (`0` or `1`)
   - Estimated effort
   - Historical completion variance
2. **Normalization:**
   - Scale story points and historical completion variance to a `0–1` range for comparability.
3. **Weighted Scoring:**
   - Compute per-story risk score using fixed, transparent weights:
     - **Story Points:** `40%`
     - **Dependencies:** `25%`
     - **Historical Variance:** `25%`
     - **Blocker Flag:** `10%`
4. **Thresholding:**
   - Map normalized weighted scores to discrete risk levels:
     - **Low Risk:** `< 0.33`
     - **Medium Risk:** `0.33 – 0.66`
     - **High Risk:** `> 0.66`
5. **Sprint Aggregation:**
   - `Sprint Risk` = Weighted average of committed story scores, adjusted by a **simulated velocity shortfall factor**.

- **FR-2.1:** Display real-time, animated risk badges (`Low`, `Medium`, `High`) on every story card that update automatically when cards are dragged, team composition changes, or story scope/attributes are edited.
- **FR-2.2:** **Explainability on Request:** Clicking/inspecting a story opens a **Story Detail Panel** showing the exact contributing factors (e.g., oversized points, over-dependent, blocker active, high variance, or exceeding simulated capacity).

### 4.3 Velocity Data Simulator
- **FR-3.1:** Generate a realistic sprint-by-sprint velocity history based on synthetic team profiles to serve as the capacity baseline.
- **FR-3.2:** Support **6 core simulation scenarios**:
  1. `steady`
  2. `ramp-up`
  3. `churn`
  4. `high-dependency`
  5. `blocked`
  6. `low-efficiency`
- **FR-3.3:** Baseline simulation metrics (reference benchmark):
  - Mean sprint velocity: `22 points/week`
  - 95th percentile shortfall: `-6 points`
- **FR-3.4:** Expand simulator with calibration datasets to validate simulated velocity against historical data when available.

### 4.4 Capacity Summary Dashboard
- **FR-4.1:** Display a **Capacity Summary Panel** comparing total committed story points against the team's simulated average velocity.
- **FR-4.2:** Trigger clear visual warnings when the active sprint is **over-committed** relative to the simulated capacity baseline and shortfall threshold.
- **FR-4.3:** Visualize capacity and velocity trends using `Chart.js`.
- **FR-4.4:** Provide a **Risk Legend** explaining score thresholds and badge states.

---

## 5. Technical Architecture & Stack

### 5.1 Frontend
- **Core:** HTML5, CSS3, JavaScript (React.js)
- **State Management:** React Hooks / Context API
- **Drag-and-Drop:** `react-beautiful-dnd` (or equivalent React DnD library)
- **Data Visualization:** `Chart.js`
- **Client Persistence (Fallback / Future PWA):** Browser `localStorage` / `IndexedDB`

### 5.2 Backend & Persistence
- **Runtime & Framework:** Node.js with Express
- **Database:** PostgreSQL (with schema and migrations in place)
- **API Contract:** RESTful JSON endpoints covering stories, sprints, and risk scores (e.g., `PATCH` for lane/position updates and heuristic recomputation; OpenAPI reference in progress)

### 5.3 Design, Tooling & Deployment
- **UI/UX Wireframing:** Figma (low- and high-fidelity wireframes completed)
- **Visual Design System:** Navy base, white surfaces, cyan accents; defined typography scale, iconography, and spacing tokens
- **Version Control:** Git & GitHub
- **Static / Web Hosting:** Vercel / Netlify (for frontend)

---

## 6. Non-Functional Requirements

- **NFR-1 (Performance & Responsiveness):** Drag-and-drop interactions must feel instantaneous via optimistic local state updates; risk badge animations and API reconciliation should complete without blocking UI interaction.
- **NFR-2 (Transparency & Explainability):** No black-box scoring—every risk classification must be traceable to its 4 weighted inputs (`40% / 25% / 25% / 10%`) and velocity shortfall adjustment.
- **NFR-3 (Accessibility):** Complete accessibility checklist and UAT validation, with keyboard-accessible drag-and-drop planned/prioritized for inclusive use.
- **NFR-4 (Reliability & Data Integrity):** Version tokens to prevent lost updates on concurrent board changes; 5-second undo window for accidental moves.

---

## 7. Testing & Quality Assurance Roadmap

| Phase | Scope | Target / Criteria |
| :--- | :--- | :--- |
| **1. Unit Tests** | Backend risk heuristic functions (normalization, weighting, thresholding, aggregation) | `>= 80%` code coverage |
| **2. Integration Tests** | API contracts for stories, sprints, and heuristic endpoints | Verified with mock frontend-backend flows |
| **3. Simulation Validation** | Velocity simulator outputs across all 6 scenarios | Calibrated and compared against historical data when available |
| **4. End-to-End (E2E) Tests** | Drag-and-drop flows, `PATCH` sync, undo window, and real-time risk display | Full user flow verification |
| **5. UAT & Accessibility** | Sample-user testing with accessibility checklist | Sign-off on UI polish & usability |

---

## 8. Documentation & Deliverables

- Project Synopsis (Completed)
- System Diagrams & DB Schema (Completed)
- UI/UX Wireframes & Design Tokens (Completed)
- OpenAPI Specification / API Reference (In Progress)
- Developer `README` & Quickstart Guide (In Progress)
- End-User Guide & Final Demo Slide Deck (In Progress)

---

## 9. Future Scope / Post-MVP Enhancements

1. **Offline-First PWA:** Service worker support so planning sessions work without an internet connection.
2. **Client-Side Import/Export:** Export and import backlog and velocity data as `CSV` / `JSON` files for sharing and backup.
3. **In-Browser Burndown / Burnup Charts:** Generated directly from simulated sprint data.
4. **Richer Board Views:** Client-side grouping by epic/label and filtering by risk level.
5. **Theming & Enhanced A11y:** Dark/light theme toggle and full keyboard-accessible drag-and-drop.

---

## 10. Current Status & MVP Milestones

- **Overall Mid-Project Progress:** `50%` complete (`4/4` initial design deliverables completed: requirement analysis, system design, DB schema, UI wireframes).
- **Active Workstreams:**
  - Backend risk heuristic module & API endpoints (`40%` complete — target stable API in 2 weeks).
  - Frontend drag-and-drop board & real-time risk badges (`30%` complete — target real-time updates in 10 days).
  - Velocity simulator prototype completed (`6` scenarios); expanding with calibration datasets and test suites.
- **MVP Target:** Full integration + internal demo in **3 weeks**.
