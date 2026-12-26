// lesson:base
import { randomUUID } from 'node:crypto';
import { test as base, expect, type APIRequestContext } from '@playwright/test';

type Practice = { sandbox: string; api: APIRequestContext };

/** Gives every test its own data. The page and the API client share it. */
export const test = base.extend<Practice>({
  sandbox: async ({}, use) => use(`test-${randomUUID()}`),

  api: async ({ playwright, baseURL, sandbox }, use) => {
    const api = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { 'X-Sandbox-Id': sandbox } });
    await use(api);
    await api.dispose();
  },

  context: async ({ context, sandbox, baseURL }, use) => {
    await context.addCookies([{ name: 'sandbox', value: sandbox, url: baseURL! }]);
    await use(context);
  },
});

export { expect };
// end:base
