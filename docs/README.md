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
- **Public website:** Home (with news), About Us, Admissions, Programs, Gallery, Donate, and Contacts with a message form.
- **Portal** (not online yet): logins for admins, staff, trainees and guardians, announcements, website messages, user accounts, email log, audit log and maintenance mode.

## What is coming
In order:
1. Courses, units and intakes
2. Trainee records
3. Unit assessment and portfolios of evidence
4. CDACC registration and official results, then progression to the next module
5. Fees and online applications
6. Attendance, timetable, industrial attachment and website editing

## How the parts fit together
- `frontend/` is what people see in the browser: the public website, and the portal under `/login` and `/portal`.
- `backend/` is the API that stores data, checks who may see it and sends email.
- The frontend reaches the backend only through addresses starting with `/api`. All access rules are enforced in the backend.

| On a developer's computer | Address |
|---|---|
| Website and portal | http://localhost:5400 |
| API | http://localhost:5100 |

To run it all: start the backend first ([setup](../backend/README.md#setting-up)), then the frontend with `npm run dev`.

To go online, the backend must be hosted before or together with the new website.

## Rules for both parts
- Simple, strict TypeScript: no `.js`/`.jsx` source files, no `any`, no `@ts-ignore`.
- Short comments that explain why, not what.
- Types, lint and build must pass before a commit.
- Passwords and keys live only in `.env` files, which are never committed.
- Dates of college days are kept as `YYYY-MM-DD` in Kenyan time.
- A change to one part updates that part's document. A change that affects both updates this one.
