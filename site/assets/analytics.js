// Counts visits with Google Analytics, on the public site only. Copies at another address never report here.
// Pages with ads use visitors.js instead. A visitor who said no there, or on another o0lp.com site, isn't counted here either.
// Automated browsers are left out, so nothing extra runs in a visitor's tests and the numbers are about people.
import { byId, h } from '/assets/site.js';

const HOST = 'practice-automation.o0lp.com';
const ID = 'G-E60BNN29BN';
// The EEA, the United Kingdom and Switzerland, where analytics cookies need consent. We don't ask, so we don't set them there.
const NO_COOKIES = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' ');

if (location.hostname === HOST && !navigator.webdriver && !navigator.globalPrivacyControl && !/(?:^|; )o0lp_privacy=denied/.test(document.cookie)) {
  window.dataLayer = window.dataLayer ?? [];
  // Google's script reads the arguments object itself, so this can't be an arrow function with rest parameters.
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  const ads = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
  gtag('consent', 'default', { ...ads, analytics_storage: 'granted' });
  gtag('consent', 'default', { ...ads, analytics_storage: 'denied', region: NO_COOKIES });
  gtag('js', new Date());

  // Sandbox ids and the made-up reset tokens would make every address look like a different page.
  const address = new URL(location.href);
  for (const name of ['sandbox', 'token']) address.searchParams.delete(name);
  gtag('config', ID, { page_location: address.href, allow_google_signals: false });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.append(script);
}

// One answer covers every o0lp.com site: visitors.js and the other sites read the same cookie.
function choose(answer) {
  document.cookie = `o0lp_privacy=${answer}; path=/; max-age=15552000; samesite=lax; domain=o0lp.com; secure`;
  if (answer === 'denied') {
    for (const [name] of document.cookie.split('; ').map((cookie) => cookie.split('=')).filter(([name]) => name.startsWith('_ga'))) {
      for (const domain of ['', '; domain=o0lp.com', `; domain=${HOST}`]) document.cookie = `${name}=; path=/; max-age=0${domain}`;
    }
  }
  // Only a fresh page stops a script that already runs.
  location.reload();
}

function ask() {
  const dialog = h('dialog', { 'data-testid': 'privacy-message', 'aria-label': 'Privacy choices', onclose: () => dialog.remove() },
    h('p', { 'data-testid': 'privacy-message-text' }, 'May this site use Google Analytics to count your visits? It works the same either way.'),
    h('div', { class: 'row', 'data-testid': 'privacy-message-buttons' },
      h('button', { type: 'button', 'data-testid': 'privacy-denied', onclick: () => choose('denied') }, 'No, thanks'),
      h('button', { type: 'button', 'data-testid': 'privacy-granted', onclick: () => choose('granted') }, 'Allow')));
  document.body.append(dialog);
  dialog.showModal();
}

if (location.hostname === HOST && !navigator.webdriver) {
  byId('site-footer').append(h('button', { type: 'button', class: 'quiet', 'data-testid': 'privacy-choices', onclick: ask }, 'Privacy choices'));
}
