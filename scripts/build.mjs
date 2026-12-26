// Turns site/ into the static files in dist/, and writes the OpenAPI document from the API's own route definitions.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { allRoutes } from '../src/definitions.ts';
import { openApi } from '../src/openapi.ts';

const root = new URL('../', import.meta.url);
const at = (path) => new URL(path, root);
const { version } = JSON.parse(await readFile(at('package.json'), 'utf8'));

const CATEGORIES = [
  ['elements', 'Elements'], ['forms', 'Forms'], ['sign-in', 'Sign-in'], ['data', 'Tables and data'], ['waiting', 'Waiting'],
  ['overlays', 'Dialogs and windows'], ['interactions', 'Mouse and keyboard'], ['locators', 'Tricky locators'],
  ['browser', 'Browser features'], ['quality', 'Quality checks'], ['apps', 'Whole apps'],
];

const escape = (text) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

function parse(file, source) {
  const match = source.match(/^<!--\s*(\{[\s\S]*?\})\s*-->\n?/);
  if (!match) throw new Error(`${file} must start with a JSON comment.`);
  const meta = JSON.parse(match[1]);
  for (const key of ['title', 'summary']) if (!meta[key]) throw new Error(`${file} has no ${key}.`);
  return { meta, body: source.slice(match[0].length) };
}

const files = (await readdir(at('site/pages'))).sort();
const pages = [];
for (const file of files.filter((name) => name.endsWith('.html'))) {
  const slug = file.replace('.html', '');
  const { meta, body } = parse(file, await readFile(at(`site/pages/${file}`), 'utf8'));
  if (!CATEGORIES.some(([id]) => id === meta.category)) throw new Error(`${file} has an unknown category: ${meta.category}.`);
  if (!meta.scenarios?.length) throw new Error(`${file} lists no scenarios.`);
  const testIds = [...new Set([...body.matchAll(/data-testid="([^"]+)"/g)].map(([, id]) => id))];
  pages.push({ slug, ...meta, path: `/practice/${slug}`, body, testIds, script: files.includes(`${slug}.js`) });
}
pages.sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || a.title.localeCompare(b.title));

const groups = CATEGORIES.map(([id, name]) => ({ id, name, pages: pages.filter((page) => page.category === id) }));

const nav = (current) => groups.map((group) => `
<details class="nav-group"${group.pages.some((page) => page.path === current) ? ' open' : ''}><summary>${group.name}</summary><ul>
${group.pages.map((page) => `<li><a href="${page.path}"${page.path === current ? ' aria-current="page"' : ''}>${escape(page.title)}</a></li>`).join('\n')}
</ul></details>`).join('');

const layout = ({ title, summary, path, main, scripts = [], head = '' }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}${path === '/' ? '' : ' | Practice Automation'}</title>
<meta name="description" content="${escape(summary)}">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">${head}
<script src="/assets/theme.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<a class="brand" href="/"><img src="/assets/icon.svg" alt="" width="26" height="26">Practice Automation</a>
<nav class="top-links" aria-label="Site"><a href="/">Pages</a><a href="/api-docs">API</a><a href="/guide">Guide</a><a href="https://github.com/o0lp/practice-automation">GitHub</a></nav>
<button type="button" class="quiet" id="theme-toggle">Dark theme</button>
</header>
<div class="shell">
<nav class="side" aria-label="Practice pages">${nav(path)}</nav>
<main id="main">
${main}
</main>
</div>
<footer class="bottom"><span>Your sandbox: <code id="sandbox-id" data-testid="sandbox-id"></code></span><button type="button" class="quiet" id="sandbox-reset" data-testid="sandbox-reset">Reset my data</button><span id="sandbox-status" role="status"></span></footer>
<script type="module" src="/assets/site.js"></script>
${scripts.map((src) => `<script type="module" src="${src}"></script>`).join('\n')}
<script type="module" src="/assets/ready.js"></script>
</body>
</html>
`;

const practicePage = (page) => layout({
  ...page,
  scripts: page.script ? [`/practice/${page.slug}.js`] : [],
  main: `<header class="intro"><p class="crumb">${groups.find((group) => group.id === page.category).name}</p><h1>${escape(page.title)}</h1><p>${escape(page.summary)}</p></header>
${page.body.trim()}
<aside class="scenarios" aria-labelledby="scenarios-title"><h2 id="scenarios-title">Things to test</h2><ul>
${page.scenarios.map((scenario) => `<li>${escape(scenario)}</li>`).join('\n')}
</ul></aside>`,
});

const homeList = groups.map((group) => `<section class="index-group" aria-labelledby="group-${group.id}"><h2 id="group-${group.id}">${group.name}</h2><ul>
${group.pages.map((page) => `<li data-page><a href="${page.path}">${escape(page.title)}</a><p>${escape(page.summary)}</p></li>`).join('\n')}
</ul></section>`).join('\n');

const dist = at('dist/');
await rm(dist, { recursive: true, force: true });
await mkdir(at('dist/practice'), { recursive: true });
await cp(at('site/assets'), at('dist/assets'), { recursive: true });
await cp(at('site/frames'), at('dist/frames'), { recursive: true });
for (const page of pages) {
  await writeFile(at(`dist/practice/${page.slug}.html`), practicePage(page));
  if (page.script) await cp(at(`site/pages/${page.slug}.js`), at(`dist/practice/${page.slug}.js`));
}

const fill = (text) => text.replaceAll('{{pages}}', homeList).replaceAll('{{pageCount}}', String(pages.length)).replaceAll('{{routeCount}}', String(allRoutes.length));
for (const [file, path] of [['home.html', '/'], ['guide.html', '/guide'], ['api-docs.html', '/api-docs'], ['404.html', '/404']]) {
  const { meta, body } = parse(file, await readFile(at(`site/${file}`), 'utf8'));
  await writeFile(at(`dist/${path === '/' ? 'index' : path.slice(1)}.html`), layout({ ...meta, path, main: fill(body) }));
}

await mkdir(at('dist/vendor'), { recursive: true });
for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js', 'LICENSE', 'NOTICE']) await cp(at(`node_modules/swagger-ui-dist/${file}`), at(`dist/vendor/${file === 'LICENSE' || file === 'NOTICE' ? `swagger-ui-${file}.txt` : file}`));

await writeFile(at('dist/openapi.json'), JSON.stringify(openApi(allRoutes, version), null, 2));
await writeFile(at('dist/catalog.json'), JSON.stringify({
  version,
  pages: pages.map(({ slug, title, category, summary, path, scenarios, testIds }) => ({ slug, title, category, summary, path, scenarios, testIds })),
}, null, 2));
await cp(at('site/_headers'), at('dist/_headers'));
await writeFile(at('dist/robots.txt'), 'User-agent: *\nDisallow: /api/\n');
console.log(`Built ${pages.length} practice pages and ${allRoutes.length} API routes.`);
