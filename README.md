# notneedles.github.io

My portfolio and CV: **https://notneedles.github.io**

Static site, no build step: HTML, [HTMX](https://htmx.org) and [Tailwind CSS](https://tailwindcss.com), hosted on GitHub Pages. Brand colour `#880808`.

- `index.html`: portfolio (project details are loaded on demand with HTMX from `projects/`)
- `cv.html`: CV, with a print stylesheet so "Download PDF" gives a clean A4 page
- `assets/`: styles and interactions
- Background: a tally, one needle for every day of Rust since June 2023, drawn on a canvas (`assets/app.js`)
- GitHub stats (public repositories, last push): read live in the browser; `data-known` on those two elements in `index.html` is the fallback shown when GitHub refuses the lookup, so refresh both values (current UTC time and public repo count) whenever the site is committed
- Language percentages: read in the browser from my profile README (`notneedles/notneedles`, updated daily there); the values in `index.html` are the fallback

Tips: press <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> for the command palette. Type `rust` anywhere.
