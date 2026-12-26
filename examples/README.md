# Example projects

The same tests in each language, written against this site. The course at `/learn` shows parts of them, and CI runs them all.

| Folder | Language | Tool |
| --- | --- | --- |
| `playwright-csharp` | C# | Playwright, NUnit, [Softly.Automation](https://github.com/o0lp/automation-framework) |
| `selenium-csharp` | C# | Selenium, NUnit, [Softly.Automation](https://github.com/o0lp/automation-framework) |
| `playwright-java` | Java | Playwright, JUnit |
| `selenium-java` | Java | Selenium, JUnit, REST Assured |
| `playwright-python` | Python | Playwright, pytest |
| `selenium-python` | Python | Selenium, pytest, Requests |
| `playwright-typescript` | TypeScript | Playwright Test |
| `cypress-javascript` | JavaScript | Cypress |

## Run one

Start the site from the root of the repository with `npm ci` and `npm run dev`. Then, in a second terminal:

```shell
node scripts/run-example.mjs playwright-python
```

It installs what the project needs, then runs the smoke tests and all tests. The commands are in [examples.json](examples.json), if you would rather type them yourself. On Linux, installing the browser may ask for your password.

Selenium needs Chrome. Set `BASE_URL` to test another copy of the site.

## Comments you may see

`lesson:name` and `end:name` mark the parts that the course shows. Keep them when you change the code, and delete them when you copy a project for yourself.
