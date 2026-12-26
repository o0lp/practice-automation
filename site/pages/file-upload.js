import { $, byId, h, on, say, sandbox } from '/assets/site.js';

let chosen = [];
function draw() {
  byId('chosen').replaceChildren(...chosen.map((file, index) => h('li', { 'data-testid': 'chosen-file' }, `${file.name} (${file.size} bytes) `,
    h('button', { type: 'button', class: 'quiet', 'data-testid': 'remove-file', 'aria-label': `Remove ${file.name}`, onclick: () => { chosen.splice(index, 1); draw(); } }, 'Remove'))));
  byId('upload').disabled = chosen.length === 0;
}
function add(files) { chosen.push(...files); say('upload-error', ''); draw(); }
on('file-input', 'change', ({ target }) => { add(target.files); target.value = ''; });

const zone = byId('drop-zone');
for (const type of ['dragenter', 'dragover']) zone.addEventListener(type, (event) => { event.preventDefault(); zone.classList.add('over'); });
for (const type of ['dragleave', 'drop']) zone.addEventListener(type, () => zone.classList.remove('over'));
zone.addEventListener('drop', (event) => { event.preventDefault(); add(event.dataTransfer.files); });

on('upload', 'click', () => {
  const form = new FormData();
  for (const file of chosen) form.append('file', file);
  const bar = byId('upload-progress');
  bar.hidden = false;
  bar.value = 0;
  byId('upload').disabled = true;
  // fetch can't report upload progress, so this uses XMLHttpRequest.
  const request = new XMLHttpRequest();
  request.open('POST', '/api/uploads');
  request.setRequestHeader('x-sandbox-id', sandbox);
  request.responseType = 'json';
  request.upload.onprogress = ({ loaded, total }) => { bar.value = (loaded / total) * 100; };
  request.onloadend = () => {
    bar.hidden = true;
    if (request.status !== 201) { say('upload-error', request.response?.detail ?? 'The upload did not work.'); byId('upload').disabled = false; return; }
    byId('uploaded').hidden = false;
    $('tbody', byId('uploaded')).append(...request.response.files.map((file) => h('tr', { 'data-testid': 'uploaded-row' }, h('td', { 'data-testid': 'uploaded-name' }, file.name), h('td', { 'data-testid': 'uploaded-type' }, file.type), h('td', { class: 'number', 'data-testid': 'uploaded-size' }, String(file.size)), h('td', { 'data-testid': 'uploaded-hash' }, h('code', {}, file.sha256)))));
    chosen = [];
    draw();
  };
  request.send(form);
});

on('choose-avatar', 'click', () => byId('avatar-input').click());
on('avatar-input', 'change', ({ target }) => {
  const [file] = target.files;
  const picture = file?.type.startsWith('image/');
  say('avatar-error', file && !picture ? 'Choose an image file.' : '');
  byId('avatar-preview').hidden = !picture;
  if (picture) byId('avatar-preview').src = URL.createObjectURL(file);
});
