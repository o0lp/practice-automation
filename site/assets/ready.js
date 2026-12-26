// Loads last. Some scripts fetch data before they are done, and a second import waits for the same run.
// Once data-ready is "true", every control on the page responds.
await Promise.allSettled([...document.querySelectorAll('script[type="module"][src]')].map(({ src }) => src).filter((src) => src !== import.meta.url).map((src) => import(src)));
document.documentElement.dataset.ready = 'true';
