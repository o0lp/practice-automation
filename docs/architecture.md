# How it is built

The site runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/). Pages are static files. Only `/api/*` runs code.

| Path | What it holds |
| --- | --- |
| `site/pages` | One HTML file for each practice page, with an optional script of the same name |
| `site/learn` | One HTML file for each lesson in the course |
| `site/reference` | The glossary, and pages that explain testing |
| `site/diagrams` | Mermaid diagrams for those pages |
| `examples` | A test project for each language and tool, which the lessons quote |
| `site/frames` | Pages shown inside iframes and pop-up windows |
| `site/assets` | The shared stylesheet, helpers and icon. `scripts/build.mjs` draws the same icon beside the name, in the colors of the theme. Browsers and Google use `icon-192.png`, because Google shows no SVG icons. Draw it again when `icon.svg` changes. |
| `site/assets/inspect.js` | The element inspector |
| `site/assets/visitors.js` | Ads and analytics for people, on the pages they read |
| `site/assets/analytics.js` | Analytics on all other pages |
| `site/assets/first-visit.js` | Offers people a short tour on the start page, once. `tour.js` and `tour.css` are the same files on all o0lp sites: change them in [o0lp/o0lp-site](https://github.com/o0lp/o0lp-site/blob/main/docs/tour.md) first |
| `scripts/pipelines.mjs` | Writes the pipeline files that the course shows |
| `scripts/build.mjs` | Turns `site/` into `dist/`, and writes `/openapi.json` and `/catalog.json` |
| `src/index.ts` | The entry point, and the `Sandbox` class that stores data |
| `src/registry.ts` | `route()`, which validates, serves and documents a route from one definition |
| `src/state.ts` | The starting data |
| `src/routes` | The API routes |
| `tests` | Playwright tests for the API, the site as a whole and each page |
| `automation` | Smoke and regression suites in C#, with a check that nothing is left untested |

## Decisions

**Two addresses, one for search engines.** The site answers testersplayground.com and its first address, practice-automation.o0lp.com, with the same files and API. The first one never redirects, because people have it in their tests: a `POST` that gets a 301 becomes a `GET` in many clients, and a browser test would end up on another domain. `homepage` in `package.json` is the address for search engines. The build uses it for each page’s canonical link and link preview, and for `/sitemap.xml` and `/robots.txt`, so a copy at another address, and the first one, don’t compete with the real site in search results. `site/assets/share.png` is the picture in link previews.

**The sitemap says when a page changed.** `scripts/dates.mjs` compares each page with the one online, by its title, description and `<main>`, and keeps the date of those that say the same. `/pages.json` holds what the next deployment compares with. Only the deployment job asks the live site, through `SITEMAP_DATES`, so other builds have no dates. The checks of the live sites in [o0lp-site](https://github.com/o0lp/o0lp-site) read the dates and tell Bing about new ones.

**Analytics for people only.** `site/assets/analytics.js` loads Google Analytics on our own addresses, but not in a browser that a test drives (`navigator.webdriver`). Visitors’ tests then see no requests to other sites, and robots don’t distort the numbers. No advertising features are on, and it sets no cookies where they need consent. People also get a “Privacy choices” button in the footer, which saves one answer for the whole domain. At the first address, that covers the other o0lp.com sites too. `site/guide.html` tells visitors about it.

**No front-end framework.** Pages are plain HTML and small scripts, so what a visitor sees in the browser’s developer tools is what is in this repository.

**Lessons quote code that runs.** The build copies marked parts of `examples/` into the lessons, and CI runs every project in it. The install and test commands in the pipelines are the same ones that CI runs. CI does not run the generated Azure, GitLab and Jenkins files themselves.

**Diagrams are drawn in the build.** Mermaid turns `site/diagrams` into SVG in Node, so visitors download no script for it and the pages work without one. The colours are CSS properties, so one drawing fits both themes.

**Two sets of tests.** `tests/` checks what only this repository knows, such as the build, the lessons’ code and the markup. `automation/` uses the site as a visitor’s test suite would, from the outside and on any copy of it. It compares what its passing tests did with `/catalog.json` and `/openapi.json`, so a page or route can’t be added without a test.

**Ads only where people read.** The course page, the guide, the reference pages and the lessons without exercises can show ads. The home page, practice pages, the API page and lessons with exercises never do, because bot traffic on ads breaks Google’s rules. `site/assets/visitors.js` replaces `analytics.js` on pages with ads. It loads the [shared script](https://github.com/o0lp/o0lp-site/blob/main/docs/google.md) of all o0lp sites, which counts visits, loads ads and asks visitors in Europe first. Like `analytics.js`, it does nothing in an automated browser or at another address. The build gives these pages a wider content security policy, and writes `ads.txt`, which Google reads at the domain itself.

**Progress stays in the browser.** Ticked tasks, finished lessons and bug report drafts are in local storage. Nothing is sent to the server.

**One Durable Object for each sandbox.** A Durable Object is a small server with its own storage. Each sandbox gets one, so tests can’t see each other’s data. Its data is saved as one value, and only after a change, which keeps writes low. An alarm deletes it later.

**Slow routes stay out of the Durable Object.** Delays, streams and WebSockets hold no data and run in the Worker. Waiting there costs nothing, but waiting in a Durable Object counts towards its daily limit.

**One address can’t use up the limits.** The Worker counts API requests per visitor and minute before a sandbox is asked. See [Cost](deployment.md#cost).

**Nothing that visitors send is published.** Uploads are described and thrown away. API replies carry a content security policy that stops them running as pages. The shop accepts only two made-up card numbers.

**Credentials in the source are public.** The passwords, API key, OAuth client and signing key are part of the exercises.
