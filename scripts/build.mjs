// Turns site/ into the static files in dist/, and writes the OpenAPI document from the API's own route definitions.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mermaid from 'mermaid';
import { allRoutes } from '../src/definitions.ts';
import { openApi } from '../src/openapi.ts';
import { writeSitemap } from './dates.mjs';
import { PIPELINES } from './pipelines.mjs';

const root = new URL('../', import.meta.url);
const at = (path) => new URL(path, root);
const { version, homepage: SITE } = JSON.parse(await readFile(at('package.json'), 'utf8'));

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

// Pages that explain, such as the glossary. Each is at the top level of the site: /glossary.
const reference = [];
for (const file of (await readdir(at('site/reference'))).filter((name) => name.endsWith('.html'))) {
  const { meta, body } = parse(file, await readFile(at(`site/reference/${file}`), 'utf8'));
  const slug = file.replace('.html', '');
  reference.push({ slug, ...meta, path: `/${slug}`, body });
}
reference.sort((a, b) => a.order - b.order);

const glossary = JSON.parse(await readFile(at('site/reference/glossary.json'), 'utf8'));
const terms = glossary.flatMap((topic) => topic.terms);
for (const page of reference) page.summary = page.summary.replace('{{termCount}}', String(terms.length));

const nav = (current) => [{ id: 'learn', name: 'Learn', pages: lessons }, { id: 'reference', name: 'Testing explained', pages: reference }, ...groups].map((group) => `
<details class="nav-group" data-testid="nav-${group.id}"${group.pages.some((page) => page.path === current) ? ' open' : ''}><summary data-testid="nav-${group.id}-summary">${group.name}</summary><ul data-testid="nav-${group.id}-list">
${group.pages.map((page) => `<li data-testid="nav-item"><a data-testid="nav-${page.slug}" href="${page.path}"${page.path === current ? ' aria-current="page"' : ''}>${escape(page.title)}</a></li>`).join('\n')}
</ul></details>`).join('');

// The same id as in config.json of o0lp-site. It isn't a secret. Google asks for it at every domain that has ads.
const ADSENSE = 'ca-pub-5584593200127645';
const languages = 'C#, Java, Python, TypeScript and JavaScript';

/** What search engines and link previews read. `data` is a schema.org object. */
function searchTags({ searchTitle, description, path, data }) {
  const tags = { 'og:site_name': 'Testers Playground', 'og:type': 'website', 'og:title': searchTitle, 'og:description': description, 'og:url': SITE + path, 'og:image': `${SITE}/assets/share.png`, 'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': 'Testers Playground: learn and practise test automation' };
  return `<link rel="canonical" href="${SITE}${path}">
${Object.entries(tags).map(([name, content]) => `<meta property="${name}" content="${escape(content)}">`).join('\n')}
<meta name="twitter:card" content="summary_large_image">${path === '/' ? `\n<meta name="google-adsense-account" content="${ADSENSE}">` : ''}${data ? `\n<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data }).replaceAll('<', '\\u003c')}</script>` : ''}`;
}

const breadcrumbs = (...steps) => ({ '@type': 'BreadcrumbList', itemListElement: steps.map(([name, path], index) => ({ '@type': 'ListItem', position: index + 1, name, item: SITE + path })) });

// Pages with ads. visitors.js counts visits there too, because one question to visitors in Europe has to cover both.
const adPages = [];

const layout = ({ title, summary, path, main, ads = false, scripts = [], searchTitle = `${title} | Testers Playground`, description = summary, data }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(searchTitle)}</title>
<meta name="description" content="${escape(description)}">
${path === '/404' ? '<meta name="robots" content="noindex">' : searchTags({ searchTitle, description, path, data })}
<link rel="icon" href="/assets/icon-192.png" type="image/png" sizes="192x192">
<link rel="stylesheet" href="/assets/site.css">
<script src="/assets/theme.js"></script>
</head>
<body>
<a class="skip" data-testid="skip-link" href="#main">Skip to content</a>
<header class="top" data-testid="site-header">
<a class="brand" data-testid="site-name" href="/"><svg class="logo" data-testid="site-logo" viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><rect width="32" height="32" rx="7"/><path d="M8 9h11M8 16h6"/><path d="m12 22 4 4 9-12"/></svg>Testers Playground</a>
<nav class="top-links" data-testid="site-links" aria-label="Site"><a data-testid="site-learn" href="/learn">Learn</a><a data-testid="site-glossary" href="/glossary">Glossary</a><a data-testid="site-pages" href="/">Pages</a><a data-testid="site-api" href="/api-docs">API</a><a data-testid="site-guide" href="/guide">Guide</a><a data-testid="site-github" href="https://github.com/o0lp/practice-automation">GitHub</a></nav>
<button type="button" class="quiet" id="inspect-toggle" data-testid="inspect-toggle" aria-pressed="false">Inspect elements</button>
<button type="button" class="quiet" id="theme-toggle" data-testid="theme-toggle">Dark theme</button>
</header>
<div class="shell">
<nav class="side" data-testid="page-nav" aria-label="Practice pages">${nav(path)}</nav>
<main id="main" data-testid="main">
${main}
</main>
</div>
<footer class="bottom" data-testid="site-footer"><span>Your sandbox: <code id="sandbox-id" data-testid="sandbox-id"></code></span><button type="button" class="quiet" id="sandbox-reset" data-testid="sandbox-reset">Reset my data</button><span id="sandbox-status" data-testid="sandbox-status" role="status"></span><nav class="support" data-testid="support-links" aria-label="Support"><span data-testid="support-text">Free and open source. Support it:</span><a data-testid="github-sponsors" href="https://github.com/sponsors/o0lp">GitHub Sponsors</a><a data-testid="buy-me-a-coffee" href="https://buymeacoffee.com/greggismonb">Buy Me a Coffee</a></nav><a data-testid="contact-link" href="https://o0lp.com/contact?about=practice-automation">Contact and feedback</a><a data-testid="legal-link" href="https://o0lp.com/legal#practice-automation">Legal and disclaimers</a><a data-testid="privacy-link" href="https://o0lp.com/privacy">Privacy policy</a><span data-testid="copyright">© 2026 o0lp</span></footer>
<script type="module" src="/assets/site.js"></script>
<script type="module" src="/assets/inspect.js"></script>
<script type="module" src="/assets/${ads ? 'visitors' : 'analytics'}.js"></script>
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
  searchTitle: `${page.title}: test automation practice | Testers Playground`,
  description: `${page.summary} A free page to practise test automation with Selenium, Playwright, Cypress or any other tool.`,
  data: breadcrumbs(['Practice pages', '/'], [page.title, page.path]),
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
  // A lesson with its own script has exercises that people automate, so it stays free of ads.
  const ads = !lesson.script;
  if (ads) adPages.push(lesson.path);
  const [before, after] = [lessons[index - 1], lessons[index + 1]];
  return layout({
    ...lesson,
    ads,
    searchTitle: `${lesson.title}: test automation course | Testers Playground`,
    description: `${lesson.summary} A free lesson with code in ${languages}.`,
    data: breadcrumbs(['Learn', '/learn'], [lesson.title, lesson.path]),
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

// Mermaid draws in Node, so visitors load no script for it. Its colours come from the --mermaid-* properties in site.css, which follow the theme.
// Arial and its free twin Liberation Sans have the same widths, so the text fits its boxes on every computer.
mermaid.initialize({ deterministic: true, theme: 'base', themeVariables: { fontFamily: 'Arial, Liberation Sans, Helvetica, sans-serif' }, flowchart: { wrappingWidth: 300 }, block: { padding: 16 } });

/** Draws site/diagrams/<name>.mmd, with a caption and its source. The file starts with an alt and a caption comment. */
async function diagram(name) {
  const file = (await readFile(at(`site/diagrams/${name}.mmd`), 'utf8')).replaceAll('\r\n', '\n');
  const [, alt, caption, source] = file.match(/^%% alt: (.+)\n%% caption: (.+)\n([\s\S]+)$/) ?? [];
  if (!source) throw new Error(`${name}.mmd must start with an alt and a caption comment.`);
  const { svg, width, warnings } = await mermaid.render(`diagram-${name}`, source);
  if (warnings.length) throw new Error(`${name}.mmd: ${warnings.map(({ message }) => message).join(' ')}`);
  return `<figure class="diagram" data-testid="diagram-${name}"><div class="scroll" tabindex="0" role="region" aria-label="Diagram: ${escape(caption)}" data-testid="diagram-view">${svg.replace('style="', `style="min-width:${Math.round(width * 0.65)}px;`).replace('<svg ', `<svg data-testid="diagram-image" aria-label="${escape(alt)}" `)}</div>
<figcaption data-testid="diagram-caption">${escape(caption)}</figcaption>
<details data-testid="diagram-source"><summary data-testid="diagram-source-summary">Mermaid source</summary><div class="stack"><pre tabindex="0" role="region" aria-label="Mermaid source: ${escape(caption)}" data-testid="diagram-source-text"><code>${escape(source.trim())}</code></pre><button type="button" class="quiet" data-testid="diagram-copy" data-copy-diagram>Copy</button></div></details></figure>`;
}

/** Fills {{diagram:name}}. Runs last, so that nothing else rewrites the drawing. */
async function fillDiagrams(html) {
  const names = [...new Set([...html.matchAll(/\{\{diagram:([\w-]+)\}\}/g)].map(([, name]) => name))];
  const drawn = Object.fromEntries(await Promise.all(names.map(async (name) => [name, await diagram(name)])));
  return html.replace(/\{\{diagram:([\w-]+)\}\}/g, (_, name) => drawn[name]);
}

/** The glossary, from site/reference/glossary.json. The id of a term is its address, so it never changes. */
function glossaryList() {
  const byId = new Map(terms.map((term) => [term.id, term]));
  const ids = [...glossary, ...terms].map(({ id }) => id);
  const twice = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (twice.length) throw new Error(`The glossary uses an id twice: ${twice.join(', ')}.`);
  const names = new Map([...pages.map((page) => [page.path, page.title]), ...lessons.map((lesson) => [lesson.path, `Lesson: ${lesson.title}`])]);
  const link = (id, from) => {
    if (!byId.has(id)) throw new Error(`${from} in the glossary points to ${id}, which isn’t there.`);
    return `<a data-testid="term-related" href="#${id}">${byId.get(id).term}</a>`;
  };
  const place = (target, from) => {
    const [name, path] = Array.isArray(target) ? target : [names.get(target), target];
    if (!name) throw new Error(`${from} in the glossary points to ${path}, which isn’t there.`);
    return `<a data-testid="term-try" href="${path}">${escape(name)}</a>`;
  };
  const row = (id, name, text) => `<div><dt data-testid="term-${id}-label">${name}</dt><dd data-testid="term-${id}">${text}</dd></div>`;
  const entry = (term) => {
    for (const key of ['id', 'term', 'what', 'when', 'how', 'see']) if (!term[key]) throw new Error(`${term.id} in the glossary has no ${key}.`);
    return `<article class="term" id="${term.id}" data-term data-testid="term" aria-labelledby="${term.id}-name"><h3 id="${term.id}-name" data-testid="term-name"><a data-testid="term-link" href="#${term.id}">${term.term}</a></h3>${term.also ? `<p class="hint" data-testid="term-also">Also: ${term.also.join(', ')}</p>` : ''}
<p data-testid="term-what">${term.what}</p>
<dl data-testid="term-details">${row('when', 'When', term.when)}${row('how', 'How', term.how)}${term.try ? row('practice', 'Try it', term.try.map((target) => place(target, term.id)).join(', ')) : ''}${row('see', 'See also', term.see.map((id) => link(id, term.id)).join(', '))}</dl></article>${term.diagram ? `\n{{diagram:${term.diagram}}}` : ''}`;
  };
  return `<div class="row glossary-filter" data-testid="glossary-filter"><label for="term-filter" data-testid="term-filter-label">Find a term</label><input id="term-filter" type="search" placeholder="smoke, mock, flaky…" data-testid="term-filter"><label for="term-topic" data-testid="term-topic-label">Topic</label><select id="term-topic" data-testid="term-topic"><option value="" data-testid="term-topic-option">All topics</option>${glossary.map(({ id, name }) => `<option value="${id}" data-testid="term-topic-option">${name}</option>`).join('')}</select><span id="term-status" role="status" data-testid="term-status">${terms.length} terms</span></div>
<details class="term-index" data-testid="term-index"><summary data-testid="term-index-summary">All terms from A to Z</summary><ul data-testid="term-index-list">${[...terms].sort((a, b) => a.term.localeCompare(b.term, 'en')).map((term) => `<li data-testid="term-index-item"><a data-testid="term-index-link" href="#${term.id}">${term.term}</a></li>`).join('')}</ul></details>
${glossary.map((topic) => `<section class="topic" data-topic="${topic.id}" data-testid="topic-${topic.id}" aria-labelledby="${topic.id}"><h2 id="${topic.id}" data-testid="topic-name">${topic.name}</h2><p data-testid="topic-intro">${topic.intro}</p>
${topic.diagram ? `{{diagram:${topic.diagram}}}\n` : ''}${topic.terms.map(entry).join('\n')}</section>`).join('\n')}`;
}

/** A page from site/reference. Headings get an id, and a page with several gets a table of contents. */
async function referencePage(page) {
  adPages.push(page.path);
  const isGlossary = page.slug === 'glossary';
  const headings = [];
  const body = page.body.trim().replace(/<h2>(.*?)<\/h2>/g, (_, text) => { headings.push([slugify(text), text]); return `<h2 id="${slugify(text)}">${text}</h2>`; });
  const contents = headings.length ? `<nav class="contents" aria-label="On this page" data-testid="contents"><p data-testid="contents-title">On this page</p><ul data-testid="contents-list">${headings.map(([id, text]) => `<li data-testid="contents-item"><a data-testid="contents-link" href="#${id}">${text}</a></li>`).join('')}</ul></nav>\n` : '';
  const sources = page.sources ? `\n<h2 id="sources">Sources</h2>\n<ul>${page.sources.map(([name, href]) => `<li><a href="${href}">${name}</a></li>`).join('')}</ul>` : '';
  const text = withTestIds(fillLesson(page.slug, body + sources).replace('{{glossary}}', () => glossaryList()));
  const plain = (html) => html.replace(/<[^>]+>/g, '');
  return layout({
    ...page,
    ads: true,
    description: isGlossary ? page.summary : `${page.summary} With diagrams and examples.`,
    data: isGlossary
      ? { '@type': 'DefinedTermSet', name: page.title, url: SITE + page.path, inLanguage: 'en', hasDefinedTerm: terms.map((term) => ({ '@type': 'DefinedTerm', name: term.term, ...(term.also && { alternateName: term.also }), description: plain(term.what), url: `${SITE}${page.path}#${term.id}` })) }
      : breadcrumbs([reference[0].title, reference[0].path], [page.title, page.path]),
    scripts: ['/assets/learn.js', '/assets/reference.js'],
    main: `${intro('Testing explained', page)}
<div class="prose reference" data-testid="reference">
${contents}${await fillDiagrams(text)}
</div>`,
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

for (const page of reference) await writeFile(at(`dist/${page.slug}.html`), await referencePage(page));

const fill = (text) => text.replaceAll('{{lessons}}', lessonList).replaceAll('{{languages}}', variantOptions(Object.keys(examples))).replaceAll('{{lessonCount}}', String(lessons.length)).replaceAll('{{pages}}', homeList).replaceAll('{{pageCount}}', String(pages.length)).replaceAll('{{routeCount}}', String(allRoutes.length));
const DATA = {
  '/': { '@type': 'WebSite', name: 'Testers Playground', url: `${SITE}/` },
  '/learn': { '@type': 'Course', name: 'Learn test automation', description: `From an empty folder to full regression in a pipeline, in ${lessons.length} lessons with code in ${languages}.`, url: `${SITE}/learn`, isAccessibleForFree: true, inLanguage: 'en', provider: { '@type': 'Organization', name: 'Testers Playground', url: `${SITE}/` } },
};
for (const [file, path] of [['home.html', '/'], ['learn.html', '/learn'], ['guide.html', '/guide'], ['api-docs.html', '/api-docs'], ['404.html', '/404']]) {
  const { meta, body } = parse(file, await readFile(at(`site/${file}`), 'utf8'));
  const ads = path === '/learn' || path === '/guide';
  if (ads) adPages.push(path);
  await writeFile(at(`dist/${path === '/' ? 'index' : path.slice(1)}.html`), layout({ ...meta, summary: fill(meta.summary), path, ads, scripts: path === '/' ? ['/assets/first-visit.js'] : [], main: withTestIds(fill(body)), data: DATA[path] }));
}

await mkdir(at('dist/vendor'), { recursive: true });
for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js', 'LICENSE', 'NOTICE']) await cp(at(`node_modules/swagger-ui-dist/${file}`), at(`dist/vendor/${file === 'LICENSE' || file === 'NOTICE' ? `swagger-ui-${file}.txt` : file}`));

await writeFile(at('dist/openapi.json'), JSON.stringify(openApi(allRoutes, version), null, 2));
await writeFile(at('dist/catalog.json'), JSON.stringify({
  version,
  pages: pages.map(({ slug, title, category, summary, path, scenarios, testIds }) => ({ slug, title, category, summary, path, scenarios, testIds })),
  lessons: lessons.map(({ slug, title, summary, path }) => ({ slug, title, summary, path })),
  reference: reference.map(({ slug, title, summary, path }) => ({ slug, title, summary, path })),
}, null, 2));
// AdSense loads from addresses that Google doesn't publish, so a page with ads can't list them.
await writeFile(at('dist/_headers'), `${(await readFile(at('site/_headers'), 'utf8')).trimEnd()}\n${adPages.map((path) => `
${path}
  ! Content-Security-Policy
  ! Referrer-Policy
  Content-Security-Policy: object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'
  Referrer-Policy: strict-origin-when-cross-origin
`).join('')}`);
const indexed = ['/', '/learn', '/guide', '/api-docs', ...reference.map(({ path }) => path), ...lessons.map(({ path }) => path), ...pages.map(({ path }) => path)];
await writeSitemap({ address: SITE, out: fileURLToPath(dist), files: Object.fromEntries(indexed.map((path) => [path, path === '/' ? 'index.html' : `${path.slice(1)}.html`])) });
await writeFile(at('dist/robots.txt'), `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
await writeFile(at('dist/ads.txt'), `google.com, ${ADSENSE.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
console.log(`Built ${pages.length} practice pages, ${lessons.length} lessons, ${reference.length} reference pages and ${allRoutes.length} API routes.`);
