import { $$, byId, h, on, say } from '/assets/site.js';

on('fruit', 'change', ({ target }) => say('fruit-result', target.value ? `You chose ${target.selectedOptions[0].text}.` : ''));
on('languages', 'change', ({ target }) => say('languages-result', [...target.selectedOptions].map((option) => option.text).join(', ')));

const CITIES = { Canada: ['Montreal', 'Toronto', 'Vancouver'], Japan: ['Kyoto', 'Osaka', 'Tokyo'], Kenya: ['Kisumu', 'Mombasa', 'Nairobi'] };
on('country', 'change', ({ target }) => {
  const town = byId('town');
  const cities = CITIES[target.value] ?? [];
  town.replaceChildren(h('option', { value: '', 'data-testid': 'town-option' }, cities.length ? 'Choose a city' : 'Choose a country first'), ...cities.map((city) => h('option', { 'data-testid': 'town-option' }, city)));
  town.disabled = cities.length === 0;
  say('town-result', '');
});
on('town', 'change', ({ target }) => say('town-result', target.value ? `${target.value}, ${byId('country').value}` : ''));

const COLOURS = ['Amber', 'Black', 'Blue', 'Brown', 'Green', 'Indigo', 'Orange', 'Purple', 'Red', 'Teal', 'White', 'Yellow'];
const input = byId('colour');
const list = byId('colour-list');
let active = -1;

function highlight(index) {
  const options = $$('[role=option]', list);
  active = options.length ? (index + options.length) % options.length : -1;
  options.forEach((option, i) => option.setAttribute('aria-selected', String(i === active)));
  options[active]?.scrollIntoView({ block: 'nearest' });
  if (options[active]) input.setAttribute('aria-activedescendant', options[active].id);
  else input.removeAttribute('aria-activedescendant');
}
function close() {
  list.hidden = true;
  input.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
}
function choose(colour) { input.value = colour; say('colour-result', `You chose ${colour}.`); close(); }
function open() {
  const matches = COLOURS.filter((colour) => colour.toLowerCase().includes(input.value.toLowerCase()));
  list.replaceChildren(...matches.map((colour) => h('li', { role: 'option', 'data-testid': `colour-option-${colour}`, id: `colour-${colour}`, onmousedown: (event) => { event.preventDefault(); choose(colour); } }, colour)));
  if (!matches.length) list.append(h('li', { 'data-testid': 'colour-no-match' }, 'No colours match'));
  list.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  highlight(matches.length ? 0 : -1);
}
input.addEventListener('focus', open);
input.addEventListener('click', open);
input.addEventListener('input', open);
input.addEventListener('blur', close);
input.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (list.hidden) open(); else highlight(active + (event.key === 'ArrowDown' ? 1 : -1));
  } else if (event.key === 'Enter' && !list.hidden && active >= 0) choose($$('[role=option]', list)[active].textContent);
  else if (event.key === 'Escape') close();
});
