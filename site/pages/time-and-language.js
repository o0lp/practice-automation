import { byId, on, say } from '/assets/site.js';

function tick() {
  const now = new Date();
  say('local-time', now.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'medium' }));
  say('utc-time', now.toISOString().slice(0, 19).replace('T', ' '));
  const day = `${now.getMonth() + 1}-${now.getDate()}`;
  const hour = now.getHours();
  say('greeting', day === '12-31' ? 'Happy New Year’s Eve!' : day === '1-1' ? 'Happy New Year!' : hour < 12 ? 'Good morning.' : hour < 18 ? 'Good afternoon.' : 'Good evening.');
}
say('time-zone', Intl.DateTimeFormat().resolvedOptions().timeZone);
tick();
setInterval(tick, 1000);

const TEXT = {
  en: { welcome: 'Welcome', items: { one: '# item in your basket', other: '# items in your basket' } },
  de: { welcome: 'Willkommen', items: { one: '# Artikel im Warenkorb', other: '# Artikel im Warenkorb' } },
  es: { welcome: 'Bienvenido', items: { one: '# artículo en la cesta', other: '# artículos en la cesta' } },
  ja: { welcome: 'ようこそ', items: { other: 'カートに#点' } },
  ar: { welcome: 'مرحبًا', items: { zero: 'السلة فارغة', one: 'عنصر واحد في السلة', two: 'عنصران في السلة', few: '# عناصر في السلة', many: '# عنصرًا في السلة', other: '# عنصر في السلة' } },
};
let count = 1;
function translate() {
  const language = byId('language').value;
  const { welcome, items } = TEXT[language];
  byId('translated').lang = language;
  byId('translated').dir = language === 'ar' ? 'rtl' : 'ltr';
  say('welcome', welcome);
  say('items', (items[new Intl.PluralRules(language).select(count)] ?? items.other).replace('#', new Intl.NumberFormat(language).format(count)));
  say('number', new Intl.NumberFormat(language).format(1234.5));
  say('date', new Date(2026, 2, 4).toLocaleDateString(language, { dateStyle: 'long' }));
}
on('language', 'change', translate);
on('more-items', 'click', () => { count++; translate(); });
on('fewer-items', 'click', () => { count = Math.max(0, count - 1); translate(); });
translate();
