# Deployment

The site runs on Cloudflare Workers at https://practice-automation.o0lp.com. The older address, https://practice-automation.practice-automation.workers.dev, keeps working. When something lands on `main`, the CI workflow tests it, deploys it and then runs all tests, and the [smoke and regression suites](../automation/README.md), against the live site. Without the two secrets below, the deploy job skips itself and says so.

## Set it up once

This is done for the live site. You need it only for a copy of your own, which also needs its own address in `LIVE_URL` in `.github/workflows/ci.yml` and in `homepage` in `package.json`, and its own domain or none in `routes` in `wrangler.jsonc`.

1. Create a free [Cloudflare account](https://dash.cloudflare.com/sign-up). Open [**Workers & Pages**](https://dash.cloudflare.com/?to=/:account/workers-and-pages) once, which gives the account its `workers.dev` address.
2. In the dashboard, open [**Account API tokens**](https://dash.cloudflare.com/?to=/:account/api-tokens) and select **Create Token**. Under **Permission policies**, open the **Custom** dropdown, select **Edit Cloudflare Workers** and limit the token to your account. Cloudflare’s [own steps](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) have the details.
3. Copy your account ID from **Workers & Pages**.
4. In this repository, under **Settings > Secrets and variables > Actions**, add the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
5. Run the **CI** workflow on `main`. The last lines of the Deploy job show the address, which looks like `https://practice-automation.<your-subdomain>.workers.dev`.

To deploy from your own computer instead, run `npx wrangler login` and then `npm run deploy`.

## Check a deployed copy

To test the live site again without deploying, run the **CI** workflow by hand on any branch. It can also test another address, such as the older one. From your own computer:

```shell
BASE_URL=https://practice-automation.<your-subdomain>.workers.dev npm test
```

## The domain

`routes` in `wrangler.jsonc` connects `practice-automation.o0lp.com`. Each deployment makes sure that the DNS record and the certificate exist, so don’t add them by hand. `o0lp.com` is registered at Namecheap, and its nameservers point to Cloudflare, so every DNS record for it is managed in the [Cloudflare dashboard](https://dash.cloudflare.com/?to=/:account/domains/overview).

On a domain of its own, Cloudflare adds its Web Analytics script to every page by default. The content security policy blocks that script, which puts an error in the console of each page. `no-transform` in `site/_headers` tells Cloudflare to leave the pages as they are.

To use another domain, it must be an active zone in the same Cloudflare account. If the name already has a CNAME record, delete that first. Then change `routes`, `LIVE_URL` and `homepage` in `package.json`, and deploy. See [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

## Cost

The site is built to stay within the [free plan](https://developers.cloudflare.com/workers/platform/pricing/). Pages are free and unlimited. As of December 2026, the API can take 100,000 requests a day. Past that, API requests fail until the next day.
