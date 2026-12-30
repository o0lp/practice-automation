# Deployment

The site runs on Cloudflare Workers at https://testersplayground.com. Two older addresses keep working: https://practice-automation.o0lp.com, which people have in their tests, and https://practice-automation.practice-automation.workers.dev. When something lands on `main`, the CI workflow tests it, deploys it and then runs all tests, and the [smoke and regression suites](../automation/README.md), against the live site. The smoke suite also runs against practice-automation.o0lp.com. Without the two secrets below, the deploy job skips itself and says so.

## Set it up once

This is done for the live site. You need it only for a copy of your own, which also needs its own address in `LIVE_URL` in `.github/workflows/ci.yml` and in `homepage` in `package.json`, its own domain or none in `routes` in `wrangler.jsonc`, and its own address in `publicDomain` in `site/assets/site.js` if you want to count visits.

1. Create a free [Cloudflare account](https://dash.cloudflare.com/sign-up). Open [**Workers & Pages**](https://dash.cloudflare.com/?to=/:account/workers-and-pages) once, which gives the account its `workers.dev` address.
2. In the dashboard, open [**Account API tokens**](https://dash.cloudflare.com/?to=/:account/api-tokens) and select **Create Token**. Under **Permission policies**, open the **Custom** dropdown, select **Edit Cloudflare Workers** and limit the token to your account. Cloudflare’s [own steps](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) have the details.
3. Copy your account ID from **Workers & Pages**.
4. In this repository, under **Settings > Secrets and variables > Actions**, add the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
5. Run the **CI** workflow on `main`. The last lines of the Deploy job show the address, which looks like `https://practice-automation.<your-subdomain>.workers.dev`.

To deploy from your own computer instead, run `npx wrangler login` and then `npm run deploy`.

## Check a deployed copy

To test the live site again without deploying, run the **CI** workflow by hand on any branch. It can also test another address, such as an older one. From your own computer:

```shell
BASE_URL=https://practice-automation.<your-subdomain>.workers.dev npm test
```

## The domain

`routes` in `wrangler.jsonc` connects `testersplayground.com` and `practice-automation.o0lp.com`. Never remove the second one or make it redirect. www.testersplayground.com forwards, which [o0lp-site](https://github.com/o0lp/o0lp-site) does. Each deployment makes sure that the DNS record and the certificate exist, so don’t add them by hand. `testersplayground.com` is registered at Cloudflare. `o0lp.com` is registered at Namecheap, and its nameservers point to Cloudflare. Every DNS record for both is managed in the [Cloudflare dashboard](https://dash.cloudflare.com/?to=/:account/domains/overview).

On a domain of its own, Cloudflare adds its Web Analytics script to every page by default. The content security policy blocks that script, which puts an error in the console of each page. `no-transform` in `site/_headers` tells Cloudflare to leave the pages as they are.

To use another domain, it must be an active zone in the same Cloudflare account. If the name already has a CNAME record, delete that first. The API token must cover the domain too. Then change `routes`, `publicDomain`, `LIVE_URL` and `homepage` in `package.json`, and deploy. See [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

## Cost

The site is built to stay within the [free plan](https://developers.cloudflare.com/workers/platform/pricing/), which never sends a bill. Pages are free and unlimited. The API can take 100,000 requests a day (checked on 27 December 2026). All sites in the same Cloudflare account share that number, and past it their APIs fail until midnight UTC. Pages keep working.

- One run of `npm test` asks the API about 300 times, so a day has room for about 300 such runs.
- `PER_VISITOR` in `wrangler.jsonc` gives one address 1,500 API requests a minute, counted in each Cloudflare location. After that the API answers 429 and leaves the sandboxes alone. This protects the limits for sandboxes and saved changes. A refused request still counts toward the 100,000.
- The older `workers.dev` address has the same limit, but rules in the Cloudflare dashboard don’t cover it.
- Before anyone turns on the paid plan, set a spending limit for Workers and one for Durable Objects under **Billing > Spend Management**.
