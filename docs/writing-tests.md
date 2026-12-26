# Writing tests against the site

## Sandboxes

The API keeps a separate copy of all data for each sandbox. A sandbox id is 1 to 64 letters, digits, dashes or underscores. It is created the first time you use it.

The API looks for the id in this order:

1. The `X-Sandbox-Id` header.
2. The `sandbox` query parameter.
3. The `sandbox` cookie, which the site sets for each visitor.
4. Otherwise it uses `shared`, a public sandbox that everyone can change.

Give each test its own id, and use the same id in the browser and the API client. Open the first page with `?sandbox=<id>`, and the site keeps it in the cookie from then on.

`POST /api/sandbox/reset` puts the data back to how it started. A sandbox is deleted 24 hours after its first change, and the shared one after an hour.

A sandbox holds up to 300 items in each collection.

## Test ids

Every element has a `data-testid`, except the text inside a paragraph and the API page’s list of routes, which Swagger UI draws. Elements that repeat, such as rows, share one id, so narrow them down by text. Press “Inspect elements” on any page to see an element’s id and copy a locator.

On `/practice/locator-challenges` the buttons have none, because finding them is the exercise. Open it with `?testids=on` to show them.

## Users

| Username | What happens |
| --- | --- |
| `standard` | Signs in as a customer. |
| `admin` | Signs in as an admin, who can change products. |
| `viewer` | Signs in, but can’t open the admin area. |
| `locked` | Is refused with status 423. |
| `slow` | Takes three seconds on the login page. The API answers at once. |
| `twofactor` | Needs a one-time code (TOTP) for the secret `JBSWY3DPEHPK3PXP`. |

They all use the password `Practice123!`. Five wrong passwords lock a user for 30 seconds, in that sandbox only.

To test expired tokens, sign in with `"expiresIn": 1`. To forge one, sign it with HS256 and the key `practice-automation-public-signing-key`. The key is public because it protects nothing real.

To skip the login page, call `POST /api/auth/login` from the browser context. The reply sets the `session` cookie that the account page reads.

## Emails

Nothing is ever sent. Emails appear at `/practice/inbox` and `GET /api/mail` in the same sandbox.

## Paying in the shop

Only two card numbers are accepted: `4242424242424242` succeeds and `4000000000000002` is declined. Use any future expiry date and any three digits.

## Waiting

A page sets `data-ready="true"` on `<html>` when its controls respond. In Selenium, wait for that after you open a page:

```csharp
new WebDriverWait(driver, TimeSpan.FromSeconds(10))
    .Until(d => d.FindElement(By.CssSelector("html[data-ready='true']")));
```

## Making chance predictable

| Page | Address |
| --- | --- |
| Unexpected pop-ups | `/practice/popups?offer=always` or `?offer=never` |
| Visual changes | `/practice/visual-changes?version=shifted` |
| Single-page navigation | `/practice/single-page-app?view=team` |

`/api/flaky/{key}?failures=2` fails exactly twice for each new key. `/api/unstable?rate=1` always fails, and `?rate=0` never does.

## Covering the whole site

`/catalog.json` lists every practice page with its address, suggested tests and the test ids in its HTML. Test ids that a script adds later, such as table rows, are not in the list. `/openapi.json` lists every API route. A suite can read both and fail when something has no test. [`automation/`](../automation/README.md) does this for the whole site.
