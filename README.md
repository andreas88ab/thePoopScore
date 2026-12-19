# The Poop Score

A small potty-training reward app. After a success, a parent holds the grey icon for 3 seconds,
and the child taps it for a short celebration.

The log is kept on each phone and shared through a small Cloudflare Worker with a D1 database.
Opening the link with `#code=<family code>` once connects a phone.

    npm install
    npx playwright install chromium
    npm start          # http://localhost:8090/#code=local
    npm run verify     # tests

The emoji images are from [Noto Emoji](https://github.com/googlefonts/noto-emoji), licensed under
the terms in `site/img/emoji/LICENSE.txt`.
