import { $, api, byId, h, money, say, showErrors } from '/assets/site.js';

let chosen;
const { items: allRooms } = (await api('/rooms')).data;

async function loadBookings() {
  const { items } = (await api('/bookings')).data;
  byId('bookings').replaceChildren(...items.map((booking) => h('tr', { 'data-testid': 'booking', 'data-id': booking.id }, h('td', { 'data-testid': 'booking-room' }, allRooms.find((room) => room.id === booking.roomId).name), h('td', { 'data-testid': 'booking-guest' }, booking.guest), h('td', { 'data-testid': 'booking-check-in' }, booking.checkIn), h('td', { 'data-testid': 'booking-check-out' }, booking.checkOut), h('td', { class: 'number', 'data-testid': 'booking-total' }, money(booking.total)),
    h('td', { 'data-testid': 'booking-actions' }, h('button', { type: 'button', class: 'quiet', 'data-testid': 'cancel-booking', 'aria-label': `Cancel booking for ${booking.guest}`, onclick: async () => { await api(`/bookings/${booking.id}`, { method: 'DELETE' }); say('booking-result', `Cancelled the booking for ${booking.guest}.`); await Promise.all([loadBookings(), byId('rooms').children.length && search()]); } }, 'Cancel')))));
}
async function search() {
  const [checkIn, checkOut] = [byId('check-in').value, byId('check-out').value];
  byId('booking-section').hidden = true;
  say('search-error', checkOut > checkIn ? '' : 'Check-out must be after check-in.');
  if (checkOut <= checkIn) { byId('rooms').replaceChildren(); return; }
  const { items } = (await api(`/rooms?checkIn=${checkIn}&checkOut=${checkOut}`)).data;
  byId('rooms').replaceChildren(...items.map((room) => h('li', { 'data-testid': 'room' }, h('strong', { 'data-testid': 'room-title' }, room.name), `Sleeps ${room.sleeps}`, h('span', { 'data-testid': 'room-price' }, `${money(room.pricePerNight)} a night`), h('span', { 'data-testid': 'room-features' }, room.features.join(', ')),
    room.available ? h('button', { type: 'button', 'data-testid': 'choose-room', 'aria-label': `Choose ${room.name}`, onclick: () => { chosen = { roomId: room.id, checkIn, checkOut }; say('room-name', room.name); byId('booking-section').hidden = false; byId('guest').focus(); } }, 'Choose') : h('span', { class: 'tag', 'data-testid': 'room-taken' }, 'Taken'))));
}
$('#search').addEventListener('submit', (event) => { event.preventDefault(); say('booking-result', ''); search(); });
const form = $('#book');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const { guest, email, guests } = Object.fromEntries(new FormData(form));
  const { ok, data } = await api('/bookings', { method: 'POST', body: { ...chosen, guest, email, guests: Number(guests) } });
  showErrors(form, data.errors);
  say('booking-result', ok ? `Booked for ${data.guest}. The total is ${money(data.total)}.` : data.errors ? '' : data.detail);
  if (ok) { form.reset(); await Promise.all([search(), loadBookings()]); }
});
await loadBookings();
