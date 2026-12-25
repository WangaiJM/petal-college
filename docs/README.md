# Petal Ladies Vocational Training Center

![College logo](../frontend/public/images/logo.png)

The website of Petal Ladies VTC, a ladies-only college in Naivasha, Kenya, offering vocational courses such as ICT, hairdressing and beauty therapy, fashion design, and tourism and hospitality. It is growing into a management system for the college.

**Website:** https://petalladiesvtc.ac.ke

## Which document to read
| Document | What it covers |
|---|---|
| This file | The project as a whole, and anything that concerns both the frontend and the backend |
| [frontend/README.md](../frontend/README.md) | The website only: running, building, publishing, code layout |
| [backend/README.md](../backend/README.md) | The API and database only |

## What is here today
A public website: Home, About Us, Admissions, Programs, Gallery, Donate and Contacts.

## What is coming
A management system for staff and trainees, with optional access for guardians. In order:
1. Logins, email, announcements and website messages
2. Courses, units and intakes
3. Trainee records
4. Unit assessment and portfolios of evidence
5. CDACC registration and official results, then progression to the next module
6. Fees and online applications
7. Attendance, timetable, industrial attachment and website editing

## How the parts fit together
- `frontend/` is what people see in the browser: the public website, and later the portal under `/login` and `/portal`.
- `backend/` will be the API that stores data and checks who may see it. It is not built yet.
- The frontend will reach the backend only through addresses starting with `/api`. All access rules are enforced in the backend.

| On a developer's computer | Address |
|---|---|
| Website and portal | http://localhost:5400 |
| API (planned) | http://localhost:5100 |

## Rules for both parts
- Simple, strict TypeScript: no `.js`/`.jsx` source files, no `any`, no `@ts-ignore`.
- Short comments that explain why, not what.
- Types, lint and build must pass before a commit.
- Passwords and keys live only in `.env` files, which are never committed.
- Dates of college days are kept as `YYYY-MM-DD` in Kenyan time.
- A change to one part updates that part's document. A change that affects both updates this one.
