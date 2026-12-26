import { $, h, saved } from '/assets/site.js';
import { copy } from '/assets/learn.js';

const KEY = 'bug-report';
const FIELDS = ['title', 'where', 'steps', 'expected', 'actual', 'often', 'severity', 'evidence'];
const EXAMPLE = {
  title: 'Order of exactly 10 tickets gets no group discount',
  where: 'Practice site, Bug hunt page, Chrome on Windows 11',
  steps: 'Open /practice/bug-hunt\nEnter 30 as the age and 10 as the number of tickets\nPress Calculate',
  expected: '$180.00. The rules on the page say that orders of 10 or more tickets get 10% off.',
  actual: '$200.00. With 11 tickets the discount works, so it seems to start one ticket too late.',
  often: 'Every time',
  severity: 'Major: an important function gives a wrong result',
  evidence: 'Failing test: “10 tickets get 10% off”. Screenshot attached.',
};
const form = $('#report-form');
const read = () => Object.fromEntries(FIELDS.map((name) => [name, form.elements[name].value.trim()]));
const steps = (report) => report.steps.split('\n').map((line) => line.replace(/^\s*(\d+[.)]|[-*])\s*/, '').trim()).filter(Boolean);

const CHECKS = [
  ['The title says what happens and when', (report) => report.title.split(/\s+/).length >= 5 && !/urgent|!!/i.test(report.title)],
  ['It says where you saw it', (report) => report.where.length > 5],
  ['It has at least two steps', (report) => steps(report).length >= 2],
  ['The steps or the result name exact values', (report) => /\d|["“‘]/.test(report.steps + report.actual)],
  ['It says what should happen', (report) => report.expected.length > 5],
  ['It says what happens instead, and more than “it doesn’t work”', (report) => report.actual.length > 10 && report.actual !== report.expected && !/^(it )?(does ?n[o’']t work|is broken)\.?$/i.test(report.actual)],
  ['It says how often', (report) => report.often],
  ['It has a severity', (report) => report.severity],
  ['It has evidence', (report) => report.evidence],
];

function write(report) {
  const part = (title, text) => `## ${title}\n\n${text || '…'}\n`;
  return [`# ${report.title || '…'}\n`, `**Where:** ${report.where || '…'}  \n**How often:** ${report.often || '…'}  \n**Severity:** ${report.severity || '…'}\n`,
    part('Steps', steps(report).map((step, index) => `${index + 1}. ${step}`).join('\n')), part('Expected', report.expected), part('Actual', report.actual), part('Evidence', report.evidence)].join('\n');
}
function draw() {
  const report = read();
  saved.set(KEY, report);
  $('#report-preview').textContent = write(report);
  $('#report-checks').replaceChildren(...CHECKS.map(([label, passes]) => {
    const passed = Boolean(passes(report));
    return h('li', { 'data-testid': 'report-check', 'data-passed': String(passed) }, passed ? '✓ ' : '○ ', label, h('span', { class: 'vh', 'data-testid': 'report-check-state' }, passed ? ', done' : ', missing'));
  }));
}
function fill(report) { for (const name of FIELDS) form.elements[name].value = report[name] ?? ''; draw(); }

form.addEventListener('input', draw);
form.addEventListener('submit', (event) => event.preventDefault());
$('#report-example').addEventListener('click', () => fill(EXAMPLE));
$('#report-clear').addEventListener('click', () => fill({}));
$('#report-copy').addEventListener('click', ({ currentTarget }) => copy(currentTarget, write(read())));
$('#report-download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([write(read())], { type: 'text/markdown' }));
  h('a', { href: url, download: 'bug-report.md' }).click();
  URL.revokeObjectURL(url);
});
fill(saved.get(KEY, {}));
