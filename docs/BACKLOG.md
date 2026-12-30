# Backlog

Work on Testers Playground that is planned or unfinished. Being on the list is no promise: the owner picks what is built.
Items follow the [backlog standard](https://github.com/o0lp/o0lp-site/blob/main/docs/backlog-standard.md).

## Course

- [ ] **More languages (Course).** Kotlin, Ruby, and JavaScript with WebdriverIO are the likely next ones. Acceptance criteria for each: every example exists in it and passes in CI; every lesson shows it; the page and language counts are right here and on o0lp.com.
- [ ] **More lessons (Course).** Accessibility, visual, performance, contract and mobile testing. Acceptance criteria for each: the lesson takes its code from `examples/` in every language; the code runs in CI; the course overview links to it.

## Tests and checks

- [ ] **Firefox and WebKit (Tests).** This repository’s own tests and the suites in `automation/` only run in Chromium. Acceptance criteria: both run in all three browsers in CI, and a difference between browsers is fixed or explained on the page.
- [ ] **Compile the short C# snippets (Docs).** There is one in the README and one in [Writing tests](writing-tests.md). The projects in `examples/` already run in CI. Acceptance criteria: CI fails when either snippet doesn’t compile.
- [ ] **Try the generated pipelines for real (Examples).** Only the commands of the Azure, GitLab and Jenkins pipelines are tested. Acceptance criteria: each ran once on the real system and passed, and the date is written down.

## Upkeep

- [ ] **The site at testersplayground.com (Site).** Asked for by the owner on 2026-12-30, who bought the domain. Built: both addresses answer with the same pages and API, search engines are told the new one, and visits count at both. Acceptance criteria: all suites pass at testersplayground.com and the smoke suite at practice-automation.o0lp.com, which answers without a redirect; www.testersplayground.com forwards; Privacy choices works at the new address; Search Console has the sitemap.
- [ ] **The name Testers Playground (Site).** Chosen by the owner on 2026-12-30, instead of Practice Automation. Built: every page, the picture in link previews, the API document and o0lp.com have it. The trademark register was not searched. Acceptance criteria: the suites pass on the live site; the owner knows the result of a trademark search.
- [x] **Copyright notice (Site).** Asked for by the owner on 2026-12-27. Done that day: every page shows “© 2026 o0lp” at the bottom, and a test checks it.
- [x] **Keep one flood from stopping every API (API).** Asked for by the owner on 2026-12-27. Done that day: one address gets 1,500 API requests a minute, in front of the sandboxes. A test on a local copy gets a 429 after that while another address still gets an answer, and the suites passed on the live site with the limit on. The live site itself was not flooded.
- [ ] **Found by Google and Bing (Site).** Asked for by the owner on 2026-12-30. Built: true page dates in the sitemap (`scripts/dates.mjs`), the key with which o0lp-site tells Bing about changed pages, and two articles that answer a common question. Acceptance criteria: the first deployment after this one dates only the pages that it changed; Bing took the addresses; Google and Bing list both articles.
- [ ] **Keep example versions together (Examples).** Dependabot doesn’t watch the package versions in `examples/` or the container images in `examples/examples.json`. Acceptance criteria: an outdated version is reported without somebody looking for it, and a package is never updated without its image.
- [ ] **Use `CoverageEvidence` in the test suites (Automation).** It replaces the classes of our own in `automation/`. It waits for [Softly.Automation 0.6.0](https://github.com/o0lp/automation-framework/blob/main/docs/BACKLOG.md). Acceptance criteria: those classes are gone; anything without a passing test still fails the run.
- [ ] **An icon and a readable name in Google's results (Site).** Asked for by the owner on 2026-12-28, after Google showed a blank globe and the address twice. Built: a PNG icon, because Google shows no SVG. The name was in the data for search engines already. Google takes days to weeks to show a change. Acceptance criteria: the suites pass on the live site, and Google's results show the icon and the name.

- [ ] **A tour for first-time visitors (Site).** Asked for by the owner on 2026-12-30 for every site, who chose a small card. Built: four steps on the start page, offered once to people and never to a test, and “Take the tour” to see it again. Acceptance criteria: all suites pass on the live site; the owner saw it on a phone.

## Suggested order

1. **Trust what exists:** the C# snippets, then Firefox and WebKit.
2. **Upkeep:** `CoverageEvidence` after its release, and the example versions.
3. **Grow the course:** one lesson or language at a time.
4. **The generated pipelines,** when somebody has access to those systems.
