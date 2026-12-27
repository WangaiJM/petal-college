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
- **Public website:** Home (with news and upcoming events), About Us, Admissions, Programs, Gallery, Donate, Contacts with a message form, and an online application form with a private page for each applicant.
- **Portal** (not online yet): logins for admins, staff, trainees and guardians, announcements, website messages, user accounts, a profile page for everyone's own photo and phone number, applications with admission letters, trainee records with photos, departments, programmes with their modules and units, cohorts with a trainer for each unit, unit assessment with progress reports, portfolios of evidence with internal verification, CDACC registration lists with official results and certificates, progression to the next module, completion and transcripts, the college's own certificates for short courses, what graduates do now, a store of tools and materials, yearly reports with the figures for the government's annual return, fees with invoices, receipts, balances and reminders, timetables for cohorts and trainers, attendance registers, industrial attachment with logbooks and visits, a calendar, website editing (pages, photo gallery and uploaded files), email log, audit log and maintenance mode.

## What is coming
Going live: hosting the backend, then opening the portal to staff and trainees.

## Words used in the system
| Word | Meaning |
|---|---|
| Programme | A course, e.g. Diploma in ICT. Either TVET CDACC, with a level, or one of the college's short courses |
| Module | A stage of a programme, taught in order |
| Unit | A unit of competency: what a trainee learns and is assessed on. Basic, common or core |
| Application | A request to join, sent from the website. To look at, waiting for her, admitted or declined. Admitting makes her a trainee |
| Cohort | The trainees who joined one programme in one intake (January, May or September), e.g. `ICT6 Jan 2027` |
| Trainee | A student of the college. Active, deferred (away for a while), completed or withdrawn. Only active and deferred trainees can log in |
| Assessment | One test, practical, oral or project in a unit, with a mark and a weight. A unit's weights add up to 100% |
| Attempt | One sitting of a unit. A reassessment is a new attempt; earlier ones are kept |
| Competent / Not Yet Competent | The result of an attempt. These are the college's own results, not official TVET CDACC ones |
| Release | An admin shows results to trainees and guardians. Until then only staff see the marks |
| Evidence | A photo or PDF showing what a trainee can do. Each unit has a checklist of what is needed. The trainer accepts a file, or returns it with a comment |
| Portfolio | All of a trainee's evidence |
| Internal verifier | The staff member who checks a sample of a cohort's evidence and signs it off. Never someone who trained or judged it |
| Assessment series | One of CDACC's assessment periods, e.g. July/August 2027, with a last day of registration |
| Ready | A trainee whose details, college result and evidence for a unit are all in order, so she can be registered with CDACC. An admin can still add one who isn't |
| To register / Registered | On the college's list / entered in CDACC's own portal. Nothing is sent to CDACC automatically |
| Official result | What CDACC decided: Competent, Not Yet Competent or Absent. Kept apart from the college's own result, one for each time she was entered |
| Outstanding | A unit the college has not yet found her Competent in. Outstanding units stay on her list when her cohort moves to the next module |
| Completed | An admin has marked her as finished, once she is Competent in every unit. She can no longer log in |
| Internal transcript | The college's own list of her results, with CDACC's beside them. Not a CDACC certificate |
| Fee structure | What one programme and year of study pays in a term, item by item (e.g. tuition, lunch) |
| Invoice | What one trainee is charged for one term. She has at most one for each term |
| Bursary or sponsor share | A percentage taken off a trainee's invoices because someone else covers it |
| Credit | Money a trainee has paid beyond what she was charged. It counts towards her next invoice |
| Cancelled payment | One recorded by mistake. It stays on record with the reason, but no longer counts |
| Period | A part of the college day, with a start and an end, e.g. Session 1, 08:00 to 10:00. The same for every cohort. Some are breaks |
| Lesson | One unit in one period of a cohort's week. Two periods of the same unit in a row make one session |
| Clash | A trainer or room with two cohorts at the same time. The timetable warns about it but still saves |
| Register | Who came to one session of a unit: present, late, absent or excused |
| Attendance | The sessions a trainee came to, out of those with a register that names her. Late counts as attended; excused does not |
| Attachment | A trainee's time working at a host organisation, with dates, a supervisor there and an assessor from the college. Coming, there now, over, released or ended early |
| Host organisation | A salon, hotel, office or other place that takes trainees on attachment |
| Assessor | The staff member who follows a trainee's attachment: checks her logbook, visits her and enters the marks |
| Logbook | What a trainee did and learned on attachment, written week by week. Her assessor accepts a week, or returns it with a comment |
| Industrial liaison officer | The staff member who places trainees and keeps the list of host organisations |
| Calendar event | A term date, meeting, activity, holiday or similar, with who should see it: staff, trainees, guardians or everyone on the website |
| Short-course certificate | The college's own certificate for one of its short courses, with a number such as `PLV-C-00012`. Not a CDACC certificate |
| Graduate | A trainee marked as completed. The college asks her about every six months what she does now, to see how many find work |
| Tool / Material | What the college's store holds. Tools are lent and come back; materials are used up |
| Annual return | The figures the government asks every college for each year: trainees enrolled, completed and left, by programme, age and disability, and staff by qualification. The portal works them out; someone copies them into the government's form |
| Guardian | Optional: a parent or other person who may follow a trainee in the portal |

## Changing the website
Admins do this in the portal, under **Website**. Changes are live as soon as they are saved.

| What | Where |
|---|---|
| Words, pictures and search-engine text of a page; the phone, email, social links and partners shown on every page | Website Pages |
| Photo albums. A new album is a draft until it is published; the Gallery link appears in the website's menu with the first published one | Gallery |
| Uploaded pictures and PDFs | Media Library |
| Courses on the Programs page, with their description and picture | Academics → Programmes |
| Fees on the Programs page | Fees → Fee Structures: the newest year entered, first year of study |
| News and events on the Home page | Announcements, and the Calendar |

"Undo last save" brings back the version before the last one.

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
