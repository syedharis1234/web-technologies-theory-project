# Attendance Management System

A small attendance project made with plain **HTML, CSS, JavaScript, Node.js and MySQL**.
No frameworks, no build step, no extra libraries except `mysql2`.

## What it can do

- Login with a username and password
- Add, edit and delete classes
- Add, edit and delete students
- Mark attendance day by day (Present / Absent / Late)
- Monthly register (student vs day table)
- Report with present, absent, late and percentage

## Files in this project

```
schema.sql        creates the database and the 4 tables
db.js             MySQL connection (put your password here)
server.js         the whole backend
public/
  login.html      login page
  index.html      main page with 5 tabs
  style.css       all the styling
  app.js          everything the buttons do
```

## Step 1 - Install MySQL

Already done on this computer: **MySQL Server 8.4.9** is installed and running as
the Windows service `MySQL80`, and the `attendance_db` database with all 4 tables
is already created.

Useful commands:

```
net start MySQL80                      start MySQL
net stop MySQL80                       stop MySQL
```

MySQL tools (mysql.exe, Workbench) are here:

```
C:\Program Files\MySQL\MySQL Server 8.4\bin
```

The root password is empty, which is why `db.js` has `password: ''`.

If you ever need to install it again, download the MySQL Installer from
<https://dev.mysql.com/downloads/installer/> and install **MySQL Server 8.0** or newer.

## Step 2 - Create the tables

Already done. If you ever drop the tables by accident, run `schema.sql` again.

Open **MySQL Workbench**, connect as root, then use `File -> Run SQL Script`
and pick `schema.sql`. Or from the command line:

```
"C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe" -u root < schema.sql
```

This creates the database `attendance_db` with the tables `users`, `classes`,
`students` and `attendance`.

## Step 3 - Install Node.js

Download from <https://nodejs.org> and install it. Then open a terminal inside
this folder and run:

```
npm install
```

This only installs `mysql2`.

## Step 4 - Set your MySQL password

Open `db.js` and change the `password` line if you set one in Step 1:

```js
const connection = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',          // <-- put your MySQL password here
  database: 'attendance_db',
  connectionLimit: 5
});
```

## Step 5 - Run it

Already done. Open <http://localhost:3000> in the browser.

To start it again later, open a terminal in this folder and run:

```
node server.js
```

The first time you start the server it makes one user for you:

```
username: admin
password: admin123
```

To stop the server press `Ctrl + C`.

There is already some sample data in the database so the pages are not empty
(class BCA with Ravi Kumar, Sita Sharma and Amit Verma, class MCA with Neha
Gupta, and attendance for 5 days of October 2026). You can delete it from the
page, or run this to clean everything:

```
"C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe" -u root attendance_db -e "DELETE FROM attendance; DELETE FROM students; DELETE FROM classes;"
```

## How the code talks to MySQL

The browser cannot talk to MySQL directly. So the flow is:

```
index.html  --fetch-->  server.js  --db.query-->  MySQL
     <--json------------     <--rows------------
```

Example, this is the whole thing needed to read all students:

```js
let rows = await db.query('SELECT * FROM students');
sendJson(res, 200, rows[0]);
```

`rows[0]` is the array of results, `rows[0][0]` would be the first student.

All data that goes into a query uses a `?` mark, like this:

```js
db.query('DELETE FROM students WHERE id = ?', [id]);
```

The `?` is replaced with the value from `[id]`. This is called a prepared
statement and it stops SQL injection.

## The 4 tables

**users** - who can login

| id | username | password |
|----|----------|----------|

**classes** - BCA, BBA, MCA ...

| id | name |
|----|------|

**students**

| id | roll_no | name | class_id |
|----|---------|------|----------|

**attendance**

| id | student_id | class_id | attend_date | status |
|----|------------|----------|-------------|--------|

`status` only holds `P`, `A` or `L`.

The two lines below make life easier:

- `ON DELETE CASCADE` - delete a class and its students and attendance rows go away too
- `UNIQUE KEY student_date` - a student can only have one record for one date,
  so marking him again just updates the old record

## Notes

- The login and the password are saved as plain text and everybody who opens the
  the login page can use `admin` / `admin123`. That is fine for a college project
  but not for the internet.
- Logged in users are kept in the memory of Node.js, so everybody has to login
  again after you close the server.
- `DELETE /api/attendance` (Clear this date button) removes all marks of one day.