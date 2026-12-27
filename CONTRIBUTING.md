# Contributing

```shell
npm ci
npx playwright install chromium
npm run dev         # http://localhost:8787, rebuilds when you save
npm run typecheck
npm test            # starts the site if it isn't running
```

Set `BASE_URL` to run the tests against a deployed copy. Set `CHROMIUM_PATH` to use a browser you already have.

The [smoke and regression suites](automation/README.md) are a separate .NET project.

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
4. Cover each of its `scenarios` and controls in [`automation/`](automation/README.md). CI fails and names what is missing if you don’t.

The navigation, home page, sitemap and `/catalog.json` pick the page up by themselves. So do the tests that check every page for errors, accessibility and phone width.

The build writes the title and description that search engines show from `title` and `summary`, so make both say what the page is. Add `"searchTitle"` or `"description"` to the comment only when those don’t read well in search results. People’s tests check browser titles, so a title starts with the page’s own `title` and contains “Practice Automation”.

## Add a lesson

1. Create `site/learn/<slug>.html`. Its JSON comment needs a `title`, `order`, `summary`, `quiz` and `tasks`. Set `"script": true` if there is a script of the same name.
2. Write plain HTML. The build adds test ids to headings, paragraphs, lists, tables and links. Give anything else one yourself.
3. Show code with `{{code:name}}`. It comes from the lines between `lesson:name` and `end:name` in each project in `examples/`. `{{commands:create}}`, `{{commands:run}}` and `{{pipelines}}` come from `examples/examples.json`.

Never type code into a lesson. CI runs the projects in `examples/`, so code from there is known to work.

To run one, start the site and use its folder name:

```shell
node scripts/run-example.mjs playwright-python
```

## Add a glossary term, a reference page or a diagram

- **A term** goes in its topic in `site/reference/glossary.json`. It needs an `id`, `term`, `what`, `when`, `how` and `see`. `also` lists other names, and `try` links to pages: an address of a practice page or lesson is enough, and anything else is `["Name", "/address"]`. The build fails on a link to a term or page that doesn’t exist. The `id` is the term’s address, so never change it. Update the number of terms in the README.
- **A page** is `site/reference/<slug>.html`, and its address is `/<slug>`. Its JSON comment needs a `title`, `order` and `summary`, and `sources` for facts from elsewhere. It can use `{{code:name}}` like a lesson. The build adds the contents list and the ids of the headings.
- **A diagram** is `site/diagrams/<name>.mmd`, in [Mermaid](https://mermaid.js.org). It starts with two comments: `%% alt:` describes it for people who can’t see it, and `%% caption:` is the text below it. Show it with `{{diagram:name}}`. The build draws it.

These pages can show ads, so don’t put exercises on them. The automated tests find a new page by themselves.

## Add a language or a tool

Add a folder to `examples/` with the same tests and the same `lesson:` names as the others, and an entry in `examples/examples.json`. Then add it to the `examples` job in `.github/workflows/ci.yml`, and to `TOOLS` and `WRITE` in `site/assets/inspect.js`. The lessons and pipelines pick it up by themselves.

## Add an API route

Add a `route({ ... })` to a file in `src/routes/`. The same definition validates the request, serves it and documents it in `/openapi.json`. Then test it in `tests/api.spec.ts`, and call it in `automation/Suites/Regression/Api` once for each reply it documents.

A route that reads or changes data belongs in `sandboxed` in `src/definitions.ts`. One that doesn’t belongs in `stateless`.

## Rules

- **Test ids and API replies are a contract.** People’s tests depend on them. Add to them freely, but don’t rename or remove them without a new major version.
- Every element has a `data-testid`, including the ones a script adds. A test checks this. The buttons in `locator-challenges` get theirs only with `?testids=on`, because finding them is the exercise.
- Pages must pass the accessibility scan. The only exception is the form that is wrong on purpose.
- Some things are broken on purpose: `bug-hunt`, the bad form in `accessibility`, the broken links and image in `links`, and `page-errors`. Don’t fix them.
- Update the README, `docs/`, `site/guide.html` and `AGENTS.md` when a change makes them wrong.
