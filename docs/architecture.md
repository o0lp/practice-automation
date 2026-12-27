# How it is built

The site runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/). Pages are static files. Only `/api/*` runs code.

| Path | What it holds |
| --- | --- |
| `site/pages` | One HTML file for each practice page, with an optional script of the same name |
| `site/learn` | One HTML file for each lesson in the course |
| `examples` | A test project for each language and tool, which the lessons quote |
| `site/frames` | Pages shown inside iframes and pop-up windows |
| `site/assets` | The shared stylesheet, helpers and icon |
| `site/assets/inspect.js` | The element inspector |
| `site/assets/visitors.js` | Analytics and ads for people, on the pages they read |
| `scripts/pipelines.mjs` | Writes the pipeline files that the course shows |
| `scripts/build.mjs` | Turns `site/` into `dist/`, and writes `/openapi.json` and `/catalog.json` |
| `src/index.ts` | The entry point, and the `Sandbox` class that stores data |
| `src/registry.ts` | `route()`, which validates, serves and documents a route from one definition |
| `src/state.ts` | The starting data |
| `src/routes` | The API routes |
| `tests` | Playwright tests for the API, the site as a whole and each page |
| `automation` | Smoke and regression suites in C#, with a check that nothing is left untested |

## Decisions

**No front-end framework.** Pages are plain HTML and small scripts, so what a visitor sees in the browser’s developer tools is what is in this repository.

**Lessons quote code that runs.** The build copies marked parts of `examples/` into the lessons, and CI runs every project in it. The install and test commands in the pipelines are the same ones that CI runs. CI does not run the generated Azure, GitLab and Jenkins files themselves.

**Two sets of tests.** `tests/` checks what only this repository knows, such as the build, the lessons’ code and the markup. `automation/` uses the site as a visitor’s test suite would, from the outside and on any copy of it. It compares what its passing tests did with `/catalog.json` and `/openapi.json`, so a page or route can’t be added without a test.

**Ads and analytics stay away from tests.** The course page, the guide and the lessons without exercises can show ads and count visits. The home page only counts visits. Practice pages, the API page and lessons with exercises load neither. On the pages that do, `visitors.js` does nothing in an automated browser, on a copy of the site, or on the older address, so a test never meets an extra element or request. Bot traffic on ads also breaks Google’s rules. The build picks the pages and gives each a content security policy that allows what it loads. The [shared script](https://github.com/o0lp/o0lp-site/blob/main/docs/google.md) of all o0lp.com sites asks visitors in Europe first and holds the Google ids.

**Progress stays in the browser.** Ticked tasks, finished lessons and bug report drafts are in local storage. Nothing is sent to the server.

**One Durable Object for each sandbox.** A Durable Object is a small server with its own storage. Each sandbox gets one, so tests can’t see each other’s data. Its data is saved as one value, and only after a change, which keeps writes low. An alarm deletes it later.

**Slow routes stay out of the Durable Object.** Delays, streams and WebSockets hold no data and run in the Worker. Waiting there costs nothing, but waiting in a Durable Object counts towards its daily limit.

**Nothing that visitors send is published.** Uploads are described and thrown away. API replies carry a content security policy that stops them running as pages. The shop accepts only two made-up card numbers.

**Credentials in the source are public.** The passwords, API key, OAuth client and signing key are part of the exercises.
