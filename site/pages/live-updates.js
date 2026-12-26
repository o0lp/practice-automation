import { $, byId, h, on, say, sandbox } from '/assets/site.js';

let socket;
const add = (who, text) => byId('messages').append(h('li', { 'data-testid': 'message', 'data-from': who }, `${who === 'you' ? 'You' : 'Server'}: ${text}`));
function connected(yes) {
  byId('connect').disabled = yes;
  byId('disconnect').disabled = !yes;
  byId('send').disabled = !yes;
}
on('connect', 'click', () => {
  byId('connect').disabled = true;
  say('socket-status', 'Connecting…');
  socket = new WebSocket(`${location.protocol.replace('http', 'ws')}//${location.host}/api/ws?sandbox=${sandbox}`);
  socket.onopen = () => { connected(true); say('socket-status', 'Connected'); };
  socket.onmessage = ({ data }) => add('server', JSON.parse(data).text);
  socket.onclose = ({ code }) => { connected(false); say('socket-status', `Disconnected (code ${code})`); };
});
on('disconnect', 'click', () => socket.close(1000));
$('#chat').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = byId('chat-text');
  if (!input.value) return;
  add('you', input.value);
  socket.send(input.value);
  input.value = '';
});

on('listen', 'click', ({ target }) => {
  target.disabled = true;
  byId('ticks').replaceChildren();
  say('listen-status', 'Listening…');
  const events = new EventSource('/api/events?count=5&intervalMs=400');
  const stop = (text) => { events.close(); say('listen-status', text); target.disabled = false; };
  events.addEventListener('tick', ({ data }) => byId('ticks').append(h('li', { 'data-testid': 'tick' }, `$${JSON.parse(data).price}`)));
  events.addEventListener('done', () => stop('Finished.'));
  events.onerror = () => stop('The connection was lost.');
});
