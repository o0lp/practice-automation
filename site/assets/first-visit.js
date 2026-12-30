// Offers people a short tour on their first visit to the start page. It is never on a practice page or a lesson.
// Nobody's tests may find it in their way: automated browsers aren't asked, nor is a page inside another one, which is how Cypress opens a site, nor a copy at another address.
import { siteTour } from '/assets/tour.js';
import { publicDomain } from '/assets/site.js';

const at = (id) => `[data-testid="${id}"]`;
siteTour({
  title: 'New to Testers Playground?',
  line: 'See what is here in {steps} short steps.',
  again: 'You can start this tour again with “Take the tour” at the top.',
  answered: Promise.resolve(),
  allowed: () => Boolean(publicDomain) && window.top === window,
  look: { paper: 'var(--raised)', ink: 'var(--ink)', line: 'var(--muted)', accent: 'var(--accent)', on: 'var(--accent-ink)' },
  steps: [
    { at: at('start-learning-link'), title: 'Learn step by step', text: 'The course goes from an empty folder to a full regression suite in a pipeline.' },
    { at: at('page-filter'), title: 'Find something to practise', text: 'Type what you want to automate, such as drag, upload or iframe.' },
    { at: at('browse-the-api-link'), title: 'Test an API too', text: 'Every route is described, and you can send requests from the page.' },
    { at: at('inspect-toggle'), title: 'Get a locator', text: 'Switch this on and choose an element. You see its test id and a locator to copy for your tool.' },
  ],
});
