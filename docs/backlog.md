# Backlog

Work we plan to do, most important first. When you finish an item, delete it in the same pull request. Add new ideas under “Later”.

## Next

### 1. Publish the site

The site has never been deployed. Add the two Cloudflare secrets and run the CI workflow on `main`, as described in [Deployment](deployment.md#set-it-up-once).

**Done when** the site answers at its `workers.dev` address and the tests pass against it with `BASE_URL`.

### 2. Move it to practice.o0lp.com

The site will live on a subdomain of `o0lp.com`. The suggested name is `practice.o0lp.com`, because it is short, says what the site is for and suits both the pages and the API. It still needs a final yes from the owner. `playground.o0lp.com` is the runner-up. Avoid `test.` and `qa.`, which look like an internal staging site.

1. Find out where the DNS for `o0lp.com` is managed now, and list every record, including the ones for email.
2. Add `o0lp.com` to the Cloudflare account and copy those records across. Check them before the next step, or an existing website or email could stop working.
3. Point the domain’s nameservers to Cloudflare and wait until the zone is active.
4. Add the route from [Add your own domain](deployment.md#add-your-own-domain) to `wrangler.jsonc` and deploy.
5. Put the address in the README, the examples in [Writing tests](writing-tests.md) and the GitHub repository’s website field.

**Done when** `https://practice.o0lp.com` serves the pages and the API, and anything else on `o0lp.com` still works.

### 3. Cover the site with Softly.Automation

Build smoke and regression suites with [Softly.Automation](https://github.com/o0lp/automation-framework) that cover the whole site. This starts once the site is deployed.

**Done when** every page in `/catalog.json` and every route in `/openapi.json` has a test, and the suite fails if one has none.

## Later

- Run this repository’s own tests in Firefox and WebKit. They only run in Chromium today.
- Compile the two short C# snippets in the README and [Writing tests](writing-tests.md). The projects in `examples/` already run in CI.
- Add more languages to the course: Kotlin, Ruby, and JavaScript with WebdriverIO are the likely next ones.
- Add lessons on accessibility, visual, performance, contract and mobile testing.
- Run the generated Azure, GitLab and Jenkins pipelines once on the real systems. Only their commands are tested now.
- Update the package versions in `examples/` together with the container images in `examples/examples.json`. Dependabot doesn’t watch either.
