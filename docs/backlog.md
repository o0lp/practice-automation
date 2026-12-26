# Backlog

Work we plan to do, most important first. When you finish an item, delete it in the same pull request. Add new ideas under “Later”.

## Next

### 1. Move it to practice-automation.o0lp.com

1. Add `o0lp.com` to the Cloudflare account that runs the site. Check that every DNS record was copied, above all the ones for email (MX, and the TXT records for SPF, DKIM and DMARC), or email could stop working.
2. Turn off DNSSEC at the registrar if it is on, then change the domain’s nameservers to the two that Cloudflare names. Wait until the domain is active.
3. Add the route from [Add your own domain](deployment.md#add-your-own-domain) to `wrangler.jsonc` and deploy.
4. Put the address in the README, `LIVE_URL` in `.github/workflows/ci.yml`, [Deployment](deployment.md) and the GitHub repository’s website field.

**Done when** `https://practice-automation.o0lp.com` serves the pages and the API, and email and anything else on `o0lp.com` still work.

### 2. Cover the site with Softly.Automation

Build smoke and regression suites with [Softly.Automation](https://github.com/o0lp/automation-framework) that cover the whole site. The site is live, so this can start.

**Done when** every page in `/catalog.json` and every route in `/openapi.json` has a test, and the suite fails if one has none.

## Later

- Run this repository’s own tests in Firefox and WebKit. They only run in Chromium today.
- Compile the two short C# snippets in the README and [Writing tests](writing-tests.md). The projects in `examples/` already run in CI.
- Add more languages to the course: Kotlin, Ruby, and JavaScript with WebdriverIO are the likely next ones.
- Add lessons on accessibility, visual, performance, contract and mobile testing.
- Run the generated Azure, GitLab and Jenkins pipelines once on the real systems. Only their commands are tested now.
- Update the package versions in `examples/` together with the container images in `examples/examples.json`. Dependabot doesn’t watch either.
