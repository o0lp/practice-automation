import { $, api, byId, h, money, on, say, showErrors } from '/assets/site.js';

let latestTransactions = 0;

async function loadAccounts() {
  const { items } = (await api('/accounts')).data;
  byId('accounts').replaceChildren(...items.map((account) => h('li', { 'data-testid': `account-${account.id}` }, account.name, h('strong', { 'data-testid': `balance-${account.id}` }, money(account.balance)), h('small', { 'data-testid': `account-number-${account.id}` }, account.id))));
  return items;
}
async function loadTransactions() {
  const request = ++latestTransactions;
  const query = new URLSearchParams();
  if (byId('since').value) query.set('from', byId('since').value);
  if (byId('until').value) query.set('to', byId('until').value);
  const { items } = (await api(`/accounts/${byId('account').value}/transactions?${query}`)).data;
  if (request !== latestTransactions) return;
  byId('transactions').replaceChildren(...items.map((item) => h('tr', { 'data-testid': 'transaction' }, h('td', { 'data-testid': 'transaction-date' }, item.date.slice(0, 10)), h('td', { 'data-testid': 'transaction-description' }, item.description), h('td', { class: 'number', 'data-testid': 'transaction-amount' }, money(item.amount)), h('td', { class: 'number', 'data-testid': 'transaction-balance' }, money(item.balanceAfter)))));
  byId('no-transactions').hidden = items.length > 0;
}
const accounts = await loadAccounts();
for (const id of ['from', 'to', 'account']) byId(id).append(...accounts.map((account) => h('option', { value: account.id, 'data-testid': `${id}-option` }, account.name)));
byId('to').selectedIndex = 1;
await loadTransactions();
for (const id of ['account', 'since', 'until']) on(id, 'change', loadTransactions);

const form = $('#transfer');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const { amount, ...rest } = Object.fromEntries(new FormData(form));
  const value = amount.trim() === '' ? NaN : Number(amount);
  const reply = Number.isNaN(value) ? { data: { errors: [{ field: 'amount', message: 'Enter an amount.' }] } } : await api('/transfers', { method: 'POST', body: { ...rest, amount: value } });
  showErrors(form, reply.data.errors);
  say('transfer-error', reply.ok || reply.data.errors ? '' : reply.data.detail);
  say('transfer-result', reply.ok ? `Moved ${money(value)} to ${reply.data.to.name}.` : '');
  if (!reply.ok) return;
  byId('amount').value = '';
  await Promise.all([loadAccounts(), loadTransactions()]);
});
