# Contributing

```shell
npm ci
npx playwright install chromium
npm run dev         # http://localhost:8787, rebuilds when you save
npm run typecheck
npm test            # starts the site if it isn't running
```

Set `BASE_URL` to run the tests against a deployed copy. Set `CHROMIUM_PATH` to use a browser you already have.

Planned work is in the [backlog](docs/backlog.md).

## Add a page

1. Create `site/pages/<slug>.html`. It starts with a JSON comment:

   ```html
   <!--{"title": "Tooltips", "category": "overlays", "order": 7, "summary": "One sentence.",
   "scenarios": ["Something worth testing."]}-->
   ```

   The categories are at the top of `scripts/build.mjs`. The rest of the file goes inside the page’s `<main>`.
2. If it needs a script, add `site/pages/<slug>.js`. Import helpers from `/assets/site.js`.
3. Add a test to `tests/pages.spec.ts` that uses the page the way a visitor would.

The navigation, home page and `/catalog.json` pick the page up by themselves. So do the tests that check every page for errors, accessibility and phone width.

## Add an API route

Add a `route({ ... })` to a file in `src/routes/`. The same definition validates the request, serves it and documents it in `/openapi.json`. Then test it in `tests/api.spec.ts`.

A route that reads or changes data belongs in `sandboxed` in `src/definitions.ts`. One that doesn’t belongs in `stateless`.

## Rules

- **Test ids and API replies are a contract.** People’s tests depend on them. Add to them freely, but don’t rename or remove them without a new major version.
- Every control that someone would automate has a `data-testid`, unless finding it is the exercise.
- Pages must pass the accessibility scan. The only exception is the form that is wrong on purpose.
- Some things are broken on purpose: `bug-hunt`, the bad form in `accessibility`, the broken links and image in `links`, and `page-errors`. Don’t fix them.
- Update the README, `docs/`, `site/guide.html` and `AGENTS.md` when a change makes them wrong.
