import { createHmac, randomUUID } from 'node:crypto';
import { test as base, expect, type APIRequestContext } from '@playwright/test';

/** Gives each test its own sandbox, shared by its browser page and its `api` client. */
export const test = base.extend<{ sandbox: string; api: APIRequestContext; visit: (slug: string) => Promise<void> }>({
  sandbox: async ({}, use) => use(`test-${randomUUID()}`),
  api: async ({ playwright, baseURL, sandbox }, use) => {
    const api = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { 'x-sandbox-id': sandbox } });
    await use(api);
    await api.dispose();
  },
  visit: async ({ page, context, sandbox, baseURL }, use) => {
    await context.addCookies([{ name: 'sandbox', value: sandbox, url: baseURL! }]);
    await use(async (slug) => { await page.goto(`/practice/${slug}`); await expect(page.locator('html')).toHaveAttribute('data-ready', 'true'); });
  },
});
export { expect };

/** The current one-time code for a base32 secret. */
export function totp(secret: string) {
  const bits = [...secret].map((char) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(char).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac('sha1', key).update(counter).digest();
  return String((digest.readUInt32BE(digest[19]! & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
