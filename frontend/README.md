# Frontend

The college website, and the portal for staff, trainees and guardians. React 19, strict TypeScript, Vite and SCSS. For the project as a whole, see [docs/README.md](../docs/README.md).

## Running and checking
```sh
npm install
npm run dev      # http://localhost:5400
npm run lint
npm run build    # checks types, then builds into dist/
```
The portal, the contact form and the news and events on the Home page need the backend running too; see [backend/README.md](../backend/README.md). `/api` addresses are passed on to it (`vite.config.ts`).

## Publishing
**Don't publish this version until the backend is hosted:** the contact form and the Portal link need it. Without it, the form says the message was not sent and gives the phone number and email address.

Upload the contents of `dist/` to the website's folder on the hosting. The server must send unknown addresses (such as `/about`) to `index.html`. Build output is not kept in git. `netlify.toml` and `public/_redirects` matter only on Netlify.

## Layout
| Folder | What it holds |
|---|---|
| `src/pages/` | One folder per page |
| `src/components/` | Parts shared by pages |
| `src/siteContent/` | The words and pictures of the public pages: one file per page in `pages/`, with its original text and the fields an admin can change |
| `src/portal/` | The portal: one folder per area, its frame and menu (`PortalLayout.tsx`) and styles (`portal.scss`) |
| `src/auth/` | Who is logged in |
| `src/api/` | `api()` for calling the backend, and the shapes of its data |
| `src/utils/` | Small helpers: error messages, dates, files, text formatting |
| `src/routes/AppRoutes.tsx` | Which address shows which page |
| `src/assets/` | Pictures and shared styles |
| `public/` | Files served as they are, including the logo |

## Code rules
- Put a small `type Props = { ... }` above each component. No `React.FC`.
- A `.tsx` file exports components only; helpers go in a `.ts` file.

## Adding a portal page
1. Make the page in `src/portal/<area>/`. Call the backend with `api()`.
2. Add its route in `AppRoutes.tsx` with `lazy()`, inside `<ProtectedRoute roles={...}>` (or `fees`, for admins and the bursar, `hosts`, for admins and the liaison officer, or `allow={rule}` for any other rule). The backend must check the role too.
3. Add its link to `menuSections` in `PortalLayout.tsx`.
4. Add words for its changes to `portal/admin/auditOptions.ts`.

## Making something on a public page editable
1. Add the field to the page's file in `src/siteContent/pages/`: its original text in the defaults, and its label and type in the sections. The editor in the portal builds its form from this.
2. Show it on the page with the value from `usePageContent(...)`. Text typed by admins is only ever shown as text; links go through `safeHref()` and pictures through `mediaUrl()`.

Only fields that differ from the original are saved. **Don't rename a field's key:** what an admin saved under the old name would be lost. The phone, email, logo and partners come from `useSite()`.

When the website gets a new page, also add it to `public/sitemap.xml`, `sitePages.ts` and the backend's `SITE_PAGES`.

## Pictures
- Shrink photos before adding them: at most 1920 px wide for a banner and 1200 px for a picture in the page, ideally under 200 KB.
- The Donate banner has a smaller phone copy, chosen in `components/banner/Banner.scss`.
- College logo: `public/images/logo.png`, and `src/assets/images/logo.jpg` on a white background. `petal_logo.jpg` is the partner school's logo, for Our Partners only.

## Things to know
- **If the backend can't be reached, the website shows its original text.** Courses and albums then say they can't be shown right now, with the phone number.
- **Search engines:** `components/PageSeo` sets each page's title and description; `public/robots.txt` keeps the portal and applicants' pages out, and blocks robots that collect text to train AI.
- **The menu becomes a button below 1100 px** (`NavBar.scss`). Another link needs that width checked again.
- **Copy protection** (`src/protect.ts` and the `public-page` rules in `src/index.scss`) discourages copying on public pages in the built site. It leaves the portal and its login pages alone.
- **An applicant's page** is `/application#` followed by her private key. Browsers never send the part after `#`; `pages/Apply/applicationOptions.ts` puts it in a header. Don't move it into the address itself.
- **CSV downloads go through `csvValue()`**, which stops Excel from running a text as a formula. Anyone can type into the application form.
- **Two sets of colours.** Public pages use `assets/css/theme.scss`; the portal sets its own green and navy at the top of `portal.scss`.
- **The portal loads only when opened**, so website visitors don't download it.
- **Evidence photos are always saved again** in the browser at 1400 px (`portfolioOptions.ts`): about 200–300 KB each, and without the location a phone may store in them.
- **An answer that isn't data counts as an error** (`api/client.ts`). With no backend, web hosts answer `/api` with the website's own page, which would make a lost message look sent.
