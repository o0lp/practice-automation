# Deployment

The site runs on Cloudflare Workers at https://practice-automation.practice-automation.workers.dev. When something lands on `main`, the CI workflow tests it, deploys it and then runs all tests against the live site. Without the two secrets below, the deploy job skips itself and says so.

## Set it up once

This is done for the live site. You need it only for a copy of your own, which also needs its own address in `LIVE_URL` in `.github/workflows/ci.yml`.

1. Create a free [Cloudflare account](https://dash.cloudflare.com/sign-up). Open [**Workers & Pages**](https://dash.cloudflare.com/?to=/:account/workers-and-pages) once, which gives the account its `workers.dev` address.
2. In the dashboard, open [**Account API tokens**](https://dash.cloudflare.com/?to=/:account/api-tokens) and select **Create Token**. Under **Permission policies**, open the **Custom** dropdown, select **Edit Cloudflare Workers** and limit the token to your account. Cloudflare’s [own steps](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) have the details.
3. Copy your account ID from **Workers & Pages**.
4. In this repository, under **Settings > Secrets and variables > Actions**, add the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
5. Run the **CI** workflow on `main`. The last lines of the Deploy job show the address, which looks like `https://practice-automation.<your-subdomain>.workers.dev`.

To deploy from your own computer instead, run `npx wrangler login` and then `npm run deploy`.

## Check a deployed copy

To test the live site again without deploying, run the **CI** workflow by hand on any branch. From your own computer:

```shell
BASE_URL=https://practice-automation.<your-subdomain>.workers.dev npm test
```

## Add your own domain

This is not set up yet. The plan for `practice-automation.o0lp.com` is in the [backlog](backlog.md). The domain must be an active zone in the same Cloudflare account, which means its nameservers point to Cloudflare. Then add this to `wrangler.jsonc` and deploy:

```jsonc
"routes": [{ "pattern": "practice-automation.example.com", "custom_domain": true }]
```

Cloudflare creates the DNS record and the certificate. If the name already has a CNAME record, delete that first. See [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

## Cost

The site is built to stay within the [free plan](https://developers.cloudflare.com/workers/platform/pricing/). Pages are free and unlimited. As of December 2026, the API can take 100,000 requests a day. Past that, API requests fail until the next day.
