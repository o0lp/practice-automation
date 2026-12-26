import { byId, on, say } from '/assets/site.js';

const saved = document.cookie.match(/(?:^|; )cookie-choice=(\w+)/)?.[1];
if (saved) say('cookie-choice', saved); else byId('cookie-notice').hidden = false;
for (const [id, choice] of [['accept-cookies', 'accepted'], ['reject-cookies', 'refused']]) on(id, 'click', () => {
  document.cookie = `cookie-choice=${choice}; path=/practice/popups; max-age=86400; samesite=lax`;
  say('cookie-choice', choice);
  byId('cookie-notice').hidden = true;
});
// Add ?offer=always or ?offer=never to the address to take the luck out of it.
const wanted = new URLSearchParams(location.search).get('offer');
if (wanted === 'always' || (wanted !== 'never' && Math.random() < 0.5)) setTimeout(() => byId('offer').showModal(), Math.random() * 2000);
on('close-offer', 'click', () => byId('offer').close());
on('main-action', 'click', () => say('main-result', 'Nothing stood in your way.'));
