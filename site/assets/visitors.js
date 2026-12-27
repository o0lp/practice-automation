// Counts visits and shows ads for people, on the pages they read. scripts/build.mjs picks those pages.
// A test sees none of it: automated browsers and copies of the site get no extra script, element or request.
if (location.hostname === 'practice-automation.o0lp.com' && !navigator.webdriver) {
  const add = (parent, tag, properties, data) => {
    const element = Object.assign(document.createElement(tag), properties);
    Object.assign(element.dataset, data);
    parent.append(element);
  };
  const links = document.querySelector('[data-testid="support-links"]');
  add(links, 'a', { href: 'https://o0lp.com/privacy', textContent: 'Privacy policy' }, { testid: 'privacy-link' });
  add(links, 'button', { type: 'button', className: 'quiet', textContent: 'Privacy choices' }, { testid: 'privacy-choices', privacyChoices: '' });
  // The shared script of all o0lp.com sites, from https://github.com/o0lp/o0lp-site. It asks visitors in Europe first.
  // Sandbox ids and the made-up reset tokens would make every address look like a different page, so it leaves them out.
  add(document.head, 'script', { src: 'https://o0lp.com/shared/site.js' }, { ads: 'true', ignore: 'sandbox token' });
}
