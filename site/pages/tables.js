import { $, $$, byId } from '/assets/site.js';

const table = byId('stock-table');
const body = $('tbody', table);
const headings = $$('th', $('thead', table));
headings.forEach((heading, column) => $('button', heading).addEventListener('click', () => {
  const direction = heading.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
  for (const other of headings) other.setAttribute('aria-sort', other === heading ? direction : 'none');
  const value = (row) => { const text = row.cells[column].textContent; const number = Number(text.replace(/[$,]/g, '')); return Number.isNaN(number) ? text : number; };
  const rows = [...body.rows].sort((a, b) => (value(a) > value(b) ? 1 : -1) * (direction === 'ascending' ? 1 : -1));
  body.append(...rows);
}));
