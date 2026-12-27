// Turns site/ into the static files in dist/, and writes the OpenAPI document from the API's own route definitions.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { allRoutes } from '../src/definitions.ts';
import { openApi } from '../src/openapi.ts';
import { PIPELINES } from './pipelines.mjs';

const SITE = 'https://practice-automation.o0lp.com';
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

const lessons = [];
for (const file of (await readdir(at('site/learn'))).filter((name) => name.endsWith('.html'))) {
  const { meta, body } = parse(file, await readFile(at(`site/learn/${file}`), 'utf8'));
  const slug = file.replace('.html', '');
  if (!meta.order || !meta.tasks?.length || !meta.quiz?.length) throw new Error(`${file} needs an order, tasks and a quiz.`);
  lessons.push({ slug, ...meta, path: `/learn/${slug}`, body });
}
lessons.sort((a, b) => a.order - b.order);

const nav = (current) => [{ id: 'learn', name: 'Learn', pages: lessons }, ...groups].map((group) => `
<details class="nav-group" data-testid="nav-${group.id}"${group.pages.some((page) => page.path === current) ? ' open' : ''}><summary data-testid="nav-${group.id}-summary">${group.name}</summary><ul data-testid="nav-${group.id}-list">
${group.pages.map((page) => `<li data-testid="nav-item"><a data-testid="nav-${page.slug}" href="${page.path}"${page.path === current ? ' aria-current="page"' : ''}>${escape(page.title)}</a></li>`).join('\n')}
</ul></details>`).join('');

// Where people read, visitors.js may count visits ('count') or also show ads ('ads'). Pages that tests work on never get it.
const visitors = new Map();
const listed = [];

const layout = ({ title, summary, path, main, scripts = [], head = '', audience }) => {
  if (audience) visitors.set(path, audience);
  if (path !== '/404') listed.push(path);
  return document({ title, summary, path, main, scripts, head: `${head}${path === '/404' ? '\n<meta name="robots" content="noindex">' : `
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Practice Automation">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(summary)}">
<meta property="og:url" content="${SITE}${path}">`}${audience ? `\n<script src="/assets/visitors.js" data-ads="${audience === 'ads'}" defer></script>` : ''}` });
};

const document = ({ title, summary, path, main, scripts, head }) => `<!doctype html>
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
<a class="skip" data-testid="skip-link" href="#main">Skip to content</a>
<header class="top" data-testid="site-header">
<a class="brand" data-testid="site-name" href="/"><img data-testid="site-logo" src="/assets/icon.svg" alt="" width="26" height="26">Practice Automation</a>
<nav class="top-links" data-testid="site-links" aria-label="Site"><a data-testid="site-learn" href="/learn">Learn</a><a data-testid="site-pages" href="/">Pages</a><a data-testid="site-api" href="/api-docs">API</a><a data-testid="site-guide" href="/guide">Guide</a><a data-testid="site-github" href="https://github.com/o0lp/practice-automation">GitHub</a></nav>
<button type="button" class="quiet" id="inspect-toggle" data-testid="inspect-toggle" aria-pressed="false">Inspect elements</button>
<button type="button" class="quiet" id="theme-toggle" data-testid="theme-toggle">Dark theme</button>
</header>
<div class="shell">
<nav class="side" data-testid="page-nav" aria-label="Practice pages">${nav(path)}</nav>
<main id="main" data-testid="main">
${main}
</main>
</div>
<footer class="bottom" data-testid="site-footer"><span>Your sandbox: <code id="sandbox-id" data-testid="sandbox-id"></code></span><button type="button" class="quiet" id="sandbox-reset" data-testid="sandbox-reset">Reset my data</button><span id="sandbox-status" data-testid="sandbox-status" role="status"></span><nav class="support" data-testid="support-links" aria-label="Support"><span data-testid="support-text">Free and open source. Support it:</span><a data-testid="github-sponsors" href="https://github.com/sponsors/o0lp">GitHub Sponsors</a><a data-testid="buy-me-a-coffee" href="https://buymeacoffee.com/greggismonb">Buy Me a Coffee</a></nav></footer>
<script type="module" src="/assets/site.js"></script>
<script type="module" src="/assets/inspect.js"></script>
${scripts.map((src) => `<script type="module" src="${src}"></script>`).join('\n')}
<script type="module" src="/assets/ready.js"></script>
</body>
</html>
`;

const intro = (crumb, page) => `<header class="intro" data-testid="page-intro"><p class="crumb" data-testid="page-crumb">${crumb}</p><h1 data-testid="page-title">${escape(page.title)}</h1><p data-testid="page-summary">${escape(page.summary)}</p></header>`;

/** A list with checkboxes. site.js remembers what the visitor ticked. Their names are short, so a search by label for something on the page doesn't find them. */
const checklist = (id, title, name, items) => `<aside class="scenarios" data-testid="${id}s" aria-labelledby="${id}s-title"><h2 id="${id}s-title" data-testid="${id}s-title">${title}</h2><ul class="checks" data-testid="${id}s-list">
${items.map((item, index) => `<li data-testid="${id}"><input type="checkbox" data-check aria-label="${name} ${index + 1}" data-testid="${id}-done"><span data-testid="${id}-text">${item}</span></li>`).join('\n')}
</ul></aside>`;

const practicePage = (page) => layout({
  ...page,
  scripts: page.script ? [`/practice/${page.slug}.js`] : [],
  main: `${intro(groups.find((group) => group.id === page.category).name, page)}
${page.body.trim()}
${checklist('scenario', 'Things to test', 'Test', page.scenarios.map(escape))}`,
});

// Lessons show code from the projects in examples/, which CI runs, so the site never teaches code that doesn't work.
const examples = JSON.parse(await readFile(at('examples/examples.json'), 'utf8'));
const snippets = {};
for (const variant of Object.keys(examples)) {
  for (const file of (await readdir(at(`examples/${variant}`), { recursive: true })).sort()) {
    if (/(^|[\\/])(node_modules|bin|obj|target|\.venv)[\\/]/.test(file) || !/\.(cs|ts|js|py|java|ini|properties)$/.test(file)) continue;
    const source = (await readFile(at(`examples/${variant}/${file}`), 'utf8')).replaceAll('\r\n', '\n');
    for (const [, name, code] of source.matchAll(/^ *(?:\/\/|#) lesson:([\w-]+)\n([\s\S]*?)^ *(?:\/\/|#) end:\1$/gm)) {
      const indent = Math.min(...code.split('\n').filter((line) => line.trim()).map((line) => line.match(/^ */)[0].length));
      (snippets[name] ??= []).push({ variant, file: file.replaceAll('\\', '/'), code: code.split('\n').map((line) => line.slice(indent)).join('\n').trim() });
    }
  }
}

const slugify = (text) => text.toLowerCase().replace(/<[^>]+>|&\w+;/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const variantOptions = (keys) => [...new Set(keys.map((key) => examples[key].language))].map((language) => `<optgroup label="${language}">${keys.filter((key) => examples[key].language === language).map((key) => `<option value="${key}" data-testid="code-option">${language} with ${examples[key].tool}</option>`).join('')}</optgroup>`).join('');

/** One block of code with a menu for the language. Pipelines have a second menu. */
function codeBlock(id, versions) {
  const variants = [...new Set(versions.map(({ variant }) => variant))];
  const systems = [...new Set(versions.map(({ system }) => system).filter(Boolean))];
  const label = ({ variant, system }) => [system, `${examples[variant].language} with ${examples[variant].tool}`].filter(Boolean).join(', ');
  return `<div class="code" data-testid="code-${id}"><div class="code-bar" data-testid="code-bar">${variants.length > 1 ? `<select data-testid="code-language" data-choose="language" aria-label="Language and tool">${variantOptions(variants)}</select>` : `<span class="tag" data-testid="code-only">${label(versions[0])}</span>`}${systems.length ? `<select data-testid="code-system" data-choose="system" aria-label="Pipeline system">${systems.map((system) => `<option data-testid="code-option">${system}</option>`).join('')}</select>` : ''}<button type="button" class="quiet copy" data-testid="code-copy" data-copy>Copy</button></div>
${versions.map((version, index) => `<div data-testid="code-version"${index ? ' hidden' : ''} data-language="${version.variant}"${version.system ? ` data-system="${version.system}"` : ''}>${version.file ? `<p class="hint" data-testid="code-file">${version.file}</p>` : ''}<pre tabindex="0" data-testid="code-text" role="region" aria-label="Code for ${label(version)}"><code>${escape(version.code)}</code></pre></div>`).join('\n')}</div>`;
}

const COMMANDS = {
  create: ({ create }) => create.join('\n'),
  template: ({ template }) => template?.join('\n'),
  run: ({ all, one, smoke }) => `# Everything\n${all}\n\n# Only the smoke tests\n${smoke}\n\n# Only the tests about the cart\n${one}`,
};

/** Fills {{code:name}}, {{commands:name}} and {{pipelines}} in a lesson. */
const fillLesson = (slug, body) => body
  .replace(/\{\{code:([\w-]+)\}\}/g, (_, name) => {
    if (!snippets[name]) throw new Error(`${slug} uses the example ${name}, which is not in examples/.`);
    return codeBlock(name, snippets[name]);
  })
  .replace(/\{\{commands:(\w+)\}\}/g, (_, name) => codeBlock(name, Object.entries(examples).map(([variant, example]) => ({ variant, code: COMMANDS[name](example) })).filter(({ code }) => code)))
  .replace('{{pipelines}}', () => codeBlock('pipelines', Object.entries(examples).flatMap(([variant, example]) => Object.entries(PIPELINES).map(([system, write]) => ({ variant, system, code: write(example) })))));

/** Gives every element in written text a test id, so authors don't have to. */
function withTestIds(html) {
  const names = { p: 'text', ul: 'list', ol: 'list', li: 'item', table: 'table', thead: 'table-head', tbody: 'table-body', tr: 'row', th: 'header', td: 'cell' };
  return html
    .replace(/<(h2|h3|a)((?: [^>]*)?)>([\s\S]*?)<\/\1>/g, (all, tag, attributes, text) => attributes.includes('data-testid') ? all : `<${tag} data-testid="${slugify(text)}-${tag === 'a' ? 'link' : 'heading'}"${attributes}>${text}</${tag}>`)
    .replace(/<(p|ul|ol|li|table|thead|tbody|tr|th|td)((?: [^>]*)?)>/g, (all, tag, attributes) => attributes.includes('data-testid') ? all : `<${tag} data-testid="${names[tag]}"${attributes}>`);
}

const quiz = (questions) => `<section class="card" data-testid="quiz"><h2 data-testid="quiz-title">Check yourself</h2>
${questions.map(({ question, options, answer, why }, index) => `<fieldset class="question" data-testid="question" data-answer="${answer}"><legend data-testid="question-text">${question}</legend>
${options.map((option, choice) => `<label class="choice" data-testid="option-label"><input type="radio" name="question-${index}" value="${choice}" data-testid="option"><span>${option}</span></label>`).join('\n')}
<p class="answer" role="status" data-testid="question-result" data-why="${escape(why)}"></p></fieldset>`).join('\n')}</section>`;

function lessonPage(lesson, index) {
  const [before, after] = [lessons[index - 1], lessons[index + 1]];
  return layout({
    ...lesson,
    // A lesson with its own script has exercises that people automate, so it stays free of ads.
    audience: lesson.script ? undefined : 'ads',
    scripts: ['/assets/learn.js', ...(lesson.script ? [`/learn/${lesson.slug}.js`] : [])],
    main: `${intro(`Lesson ${index + 1} of ${lessons.length}`, lesson)}
<div class="prose lesson" data-testid="lesson" data-lesson="${lesson.slug}">
${withTestIds(fillLesson(lesson.slug, lesson.body.trim()))}
</div>
${quiz(lesson.quiz)}
${checklist('task', 'Your turn', 'Task', lesson.tasks.map(withTestIds))}
<div class="row lesson-end" data-testid="lesson-end"><button type="button" id="lesson-done" data-testid="lesson-done" aria-pressed="false">Mark as done</button>${before ? `<a data-testid="previous-lesson" href="${before.path}">Previous: ${escape(before.title)}</a>` : ''}${after ? `<a data-testid="next-lesson" href="${after.path}">Next: ${escape(after.title)}</a>` : ''}</div>`,
  });
}

const lessonList = `<ol class="lessons" data-testid="lessons">
${lessons.map((lesson) => `<li data-testid="lesson-item" data-lesson-link="${lesson.slug}"><a data-testid="lesson-${lesson.slug}" href="${lesson.path}">${escape(lesson.title)}</a> <span class="tag" data-testid="lesson-state" hidden>Done</span><p data-testid="lesson-summary">${escape(lesson.summary)}</p></li>`).join('\n')}
</ol>`;

const homeList = groups.map((group) => `<section class="index-group" data-testid="group-${group.id}" aria-labelledby="group-${group.id}"><h2 id="group-${group.id}" data-testid="group-${group.id}-title">${group.name}</h2><ul data-testid="group-${group.id}-list">
${group.pages.map((page) => `<li data-page data-testid="page-item"><a data-testid="page-${page.slug}" href="${page.path}">${escape(page.title)}</a><p data-testid="page-item-summary">${escape(page.summary)}</p></li>`).join('\n')}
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

await mkdir(at('dist/learn'), { recursive: true });
for (const [index, lesson] of lessons.entries()) {
  await writeFile(at(`dist/learn/${lesson.slug}.html`), lessonPage(lesson, index));
  if (lesson.script) await cp(at(`site/learn/${lesson.slug}.js`), at(`dist/learn/${lesson.slug}.js`));
}

const fill = (text) => text.replaceAll('{{lessons}}', lessonList).replaceAll('{{languages}}', variantOptions(Object.keys(examples))).replaceAll('{{lessonCount}}', String(lessons.length)).replaceAll('{{pages}}', homeList).replaceAll('{{pageCount}}', String(pages.length)).replaceAll('{{routeCount}}', String(allRoutes.length));
for (const [file, path, audience] of [['home.html', '/', 'count'], ['learn.html', '/learn', 'ads'], ['guide.html', '/guide', 'ads'], ['api-docs.html', '/api-docs'], ['404.html', '/404']]) {
  const { meta, body } = parse(file, await readFile(at(`site/${file}`), 'utf8'));
  await writeFile(at(`dist/${path === '/' ? 'index' : path.slice(1)}.html`), layout({ ...meta, path, audience, main: withTestIds(fill(body)) }));
}

await mkdir(at('dist/vendor'), { recursive: true });
for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js', 'LICENSE', 'NOTICE']) await cp(at(`node_modules/swagger-ui-dist/${file}`), at(`dist/vendor/${file === 'LICENSE' || file === 'NOTICE' ? `swagger-ui-${file}.txt` : file}`));

await writeFile(at('dist/openapi.json'), JSON.stringify(openApi(allRoutes, version), null, 2));
await writeFile(at('dist/catalog.json'), JSON.stringify({
  version,
  pages: pages.map(({ slug, title, category, summary, path, scenarios, testIds }) => ({ slug, title, category, summary, path, scenarios, testIds })),
  lessons: lessons.map(({ slug, title, summary, path }) => ({ slug, title, summary, path })),
}, null, 2));
const GOOGLE = 'https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com';
const POLICIES = {
  count: `default-src 'self'; script-src 'self' https://o0lp.com ${GOOGLE}; style-src 'self' 'unsafe-inline' https://o0lp.com; img-src 'self' data: ${GOOGLE}; connect-src 'self' ${GOOGLE}; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'`,
  // AdSense loads from addresses that Google doesn't publish, so a page with ads can't list them.
  ads: "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
};
// Cloudflare applies rules in alphabetical order, and a rule can only replace what an earlier one set.
// “/” comes before “/*”, so the home page needs its full address. `wrangler dev` answers as that address too.
await writeFile(at('dist/_headers'), `${(await readFile(at('site/_headers'), 'utf8')).trimEnd()}\n${[...visitors].map(([path, audience]) => `
${path === '/' ? `${SITE}/` : path}
  ! Content-Security-Policy
  ! Referrer-Policy
  Content-Security-Policy: ${POLICIES[audience]}
  Referrer-Policy: strict-origin-when-cross-origin
`).join('')}`);
await writeFile(at('dist/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.sort().map((path) => `<url><loc>${SITE}${path}</loc></url>`).join('\n')}\n</urlset>\n`);
await writeFile(at('dist/robots.txt'), `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Built ${pages.length} practice pages, ${lessons.length} lessons and ${allRoutes.length} API routes.`);
