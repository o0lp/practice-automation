# Testers Playground

[![CI](https://github.com/o0lp/practice-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/o0lp/practice-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Sponsor](https://img.shields.io/badge/sponsor-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/o0lp)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/greggismonb)

**[Open the site](https://testersplayground.com)**

It was called Practice Automation before. Its first address, practice-automation.o0lp.com, keeps working, so tests that use it need no change.

Learn test automation and practise it: a course, a website and an API, for any tool that drives a browser or sends a request.

- **A course in 12 lessons**, from an empty folder to full regression in a pipeline: planning, locators, waiting, page objects, test data, API tests, best practices and bug reports. The code comes in C#, Java, Python, TypeScript and JavaScript, for Playwright, Selenium and Cypress.
- **[Testing explained](https://testersplayground.com/glossary)**: a glossary of 80 terms with when and how to use each, and pages with diagrams about the testing pyramid, shift-left testing, smoke, sanity and regression testing, and test cases for a login page.
- **An inspector on every page.** Point at an element to see its test id, role and name, and copy a locator for your language.
- **60 web pages**, from text inputs and iframes to a whole shop, bank and hotel. Each one suggests what to test.
- **88 API routes**: REST with paging and ETags, sign-in with tokens and one-time codes, GraphQL, SOAP, WebSocket, server-sent events, files, webhooks, rate limits and failures on demand.
- **Private data for each test.** Send any id you like as the sandbox and parallel tests never collide.
- **Made to be automated.** A stable `data-testid` on every element, a ready signal on every page, an OpenAPI document and a machine-readable list of pages.

## Run it yourself

You need Node.js 22.18 or later. No account is needed.

```shell
npm ci
npm run dev
```

Then open http://localhost:8787.

## Use it in a test

With Playwright for .NET, set up data through the API and check it in the browser. Both use the same sandbox.

```csharp
var sandbox = $"test-{Guid.NewGuid()}";

using var http = new HttpClient { BaseAddress = new Uri("http://localhost:8787") };
http.DefaultRequestHeaders.Add("X-Sandbox-Id", sandbox);
await http.PostAsJsonAsync("/api/todos", new { title = "Added by the API" });

await page.GotoAsync($"http://localhost:8787/practice/todo-list?sandbox={sandbox}");
await Expect(page.GetByText("Added by the API")).ToBeVisibleAsync();
```

These repositories pair well with it: [Softly.Automation](https://automation-framework.o0lp.com), [Softly](https://softly.o0lp.com), [Fetchly](https://fetchly.o0lp.com) and [Waitr](https://waitr.o0lp.com).

## Documentation

- [Writing tests against the site](docs/writing-tests.md): sandboxes, users, locators and waiting.
- [How it is built](docs/architecture.md): the parts and why they are the way they are.
- [Deployment](docs/deployment.md): publishing to Cloudflare.
- [Backlog](docs/BACKLOG.md): what we plan to do next.
- [Contributing](CONTRIBUTING.md): adding a page or an API route.
- [Smoke and regression suites](automation/README.md): the whole site covered with Softly.Automation, and how that is measured.
- [Example projects](examples/README.md): the code from the course, ready to run.

On the site, [`/learn`](https://testersplayground.com/learn) is the course, [`/glossary`](https://testersplayground.com/glossary) explains testing terms, [`/guide`](https://testersplayground.com/guide) is the short version for visitors and [`/api-docs`](https://testersplayground.com/api-docs) lists every route.

## License

[MIT](LICENSE)
