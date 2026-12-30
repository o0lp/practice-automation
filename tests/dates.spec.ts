import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { fingerprint, INDEX_NOW_KEY, writeSitemap } from '../scripts/dates.mjs';

const page = (main: string, around = '') => `<title>A page</title><meta name="description" content="About it"><header>${around}</header><main data-testid="${around}">${main}</main>`;
const [first, later] = ['2026-12-01T00:00:00.000Z', '2026-12-30T00:00:00.000Z'];

/** Writes the sitemap of a small site, with `online` as the answer of the live one. */
async function build(texts: Record<string, string>, online: () => Response, live = true) {
  const out = await mkdtemp(join(tmpdir(), 'dates-'));
  const files: Record<string, string> = {};
  for (const [path, html] of Object.entries(texts)) await writeFile(join(out, files[path] = `${path.slice(1) || 'index'}.html`), html);
  await writeSitemap({ address: 'https://example.com', out, files, live, get: (async () => online()) as typeof fetch, date: later });
  return { sitemap: await readFile(join(out, 'sitemap.xml'), 'utf8'), pages: JSON.parse(await readFile(join(out, 'pages.json'), 'utf8')), key: await readFile(join(out, `${INDEX_NOW_KEY}.txt`), 'utf8') };
}

test('the sitemap dates only the pages that say something new', async () => {
  const online = { '/': { print: fingerprint(page('Same')), changed: first }, '/old': { print: fingerprint(page('Before')), changed: first }, '/undated': { print: fingerprint(page('Still')) } };
  const { sitemap, pages } = await build({ '/': page('Same', 'a new menu'), '/old': page('After'), '/undated': page('Still'), '/new': page('New') }, () => Response.json(online));
  expect(sitemap).toContain(`<loc>https://example.com/</loc><lastmod>${first}</lastmod>`);
  expect(sitemap).toContain(`<loc>https://example.com/old</loc><lastmod>${later}</lastmod>`);
  expect(sitemap).toContain('<loc>https://example.com/undated</loc></url>');
  expect(sitemap).toContain(`<loc>https://example.com/new</loc><lastmod>${later}</lastmod>`);
  expect(pages['/old']).toEqual({ print: fingerprint(page('After')), changed: later });
});

test('the sitemap has no dates when nobody knows them', async () => {
  const site = { '/': page('Text') };
  const known = { '/': { print: fingerprint(page('Text')) } };
  // A site that never had the file, then one that couldn't be read, then a build that isn't a deployment.
  for (const [online, live, pages] of [[() => new Response('', { status: 404 }), true, known], [() => new Response('', { status: 503 }), true, null], [() => { throw new Error('offline'); }, true, null], [() => Response.json({}), false, null]] as const) {
    const built = await build(site, online, live);
    expect(built.sitemap).not.toContain('lastmod');
    expect(built.pages).toEqual(pages);
    expect(built.key).toBe(INDEX_NOW_KEY);
  }
});
