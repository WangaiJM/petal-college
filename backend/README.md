# Backend

The college's API: logins, accounts, announcements, website messages and email. Express 5, strict TypeScript, MongoDB (Mongoose) and zod. For the project as a whole, see [docs/README.md](../docs/README.md).

## Setting up
You need Node.js 22 and MongoDB running on your computer.
```sh
npm install
cp .env.example .env     # then fill in JWT_SECRET; the file says how to make one
npm run superadmin -- you@example.com Jane Doe
npm run dev              # http://localhost:5100
```
`superadmin` creates the first account and prints a temporary password, which must be changed at the first login. All other accounts are made in the portal, under Users.

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | Runs the API and restarts on changes |
| `npm run typecheck` | Checks types in `src/` and `scripts/` |
| `npm run build`, `npm start` | Builds into `dist/`, then runs the build |
| `npm run sample-data` | Fills an empty portal with made-up programmes, units, fees, cohorts, rooms, timetables and host organisations, to try it out. If the real courses are in already, `-- --fill` adds samples to those without units or cohorts, and `-- --remove` takes them away. Not for the live server |
| `npm run demo-logins` | Adds a demo login for each role and a few trainees, and prints their password; `-- --remove` takes them away. Not for the live server |
| `npm run demo-records` | After those two: fills every section with made-up records of the demo people. Removing the demo logins removes these too. Not for the live server |
| `npm run website-courses` | Gives programmes without a website description or picture those of the old website. Never replaces anything |
| `npm run superadmin -- <email> [first] [last]` | Makes an account the super admin; also `--remove <email>` and `--list` |
| `npm run reset-password -- <email or admission no.>` | Emergency reset: prints a temporary password |

## Settings
All are in `.env` and explained in `.env.example`. While `SMTP_HOST` is empty, emails are printed in the terminal and logged, not sent.

## Layout
| Folder | What it holds |
|---|---|
| `src/app.ts`, `src/server.ts` | Builds the app; starts it |
| `src/config/` | Settings and the database connection |
| `src/middleware/` | Login and role checks, error answers |
| `src/modules/<feature>/` | One folder per feature: data models and routes |
| `src/services/` | Sending email (template, queue, bounce check) and drawing PDFs |
| `scripts/` | Commands run by hand on the server |

## Who may do what
| | Super admin | Admin | Staff | Trainee | Guardian |
|---|---|---|---|---|---|
| Read announcements addressed to them | ✓ | ✓ | ✓ | ✓ | ✓ |
| Post to staff and trainees | ✓ | ✓ | ✓ | | |
| Post to guardians and the website | ✓ | ✓ | Principal only | | |
| See programmes and cohorts, own units | ✓ | ✓ | ✓ | | |
| Change departments, programmes, units, cohorts and trainers | ✓ | ✓ | | | |
| See trainee records | ✓ | ✓ | Without ID numbers | Own | Linked, without ID numbers |
| Change trainee records, logins and guardians | ✓ | ✓ | | Own photo | |
| Set assessments and rules, release and correct results | ✓ | ✓ | | | |
| Enter marks, start a reassessment | ✓ | ✓ | Units they train | | |
| See all results of a cohort | ✓ | ✓ | Its coordinator, and the Principal | | |
| See a trainee's released results and progress report | ✓ | ✓ | Her cohort's coordinator, and the Principal | Own | Linked |
| Set evidence checklists and portfolio settings | ✓ | ✓ | | | |
| Upload evidence | ✓ | ✓ | Units they train | Own, once opened | |
| Accept and return evidence | ✓ | ✓ | Units they train | | |
| See evidence | ✓ | ✓ | Units they train; whole cohort for its coordinator, its verifier and the Principal | Own | Progress only, not the files |
| Pick the sample and sign off | | If they are the cohort's verifier | The cohort's verifier, but not their own units | | |
| Assessment series, registering, official results, certificates | ✓ | ✓ | | | |
| See a cohort's readiness and official results | ✓ | ✓ | Its coordinator, and the Principal | | |
| See a trainee's CDACC registrations, results and certificates | ✓ | ✓ | Her cohort's coordinator, and the Principal | Own | Linked |
| Move a cohort to its next module, mark trainees as completed, undo | ✓ | ✓ | | | |
| See a cohort's progression, print transcripts | ✓ | ✓ | Its coordinator, and the Principal | | |
| Issue, print and cancel short-course certificates | ✓ | ✓ | | | |
| Read applications, decide on them, application settings | ✓ | ✓ | | | |
| See who applied for what, record the application fee | ✓ | ✓ | Bursar only | | |
| Fees: structures, billing, payments, bursaries, balances, reminders | ✓ | ✓ | Bursar only | | |
| See a trainee's fee statement and receipts | ✓ | ✓ | Bursar only | Own | Linked |
| Set periods, rooms and timetables | ✓ | ✓ | | | |
| See timetables | ✓ | ✓ | ✓ | Own | Linked |
| Take and correct registers | ✓ | ✓ | Units they train; whole cohort for its coordinator | | |
| See attendance | ✓ | ✓ | Units they train; whole cohort for its coordinator and the Principal | Own | Linked |
| Set the lowest attendance | ✓ | ✓ | | | |
| Place trainees on attachment, keep host organisations | ✓ | ✓ | Liaison officer only | | |
| Set what is marked on attachment, release and take back results | ✓ | ✓ | | | |
| Check logbooks, record visits, enter attachment marks | ✓ | ✓ | Her assessor, and the liaison officer | | |
| Write the logbook | ✓ | ✓ | Her assessor, and the liaison officer | Own | |
| See an attachment | ✓ | ✓ | Her assessor, her cohort's coordinator, the liaison officer and the Principal | Own, without visit reports | Linked: progress and released result only |
| See graduates and what they do now | ✓ | ✓ | Liaison officer, and the Principal | | |
| Record what a graduate does now | ✓ | ✓ | Liaison officer only | | |
| See what is in the store | ✓ | ✓ | ✓ | | |
| Keep the store: items, what comes in and goes out, tools that are out | ✓ | ✓ | Storekeeper only | | |
| See the calendar | ✓ | ✓ | ✓ | Addressed to trainees | Addressed to guardians |
| Add calendar events for staff and trainees | ✓ | ✓ | ✓ | | |
| Add calendar events for guardians and the website | ✓ | ✓ | Principal only | | |
| Edit the website: pages, gallery, uploaded files | ✓ | ✓ | | | |
| Reports: enrolment, results, attendance, attachment | ✓ | ✓ | Principal only | | |
| Reports: fees | ✓ | ✓ | Bursar only | | |
| The annual return | ✓ | ✓ | Principal only | | |
| Fill in staff details for the annual return | ✓ | ✓ | | | |
| See whether a trainee has a disability | ✓ | ✓ | | Own | |
| Website messages, user accounts | ✓ | ✓ | | | |
| Change admin accounts, email log, audit log, maintenance mode | ✓ | | | | |

An applicant has no login: her page opens with a private link.

The Principal and the Bursar are staff whose position, on the Users page, is exactly that word. The liaison officer is staff whose position contains the word "liaison", e.g. Industrial Liaison Officer. The storekeeper is staff whose position has a word starting with "store", e.g. Storekeeper.

The super admin's account is hidden from other admins: it isn't in the Users list or the list of trainers, and its address answers "not found".

## Routes
All start with `/api`.
| Address | Purpose |
|---|---|
| `/auth` | Log in and out, change password, password links by email |
| `/profile` | A person's own photo and phone number. A trainee's are kept on her record; other people's photos can be seen by themselves and the admins |
| `/users` | Accounts |
| `/announcements` | Announcements and their files; `/announcements/public` needs no login |
| `/departments` | Departments |
| `/programmes` | Programmes and their modules; one programme comes with its units |
| `/units` | Add, edit and delete units, and `/units/import` from a CSV file |
| `/cohorts` | Cohorts, and the trainer of each unit; `/cohorts/my-units` is what the logged-in trainer teaches |
| `/trainees` | Trainee records, logins, guardians, photos, and `/trainees/import` from a CSV file; `/trainees/mine` is a trainee's own record or a guardian's trainees |
| `/assessment` | Assessment rules, each unit's assessments, mark sheets (with import from a CSV file), releasing, results and PDF progress reports; `/assessment/mine` is what trainees and guardians see |
| `/portfolio` | Evidence checklists, files, accepting and returning, the verifier's sample and sign-off, space used; `/portfolio/mine` is what trainees and guardians see |
| `/cdacc` | Assessment series, readiness, registration lists and their download, official results, certificates; `/cdacc/mine` is what trainees and guardians see |
| `/progression` | Each cohort's outstanding units, moving to the next module, completion, the log with undo, and PDF transcripts |
| `/certificates` | The college's own certificates for short courses: who can get one, issuing, the PDFs, collecting, cancelling |
| `/fees` | Fee structures, billing a term, invoices, payments, balances, reminders, and PDF receipts and statements; `/fees/mine` is what trainees and guardians see |
| `/applications` | The website's application form (no login), an applicant's own page (`/applications/mine`, opened with her key), and the office's part: documents, the fee, decisions, admission letters, settings |
| `/timetable` | Periods and rooms, each cohort's lessons, clashes, and timetables as PDFs; `/timetable/mine` is the logged-in person's own |
| `/attendance` | The day's sessions, registers, and attendance by cohort, unit and trainee; `/attendance/mine` is what trainees and guardians see |
| `/attachments` | Host organisations, placements, logbooks, visits, marks and results, settings, and the letter and logbook as PDFs; `/attachments/mine` is what trainees and guardians see |
| `/graduates` | Those who completed, and what each said she does now over the years |
| `/store` | Tools and materials: what there is, everything that came in and went out, and tools that are out |
| `/events` | The calendar, with CDACC's dates; `/events/public` needs no login |
| `/site` | What admins changed on each public page, with one undo; `/site/pages/:page` and `/site/courses` need no login |
| `/media` | Pictures and PDFs uploaded for the website; a file can be opened without a login |
| `/gallery` | Photo albums; published ones need no login |
| `/contact` | Website contact form (no login) and the admin inbox |
| `/email-log` | Emails sent, waiting, failed and bounced |
| `/dashboard/stats` | Figures on the dashboard; the fee summary only for admins and the bursar |
| `/reports` | The figures of a year by programme, the annual return with what is missing from it, both as PDFs, and the staff details it needs |
| `/audit` | Every change and login |
| `/maintenance` | Closes the portal to all but the super admin |
| `/health` | Says the API is running |

## Adding a feature
1. Make `src/modules/<feature>/` with `<name>.model.ts` and `<feature>.routes.ts`, and mount it in `app.ts`.
2. Check input with zod in the route. Don't put `.default()` in a schema used for edits: fields left out would be reset.
3. Throw `new ApiError(status, message)` for expected problems.
4. Set `res.locals.auditLabel` on changes, so the audit log names the item.

## Things to know
- **What can't be deleted:** a department with programmes, a programme with cohorts or applications, a cohort with trainees, a module that has units or a cohort in it, and a unit, trainee or cohort with marks, evidence, attendance registers or a CDACC entry, a trainee with a certificate from CDACC or the college, a graduate who was followed up, a trainee or cohort with fee records or an attachment, a host organisation with attachments, an item of the store that was moved in or out, a cohort that was given something from the store, an attachment that has been worked on, an assessment series with entries, an application that was admitted or has a payment, and an uploaded file that a page (or the version kept for undo) or a programme uses. Deleting a programme deletes its units and fee structures.
- **An account that is deleted or stops being staff** loses its units and cohorts (`removeFromTeaching`).
- **A year's figures use the days she came and left** (`reports/figures.ts`): her admission date or the start of her intake, until `completedOn` or `leftOn`. A trainee without those days isn't counted, and the annual return lists her as something to put right.
- **A short-course certificate is a copy** of the name, course and units on the day it was issued. One with a mistake is cancelled, never changed or deleted, and its number isn't used again. While she holds a valid one, she stays completed.
- **How many are in the store is never saved.** `store/stock.ts` works it out from the moves. Each save looks again afterwards and is taken back if the store would go below nothing. A mistake is cancelled, not deleted.
- **A trainee's login follows her record.** Names, admission number, phone and email are changed on the record, not on the Users page. Completed and withdrawn switch the login off; active and deferred switch it on.
- **Temporary passwords** made for trainees are random, different for each, sent in the answer once and never stored or logged. Admission numbers are easy to guess, so never give everyone the same one.
- **The CSV imports** have a preview (`dryRun`). Those for units and trainees never change what is already there. The one for marks replaces unreleased marks where a cell is filled in. Columns are listed in `unitImport.ts`, `traineeImport.ts` and `markSheet.ts`.
- **Competence is decided in one place**, `assessment/outcome.ts`. The pass mark, minimum practical mark and grades are settings, and start as unconfirmed placeholders: nothing can be released until an admin has saved them.
- **A released result is a stored copy.** Changing the rules or a unit's weights later doesn't alter it. An admin can take the latest attempt back to correct it.
- **A missing mark is not a zero:** the result stays undecided until every assessment is marked or the trainee is recorded as absent.
- **Evidence takes most of the database's space.** Files are kept in their own collection (`EvidenceFile`), so lists stay fast. Uploads stop at the limit set in Portfolio Settings; keep it below what the database plan holds. Trainees can't upload until an admin allows it there.
- **Who may do what with evidence** is decided in one place, `portfolio/access.ts`. A signed-off portfolio is locked until the sign-off is withdrawn.
- **Official CDACC results never touch the college's own.** They are on the entry (`CdaccEntry`); the college's are on the attempt. Sitting a unit again is a new entry in a later series.
- **Readiness is a warning** (`cdacc/readiness.ts`), and what it asks for is a setting. What can't be overruled: a unit CDACC has already found her Competent in, one still awaiting a result, and a series past its last day.
- **The registration download holds ID numbers.** It is for admins only and each one is written in the audit log. Its columns are a list in `cdacc.routes.ts`.
- **Who has units outstanding, and who is complete**, is decided in `progression/standing.ts`: the latest released college result in every unit of her programme. CDACC results are shown but don't decide it.
- **Every move and completion is logged** (`ProgressionRun`) with what was there before. Only a cohort's latest step can be undone. A move is refused if the cohort was edited since; in a completion, a trainee whose status was changed since is left alone.
- **Completing switches her login off**, and undoing switches on only the logins it switched off.
- **A balance is never stored.** It is always added up from invoices and payments that aren't cancelled (`totalsOf()` in `fees/statement.ts`). Amounts are whole shillings.
- **One invoice for each trainee per term**, enforced by the database, so billing twice does no harm. An invoice keeps its own copy of the items; changing a fee structure later doesn't alter it.
- **Payments are cancelled with a reason, never deleted.** An invoice made by mistake can be deleted; her payments then stay as credit.
- **Unpaid fees only warn**, at CDACC registration, and that check can be turned off. Those who see readiness see "Fees unpaid", not the amount.
- **An applicant's link is her key.** It is sent in the `x-application-key` header and stands after the `#` in the page's address, so it isn't written in server logs. The office never sees it.
- **Applications are closed until an admin opens them** in Application Settings, and also while no programme is marked as offered. Documents have their own collection and their own space limit, like evidence.
- **Admitting is claimed first**, so pressing twice can't make two trainees. Deleting that trainee's record opens the application again.
- **The application fee is an ordinary payment** with an `application` instead of a `trainee`: it has a receipt and is in the day's takings, but never in a fee balance.
- **A lesson has no trainer of its own:** it is whoever trains that unit in that cohort (`UnitTrainer`), so a change of trainer changes the timetable too.
- **Clashes only warn** (`findClashes()` in `timetable/lessons.ts`). A period or room used in a timetable can't be removed.
- **A register keeps its own date and times**, so changing the timetable later doesn't alter past attendance. There is one for each cohort, unit, day and starting time.
- **How attendance is counted** is decided in `attendance/tally.ts`. The lowest attendance is a placeholder of 75% that only colours figures red.
- **An attachment's state is worked out from its dates**, never stored, in `attachments/placement.ts` together with its weeks and its result. A trainee can't have two at the same time.
- **Who may do what with an attachment** is decided in `attachments/access.ts`. A released result is a stored copy and locks the whole attachment until an admin takes it back.
- **Attachment marks and pass mark are placeholders** until an admin saves Attachment Settings; nothing can be released before that. The host's supervisor has no login: the assessor types in their marks.
- **Attachment blocks nothing.** The completion list only mentions trainees without a Competent one. On registers, those away that day start unmarked.
- **CDACC dates in the calendar come from the assessment series**, so they are entered once. The registration deadline is shown to staff only.
- **The website's text lives in the frontend.** `PageContent` holds only what an admin changed, and the version before it for undo.
- **Course cards are worked out, not typed:** offered programmes with "Show it on the Programs page" on, and the fees of the newest year entered for the first year of study (`site/courseFees.ts`). A yearly total is given only when all three terms are entered.
- **Uploads are checked by their content**, not just their name: pictures (JPG, PNG, WebP, GIF) up to 5 MB and PDFs up to 10 MB. Website files and gallery photos are kept in the database.
- **Addresses the public website reads must be in `OPEN_FOR_READING`** (`maintenance/maintenance.ts`), or the website loses them during maintenance.
- **M-Pesa is left out for now**: no payment type and no automatic link.
- **All PDFs are drawn with `services/pdf.ts`** (letterhead, tables, signature line, page numbers).
- Imports end in `.js` even though the files are `.ts`; Node needs this.
- Emails wait in a queue in the database and go out within `MAIL_MAX_PER_HOUR`.
- Limits from one address: 10 logins per 15 minutes; 5 contact messages, 20 applications and 100 applicants' documents per hour.
