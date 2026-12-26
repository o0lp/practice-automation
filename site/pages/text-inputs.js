import { $$, byId, on, say } from '/assets/site.js';

for (const input of $$('.card:first-of-type input')) {
  input.addEventListener('input', () => say('echo', `${input.labels[0].textContent}: ${input.value}`));
}

on('masked', 'input', ({ target }) => {
  const digits = target.value.replace(/\D/g, '').slice(0, 10);
  const [area, start, end] = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)];
  target.value = end ? `(${area}) ${start}-${end}` : start ? `(${area}) ${start}` : area;
});

on('reveal', 'click', ({ target }) => {
  const field = byId('password');
  const reveal = field.type === 'password';
  field.type = reveal ? 'text' : 'password';
  target.textContent = reveal ? 'Hide' : 'Show';
  target.setAttribute('aria-pressed', String(reveal));
});

on('message', 'input', ({ target }) => say('count', `${target.value.length} of 200 characters`));
