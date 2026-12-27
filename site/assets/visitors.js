// Counts visits and shows ads for people, on the pages they read. Loaded only by the pages that scripts/build.mjs picks.
// A test sees none of it: automated browsers and copies of the site get no extra script, element or request.
if (location.hostname === 'practice-automation.o0lp.com' && !navigator.webdriver) {
  const add = (tag, properties, data) => {
    const element = Object.assign(document.createElement(tag), properties);
    Object.assign(element.dataset, data);
    return element;
  };
  // The shared script of all o0lp.com sites, from https://github.com/o0lp/o0lp-site. It asks visitors in Europe first.
  document.head.append(add('script', { src: 'https://o0lp.com/shared/site.js' }, { ads: document.currentScript.dataset.ads }));
  document.querySelector('[data-testid="support-links"]').append(
    add('a', { href: 'https://o0lp.com/privacy', textContent: 'Privacy policy' }, { testid: 'privacy-link' }),
    add('button', { type: 'button', className: 'quiet', textContent: 'Privacy choices' }, { testid: 'privacy-choices', privacyChoices: '' }),
  );
}
