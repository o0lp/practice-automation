import { $, $$, byId, h, on, say } from '/assets/site.js';

const form = $('#wizard');
const steps = $$('fieldset', form);
let current = 0;

function show(index) {
  current = index;
  steps.forEach((step, i) => { step.hidden = i !== index; });
  $$('.steps li').forEach((item, i) => { if (i === index) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current'); });
  byId('back').hidden = index === 0;
  byId('next').hidden = index === steps.length - 1;
  byId('finish').hidden = index !== steps.length - 1;
  say('wizard-error', '');
  if (index === steps.length - 1) {
    $('#review').replaceChildren(...[...new FormData(form)].flatMap(([name, value]) => [h('dt', {}, name[0].toUpperCase() + name.slice(1)), h('dd', { 'data-testid': `review-${name}` }, value)]));
  }
}
form.addEventListener('change', () => {
  const business = form.elements.plan.value === 'Business';
  $('#company-field').hidden = !business;
  form.elements.company.disabled = !business;
});
on('next', 'click', () => {
  const empty = $$('input[required]:not(:disabled)', steps[current]).find((input) => !input.value.trim());
  if (!empty) { show(current + 1); return; }
  say('wizard-error', `${empty.labels[0].textContent} is required.`);
  empty.focus();
});
on('back', 'click', () => show(current - 1));
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (current !== steps.length - 1) { byId('next').click(); return; }
  form.hidden = true;
  say('wizard-result', `Thank you, ${form.elements.name.value}. Your ${form.elements.plan.value} plan is ready.`);
});
show(0);
