import { $$, byId, say } from '/assets/site.js';

const [parcel, van] = [byId('parcel'), byId('van')];
parcel.addEventListener('dragstart', ({ dataTransfer }) => dataTransfer.setData('text/plain', 'parcel'));
van.addEventListener('dragover', (event) => { event.preventDefault(); van.classList.add('over'); });
van.addEventListener('dragleave', () => van.classList.remove('over'));
van.addEventListener('drop', (event) => {
  event.preventDefault();
  van.classList.remove('over');
  if (event.dataTransfer.getData('text/plain') !== 'parcel') return;
  van.append(parcel);
  say('drop-result', 'Loaded');
});

/** Calls `moved` with the distance from the start while the pointer is held down. */
function drag(element, started, moved, ended = () => {}) {
  element.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    element.focus();
    const start = started();
    const move = (now) => { if (now.pointerId === event.pointerId) moved(start, now.clientX - event.clientX, now.clientY - event.clientY, now); };
    const end = (now) => {
      if (now.pointerId !== event.pointerId) return;
      for (const type of ['pointerup', 'pointercancel']) window.removeEventListener(type, end);
      window.removeEventListener('pointermove', move);
      ended();
    };
    // The window listens, because reordering takes the element off the page for a moment and would end a pointer capture.
    window.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, end);
  });
}

const list = byId('sortable');
const showOrder = () => say('order-result', $$('li', list).map((item) => item.textContent).join(', '));
for (const item of $$('li', list)) {
  drag(item, () => null, (_, dx, dy, { clientY }) => {
    const target = $$('li', list).find((other) => { const { top, bottom } = other.getBoundingClientRect(); return other !== item && clientY > top && clientY < bottom; });
    if (!target) return;
    const { top, height } = target.getBoundingClientRect();
    const place = clientY > top + height / 2 ? target.nextSibling : target;
    if (place !== item && place !== item.nextSibling) list.insertBefore(item, place);
  }, showOrder);
  item.addEventListener('keydown', (event) => {
    if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowUp') item.previousElementSibling?.before(item); else item.nextElementSibling?.after(item);
    item.focus();
    showOrder();
  });
}
showOrder();

const [area, movable] = [byId('area'), byId('movable')];
const clamp = (value, max) => Math.min(Math.max(0, value), max);
drag(movable, () => [movable.offsetLeft, movable.offsetTop], ([left, top], dx, dy) => {
  const x = clamp(left + dx, area.clientWidth - movable.offsetWidth);
  const y = clamp(top + dy, area.clientHeight - movable.offsetHeight);
  movable.style.left = `${x}px`;
  movable.style.top = `${y}px`;
  say('position', `${Math.round(x)}, ${Math.round(y)}`);
});

const panel = byId('resizable');
const showSize = () => say('size', `${panel.offsetWidth} × ${panel.offsetHeight}`);
drag(byId('corner'), () => [panel.offsetWidth, panel.offsetHeight], ([width, height], dx, dy) => {
  panel.style.width = `${Math.max(100, width + dx)}px`;
  panel.style.height = `${Math.max(60, height + dy)}px`;
  showSize();
});
showSize();
