const name = new URLSearchParams(location.search).get('name') ?? 'child';
document.title = `Child page: ${name}`;
document.querySelector('h1').textContent = `Child page: ${name}`;
document.querySelector('#send').addEventListener('submit', (event) => {
  event.preventDefault();
  const parent = window.parent === window ? window.opener : window.parent;
  parent?.postMessage({ from: name, text: document.querySelector('#text').value }, location.origin);
  document.querySelector('[role=status]').textContent = parent ? 'Sent.' : 'There is no parent to send to.';
});
document.documentElement.dataset.ready = 'true';
