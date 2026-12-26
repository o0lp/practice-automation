import { $, byId, say } from '/assets/site.js';

// The bugs here are planted on purpose and listed on the page. Please don't fix them.
$('#tickets').addEventListener('submit', (event) => {
  event.preventDefault();
  const fixed = byId('fixed').checked;
  const age = Number(byId('age').value);
  const count = Number(byId('count').value);
  const promo = byId('promo').value.trim();
  if (!Number.isInteger(age) || age < 0 || age > 120) { say('total', 'Enter an age from 0 to 120.'); return; }
  if (!Number.isInteger(count) || count < (fixed ? 1 : 0) || count > 50) { say('total', 'Order 1 to 50 tickets.'); return; }
  const price = (fixed ? age < 13 : age <= 13) ? 10 : age >= 65 ? 15 : 20;
  const discount = (fixed ? count >= 10 : count > 10) ? 0.9 : 1;
  const code = (fixed ? promo.toUpperCase() : promo) === 'WELCOME' ? 5 : 0;
  const total = Math.max(0, price * count * discount - code);
  say('total', `$${fixed ? total.toFixed(2) : Number(total.toFixed(2))}`);
});
