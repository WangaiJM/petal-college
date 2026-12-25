# Developer guide

## Layout
- `frontend/`: the website. React 19, strict TypeScript, Vite, SCSS.
  - `src/pages/`: one folder per page. `src/components/`: shared parts. `src/routes/AppRoutes.tsx`: addresses.
- `backend/`: not here yet. The API will be added next.
- `netlify.toml`: build settings, used only if the site is built on Netlify.

## Running and checking
```sh
cd frontend
npm install
npm run dev      # development site
npm run lint
npm run build    # checks types, then builds into frontend/dist
```
To publish on ordinary web hosting, upload the contents of `frontend/dist`. The server must send unknown addresses to `index.html`. Build output is not kept in git.

## Code rules
- Simple, strict TypeScript: no `.js`/`.jsx` source files, no `any`, no `@ts-ignore`. Put a small `type Props` above each component.
- A `.tsx` file exports components only.

## Things to know
- **Copy protection** (`src/protect.ts` and the `public-page` rules in `src/index.scss`) discourages copying on public pages in the built site. It leaves `/login` and `/portal` alone.
- **Contacts page** shows Call and Email buttons. A message form returns when the API can receive messages.
