import { $, say, showErrors } from '/assets/site.js';

const form = $('#custom');
const fields = form.elements;
const RULES = {
  username: () => !fields.username.value ? 'Enter a username.' : /^[a-z0-9]{3,12}$/i.test(fields.username.value) ? '' : 'Use 3 to 12 letters or digits.',
  age: () => !fields.age.value ? 'Enter your age.' : !/^\d+$/.test(fields.age.value) ? 'Use a whole number.' : fields.age.value < 18 ? 'You must be at least 18.' : fields.age.value > 120 ? 'Enter an age of 120 or less.' : '',
  secret: () => fields.secret.value.length < 8 ? 'Use at least 8 characters.' : !/\d/.test(fields.secret.value) ? 'Include a digit.' : '',
  repeat: () => fields.repeat.value !== fields.secret.value ? 'The passwords don’t match.' : '',
  terms: () => fields.terms.checked ? '' : 'Accept the terms to continue.',
};
const check = () => Object.entries(RULES).map(([field, rule]) => ({ field, message: rule() })).filter(({ message }) => message);

let submitted = false;
form.addEventListener('input', () => { if (submitted) showErrors(form, check()); });
form.addEventListener('submit', (event) => {
  event.preventDefault();
  submitted = true;
  const errors = check();
  showErrors(form, errors);
  if (errors.length) { fields[errors[0].field].focus(); say('custom-result', ''); }
  else say('custom-result', `Welcome, ${fields.username.value}.`);
});

$('#native').addEventListener('submit', (event) => { event.preventDefault(); say('native-result', 'Reserved.'); });
