import { $$, byId, on, say } from '/assets/site.js';

const editor = byId('editor');
function refresh() {
  const words = editor.innerText.trim().split(/\s+/).filter(Boolean).length;
  say('words', `${words} ${words === 1 ? 'word' : 'words'}`);
  say('html', editor.innerHTML);
  byId('publish').disabled = words === 0;
}
for (const button of $$('[data-command]')) {
  button.addEventListener('mousedown', (event) => event.preventDefault());
  // execCommand is old, but it is still the only built-in way to format a selection.
  button.addEventListener('click', () => { editor.focus(); document.execCommand(button.dataset.command); refresh(); });
}
editor.addEventListener('input', refresh);
on('clear', 'click', () => { editor.replaceChildren(); refresh(); editor.focus(); });
on('publish', 'click', () => {
  byId('published-body').replaceChildren(...[...editor.childNodes].map((node) => node.cloneNode(true)));
  byId('published').hidden = false;
});
