# Smoke and regression suites

These suites test the whole site with [Softly.Automation](https://github.com/o0lp/automation-framework), and fail when any part of it has no test.

| Suite | What it holds | What must be covered |
| --- | --- | --- |
| Smoke | Every page opens without script errors, every area of the API answers, and the main journeys work | Every page and every API area |
| Regression | Everything, smoke included | Everything in the table below |

## Run them

You need the .NET 10 SDK. Start the site from the root of the repository with `npm ci` and `npm run dev`. Then, in this folder:

```shell
dotnet build
pwsh Suites/bin/Debug/net10.0/playwright.ps1 install chromium
dotnet run --project Runner -- smoke
dotnet run --project Runner -- regression
```

| Variable | What it does |
| --- | --- |
| `BASE_URL` | Tests another copy of the site. The default is `http://localhost:8787`. |
| `CHROMIUM_PATH` | Uses a browser you already have. |
| `RESULTS_DIRECTORY` | Writes the results somewhere else. The default is `results/<suite>`. |

The runner exits with 0 when every test passed and nothing is missing, 1 when a test failed or something has no test, and 2 when it could not start. A failed test runs once more. If it passes then, the report lists it as flaky.

To work on one test, run it with `dotnet test Suites --filter Name~A_cart_adds_up`. That doesn’t check coverage.

The results hold `summary.md`, `coverage.md`, `junit.xml`, and a Playwright trace for each browser test that failed.

## What 100% means

The runner compares what the site publishes about itself with what the passing tests did. A test that fails, is skipped or never opened the page counts for nothing.

| What | Where the list comes from | Covered when a passing test |
| --- | --- | --- |
| Pages | `/catalog.json`, which also lists the lessons and reference pages, and the home, course, guide, API and 404 pages | opened it, and found its heading and no script errors |
| Things to test | The list on each practice page, in `/catalog.json` | names it with `[Scenario]` and opened that page |
| Test ids | `/catalog.json` | found it on its page |
| Controls | The buttons, fields and other controls on each page when it opens | used it. For a control that is always off, it checked that it is off |
| API replies | Every status of every route in `/openapi.json` | asked for that status, and checked it and the body against `/openapi.json` |

It has limits:

- It shows that something was tested, not that the test is good. `[Scenario]` is a claim that a reviewer has to check.
- Controls that appear only after a click are not listed. The things to test cover them.
- Links inside the site are followed and must work. Links to other sites are not checked.
- One button in the locator challenges is hidden for good, so nothing can use it.
- The API page is drawn by Swagger UI. One test makes sure that it lists every area and can send a request.
- The browser is Chromium only.

## Add a test

- `Suites/Smoke` and `Suites/Regression` hold the tests. A test belongs to smoke only if nothing else is worth testing when it fails.
- A browser test inherits `BrowserTest`, and an API test inherits `PracticeTest`. Each test gets its own sandbox, so all of them run at the same time.
- Call the API through `Api`. It checks the status you expect, and the body against `/openapi.json`.
- Copy the text of a thing to test exactly: `[Scenario("buttons", "Hold the long-press button for a second.")]`. The run fails if the page doesn’t list it.
- Wait for what you expect to see. Don’t sleep for a fixed time.
- The clipboard is shared by all tests. Hold it with `using (await UseClipboardAsync())` while you use it.

A new page is opened, and its test ids and links are checked, without any change here. Its things to test and its controls need a test. So does each reply of a new API route.
