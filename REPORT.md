# Attendance Management System — Project Report

## 1. Project Title
**Attendance Management System** (Web Technology Theory Project)

## 2. Objective
To design and implement a simple web-based attendance management system that allows an administrator to manage classes and students, mark daily attendance, and generate monthly/register and summary reports using a MySQL database.

## 3. Scope
The system supports:
- Admin login/logout (session-based)
- Class management (add, list, delete)
- Student management (add, edit, delete, filter by class)
- Daily attendance marking (Present / Absent / Late)
- Monthly attendance register (student vs. day matrix with percentage)
- Attendance report for a selected date range (totals and percentage)

This is a small academic project intended for local use (not production-hardened).

## 4. Technology Stack
| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, Vanilla JavaScript (`fetch` API) |
| Backend | Node.js (built-in `http`, `fs`, `path`, `crypto` modules) |
| Database | MySQL (accessed via `mysql2/promise`) |
| Other | No frameworks, no build step |

**Dependencies (from `package.json`):** `mysql2@^3.11.0`

## 5. Project Structure
```
wt-theory-project/
├── db.js            # MySQL connection pool configuration
├── server.js        # HTTP server + API routing + static file serving
├── schema.sql       # Database and table creation script
├── package.json     # Project metadata and start script
├── README.md        # Setup/run notes
├── public/
│   ├── login.html   # Login page
│   ├── index.html   # Main single-page UI (tabbed)
│   ├── style.css    # Styles
│   └── app.js       # Client-side logic (API calls, DOM rendering)
└── node_modules/
```

## 6. Database Design
**Database:** `attendance_db`

### 6.1 Tables

#### `users` (login accounts)
| Column | Type | Constraints |
|---|---|---|
| id | INT | PRIMARY KEY, AUTO_INCREMENT |
| username | VARCHAR(50) | NOT NULL, UNIQUE |
| password | VARCHAR(50) | NOT NULL |

#### `classes`
| Column | Type | Constraints |
|---|---|---|
| id | INT | PRIMARY KEY, AUTO_INCREMENT |
| name | VARCHAR(100) | NOT NULL |

#### `students`
| Column | Type | Constraints |
|---|---|---|
| id | INT | PRIMARY KEY, AUTO_INCREMENT |
| roll_no | VARCHAR(20) | NOT NULL |
| name | VARCHAR(100) | NOT NULL |
| class_id | INT | NOT NULL, FK -> `classes(id)` ON DELETE CASCADE |

#### `attendance`
| Column | Type | Constraints |
|---|---|---|
| id | INT | PRIMARY KEY, AUTO_INCREMENT |
| student_id | INT | NOT NULL, FK -> `students(id)` ON DELETE CASCADE |
| class_id | INT | NOT NULL, FK -> `classes(id)` ON DELETE CASCADE |
| attend_date | DATE | NOT NULL |
| status | VARCHAR(1) | NOT NULL (`P` = Present, `A` = Absent, `L` = Late) |

**Constraints/notes:**
- `UNIQUE KEY student_date (student_id, attend_date)` ensures one attendance record per student per date; re-marking updates the existing record (`ON DUPLICATE KEY UPDATE`).
- `ON DELETE CASCADE` removes dependent students/attendance when a class is deleted, and attendance when a student is deleted.

## 7. System Architecture / Flow
The browser cannot access MySQL directly. The app uses a simple request flow:

```
Browser (public/*.html/js)  --HTTP fetch (JSON)-->  Node.js server (server.js)  --SQL (mysql2)-->  MySQL (attendance_db)
Browser                     <--JSON response------  Node.js server              <--rows/result----
```

- `server.js` serves static files from `public/` and handles `/api/*` routes.
- `db.js` exports a `mysql2/promise` connection pool used by the server.
- The frontend (`app.js`) calls the API and renders tables/forms dynamically.

## 8. Modules / Features

### 8.1 Authentication
- **Login:** `POST /api/login` validates username/password against the `users` table.
- On success, the server creates a random token (`crypto.randomBytes`) stored in an in-memory `sessions` map and sets it as an `HttpOnly` cookie (`token`).
- **Who am I:** `GET /api/whoami` returns the logged-in username (or `null`).
- **Logout:** `POST /api/logout` clears the session and cookie.
- All data APIs require a valid session; otherwise they return “Please login first”.
- Default user is auto-created on first start if missing: `admin` / `admin123`.

### 8.2 Class Management
- List classes with student counts: `GET /api/classes` (JOIN + `COUNT`).
- Add class: `POST /api/classes` (name required).
- Delete class: `DELETE /api/classes/:id` (cascades to students/attendance).

### 8.3 Student Management
- List students (optionally filtered by class): `GET /api/students?class_id=...`
- Add student: `POST /api/students` (roll no, name, class required).
- Edit student: `PUT /api/students/:id`.
- Delete student: `DELETE /api/students/:id`.

### 8.4 Mark Attendance (Daily)
- Load saved marks for a class/date: `GET /api/attendance?class_id=&date=`.
- Save marks: `POST /api/attendance` with `{ class_id, date, records: [{student_id, status}, ...] }`.
  - Uses `INSERT ... ON DUPLICATE KEY UPDATE` so re-marking updates the status.
- “Mark all Present” saves `P` for all students in the selected class/date.
- Clear a date: `DELETE /api/attendance?class_id=&date=`.

### 8.5 Monthly Register
- `GET /api/register?class_id=&from=&to=` returns attendance rows for the range.
- The UI renders a student × day table for the selected month and shows each student's attendance percentage (Present / marked days).

### 8.6 Report
- `GET /api/report?class_id=&from=&to=` returns per-student totals:
  - `present`, `absent`, `late`, `total` (computed with SQL `COUNT`/`SUM(CASE...)`).
- The UI displays a summary (total Present/Absent/Late across the class) and a table with per-student percentage (`present / total * 100`).

## 9. API Summary
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/login` | Login |
| POST | `/api/logout` | Logout |
| GET | `/api/whoami` | Current session user |
| GET | `/api/classes` | List classes (+ student count) |
| POST | `/api/classes` | Add class |
| DELETE | `/api/classes/:id` | Delete class |
| GET | `/api/students?class_id=` | List students (optional filter) |
| POST | `/api/students` | Add student |
| PUT | `/api/students/:id` | Update student |
| DELETE | `/api/students/:id` | Delete student |
| GET | `/api/attendance?class_id=&date=` | Get attendance for a date |
| POST | `/api/attendance` | Save/update attendance |
| DELETE | `/api/attendance?class_id=&date=` | Clear attendance for a date |
| GET | `/api/register?class_id=&from=&to=` | Monthly register data |
| GET | `/api/report?class_id=&from=&to=` | Report aggregates |

## 10. How to Run
1. **Prerequisite:** MySQL running and accessible (configure credentials in `db.js`).
2. **Create DB/tables** (once):
   - Run `schema.sql` against MySQL (creates `attendance_db` and tables).
3. **Install dependency:**
   ```bash
   npm install
   ```
4. **Configure DB** (if needed): edit `db.js` (`host`, `user`, `password`, `database`).
5. **Start the server:**
   ```bash
   npm start
   ```
   (or `node server.js`)
6. Open **http://localhost:3000** and login with `admin` / `admin123`.

## 11. Security / Limitations (known, acceptable for a college project)
- Passwords are stored and compared in plain text (no hashing).
- Sessions are stored in memory (lost on server restart); no CSRF protection.
- Minimal input validation and error handling.
- No role/permission system beyond a single logged-in user.
- Default credentials are public in the UI/README; suitable only for local/demo use.

## 12. Conclusion
The project meets its objective: it provides a working, database-backed attendance system using plain web technologies and Node.js. It demonstrates core web development concepts including HTTP routing, REST-style APIs, CRUD operations, relational schema design (foreign keys, cascading deletes, uniqueness constraints), and dynamic front-end rendering with JavaScript.
