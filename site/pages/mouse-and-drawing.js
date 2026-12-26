import { byId, on, say } from '/assets/site.js';

const pad = byId('pad');
const pen = pad.getContext('2d');
let points = 0;
pen.lineWidth = 2.5;
pen.strokeStyle = '#14211f';
pad.addEventListener('pointerdown', (event) => { pad.setPointerCapture(event.pointerId); pen.beginPath(); pen.moveTo(event.offsetX, event.offsetY); });
pad.addEventListener('pointermove', (event) => {
  if (!pad.hasPointerCapture(event.pointerId)) return;
  pen.lineTo(event.offsetX, event.offsetY);
  pen.stroke();
  say('points', `${++points} points`);
});
on('clear-pad', 'click', () => { pen.clearRect(0, 0, pad.width, pad.height); points = 0; say('points', '0 points'); });

on('hover-button', 'click', () => say('hover-result', 'You found it.'));
on('position-box', 'mousemove', (event) => {
  const { left, top } = byId('position-box').getBoundingClientRect();
  say('coordinates', `${Math.round(event.clientX - left)}, ${Math.round(event.clientY - top)}`);
});
on('position-box', 'mouseleave', () => say('coordinates', 'Outside'));

let zoom = 100;
byId('zoom-box').addEventListener('wheel', (event) => { event.preventDefault(); zoom = Math.min(200, Math.max(50, zoom + (event.deltaY < 0 ? 10 : -10))); say('zoom', `${zoom}%`); }, { passive: false });
