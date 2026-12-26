# Backlog

Work we plan to do, most important first. When you finish an item, delete it in the same pull request. Add new ideas under “Later”.

## Next

### 1. Cover the site with Softly.Automation

Build smoke and regression suites with [Softly.Automation](https://github.com/o0lp/automation-framework) that cover the whole site. The site is live, so this can start.

**Done when** every page in `/catalog.json` and every route in `/openapi.json` has a test, and the suite fails if one has none.

## Later

- Run this repository’s own tests in Firefox and WebKit. They only run in Chromium today.
- Compile the two short C# snippets in the README and [Writing tests](writing-tests.md). The projects in `examples/` already run in CI.
- Add more languages to the course: Kotlin, Ruby, and JavaScript with WebdriverIO are the likely next ones.
- Add lessons on accessibility, visual, performance, contract and mobile testing.
- Run the generated Azure, GitLab and Jenkins pipelines once on the real systems. Only their commands are tested now.
- Update the package versions in `examples/` together with the container images in `examples/examples.json`. Dependabot doesn’t watch either.
