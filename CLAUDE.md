# The Poop Score

A potty-training reward app for a 2-year-old, shared between the parents' phones, Android and iPhone.

## Stack
- Plain HTML, CSS and JavaScript modules in `site/`. No framework, build step or runtime dependencies.
- Each phone keeps the log in localStorage, so everything works offline. `site/js/sync.js` shares it.
- `worker/index.js` is a Cloudflare Worker with one endpoint, storing the shared log in D1.
- Access is one family code: the secret `FAMILY_CODE`, given to phones in a `#code=` link.
- iPhone apps on the Home Screen do not share storage with Safari, so `sync.js` hands the code over in the address.
  They cannot vibrate. Tapping `!` in the corner lets a parent paste the family link on any phone.
- Database changes only as new files in `migrations/`.
- Hosted on Cloudflare Workers, deployed by GitHub Actions from `main`.
- `site/js/game.js` holds the reward rules, free of DOM code.

## Commands
- `npm start`: app and local database on port 8090, also for phones on the same Wi-Fi. The local code is `local`
- `npm run verify`: unit and browser tests; the Stop hook runs it too

## Rules the app must always follow
1. A celebration plays only after a full 3-second hold. One finger is enough.
2. Releasing early never activates anything.
3. One activation gives one celebration and one new done icon. Pee and poop are never active together.
4. The active state ends after 3 minutes, or when the app is put away. It is never saved.
5. The child can trigger the celebration without help.
6. The child never has to read anything.
7. Entries are only marked as removed, never deleted, so that every phone learns about it. Removing takes a
   3-second hold and a confirmation.

## Working agreement
- The user is the product owner: plan first, and wait for approval before writing code.
- Never push, open a pull request or merge without asking.
- One small branch and pull request per change.
- The repository is public: never commit names, the family code or other personal data.
- Ideas outside the current task go into `docs/BACKLOG.md`.
- A new file in `site/` must be added to `FILES` in `site/sw.js`; a test checks this.
