# Frontend

The college website. React 19, strict TypeScript, Vite and SCSS. For the project as a whole, see [docs/README.md](../docs/README.md).

## Running and checking
```sh
npm install
npm run dev      # http://localhost:5400
npm run lint
npm run build    # checks types, then builds into dist/
```

## Publishing
Upload the contents of `dist/` to the website's folder on the hosting. The server must send unknown addresses (such as `/about`) to `index.html`. Build output is not kept in git. `netlify.toml` and `public/_redirects` matter only on Netlify.

## Layout
| Folder | What it holds |
|---|---|
| `src/pages/` | One folder per page |
| `src/components/` | Parts shared by pages |
| `src/routes/AppRoutes.tsx` | Which address shows which page |
| `src/assets/` | Pictures and shared styles |
| `public/` | Files served as they are, including the logo |

## Code rules
- Put a small `type Props = { ... }` above each component. No `React.FC`.
- A `.tsx` file exports components only; helpers go in a `.ts` file.

## Pictures
- Shrink photos before adding them: at most 1920 px wide for a banner and 1200 px for a picture in the page, ideally under 200 KB.
- The Donate banner has a smaller phone copy, chosen in `components/banner/Banner.scss`.
- College logo: `public/images/logo.png`, and `src/assets/images/logo.jpg` on a white background. `petal_logo.jpg` is the partner school's logo, for Our Partners only.

## Things to know
- **Copy protection** (`src/protect.ts` and the `public-page` rules in `src/index.scss`) discourages copying on public pages in the built site. It leaves `/login` and `/portal` alone.
- **The Contacts page** shows Call and Email buttons. A message form returns when the API can receive messages.
