# QuizVerse

QuizVerse is a React and Vite quiz site. It keeps profiles, quiz attempts, and theme preferences in the browser.

## Run locally

Use Node.js 22.12 or later, open a terminal in this folder, and run:

```sh
npm install
npm run dev
```

Open the address printed by Vite. The development server uses port 5501 to match this project's Live Server settings. Stop Live Server first if it is using that port. To access an existing profile, open the site in the same browser using the same protocol, hostname, and port you used before (for example, `http://127.0.0.1:5501`).

## Project structure

- `index.html` is the single HTML entry point.
- `src/main.jsx` mounts React, sets up React Router, and loads the stylesheets.
- `src/App.jsx` chooses the screen for the current URL and checks the saved login.
- `src/pages/` contains the seven screens and their page-specific components.
- `src/components/` contains shared UI such as the navigation, footer, search, and subject cards.
- `src/hooks/` contains the page animation hook.
- `src/data/` contains profile storage, course recommendations, and quiz logic. The 99 question banks live in `src/data/questionBanks/`.
- `src/styles/` contains global and page styles.
- `public/images/` contains the site's images. Study material and subject lists are in `docs/`.

Run `npm run build` to create `dist/`, then `npm run preview` to try the production build. Vite also generates copies of the entry page in `dist/` for the original bookmarked addresses, including `difficulty.html?category=Programming`.
