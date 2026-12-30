# Instructions for coding agents

Testers Playground is a website and an API that people use to practise test automation. Read [CONTRIBUTING.md](CONTRIBUTING.md) before you change anything, and [docs/architecture.md](docs/architecture.md) for how the parts fit together.

## Commands

```shell
npm ci
npm run typecheck
npm test                              # all tests; starts the site by itself
npx playwright test -g "part of a test name"
node scripts/run-example.mjs <name>    # runs one project from examples/; the site must be running
cd automation && dotnet run --project Runner -- regression   # or smoke; the site must be running
npm run deploy:check                  # builds the deployable bundle without deploying
```

Never run `npm run deploy` unless you were asked to deploy.

## What to know

- Test ids, page addresses and API replies are a public contract. Don’t rename or remove them.
- The site is called Testers Playground since 2026-12-30, the owner’s choice. It was Practice Automation before. The repository, the ids on o0lp.com, the SOAP namespace, the signing key and the text of the sample PDF keep the old name, because people’s tests and links use them.
- The site is at testersplayground.com. Its first address, practice-automation.o0lp.com, is in other people’s tests: it must answer by itself forever, never with a redirect. Both are in `publicDomain` of `site/assets/site.js`.
- Define API routes only with `route()` in `src/routes/`. `/openapi.json` is generated from those definitions. Never write it by hand.
- Every element needs a `data-testid`, also in scripts. A test fails without one.
- Lessons are in `site/learn/`. Their code comes from `examples/` by its `lesson:name` markers. Never paste code into a lesson. Change an example in every language at once, and run it.
- The ids of glossary terms and of headings in `site/reference/` are addresses that people link to. Don’t rename or remove one.
- `automation/` covers every page, suggested test, control and documented API reply, and CI fails when one has no passing test. When you add or reword one, update its test there. Read [automation/README.md](automation/README.md) first. Never lower or work around that check, and never mark something as covered that a test doesn’t check.
- Suggested locators from `site/assets/inspect.js` must match exactly one element. `tests/learn.spec.ts` checks them.
- The branch rules on `main` require the CI job names `Build & test (ubuntu-latest)`, `Build & test (windows-latest)` and `Pack & validate`. Renaming a job blocks every pull request.
- `dist/` is generated. Edit `site/` instead.
- Node runs the TypeScript in `src/` directly during the build. Use `.ts` in relative imports, and no enums or parameter properties. Only `src/index.ts` may import from `cloudflare:workers`.
- `site/assets/ready.js` loads last on every page and frame, and sets `data-ready` once the page’s other module scripts have finished. A script that never finishes keeps the page from being ready.
- The content security policy in `site/_headers` blocks inline scripts and other sites, except for Google Analytics. Put scripts in files. Pages with ads get a wider policy from `scripts/build.mjs`.
- Never put ads on a practice page or a lesson with exercises.
- `site/assets/analytics.js` and `visitors.js` must never run in an automated browser or on an address that isn’t ours. Visitors’ tests would see its requests.
- The tour in `site/assets/first-visit.js` asks only people, on the start page, once: never an automated browser, a page inside another one (Cypress), a practice page or a lesson. When you change the start page, check its steps.
- Build elements with `h()` from `/assets/site.js`. Never put user input into `innerHTML`.
- Bugs in `bug-hunt`, `accessibility`, `links` and `page-errors` are there on purpose, and tests check for them. Don’t fix them.
- All o0lp sites share the daily limits of one free Cloudflare account. Keep pages static, keep work out of the sandbox where it needs no data, and don’t make a page ask the API again and again.
- Passwords and keys in the source are published on purpose and protect nothing. Never add a real one.
- Never store or show anything a visitor uploads, and never accept real card numbers.

## Backlog

Planned work is in [docs/BACKLOG.md](docs/BACKLOG.md), in the format of the [backlog standard](https://github.com/o0lp/o0lp-site/blob/main/docs/backlog-standard.md).

- When asked what to do next, use its suggested order. A direct request from the owner comes first.
- When asked for new work, look for it there first. If an item covers it, tell the owner which one. If not, add it with acceptance criteria before you build it.
- Update the item in the same pull request. Tick it only when its acceptance criteria were checked, not when the code is written. Add follow-up work that you find but don't do.

## Every pull request

- Add or change tests for what you changed.
- Check the README, `CONTRIBUTING.md`, `docs/`, `site/guide.html` and this file against your change, and correct anything it makes wrong. Page and route counts are in the README.
- In the description, say what you checked and updated in the documentation, or why nothing needed it.
- o0lp.com also describes this site, in [o0lp/o0lp-site](https://github.com/o0lp/o0lp-site). When a change makes that wrong, such as a new language in the course, open a pull request there too and link the two. Follow [its guide](https://github.com/o0lp/o0lp-site/blob/main/docs/keeping-in-step.md).
