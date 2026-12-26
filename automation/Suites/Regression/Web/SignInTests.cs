using System.Text.RegularExpressions;
using Fetchly.Extensions;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>Signing in and out, registering, forgotten passwords and the practice inbox.</summary>
[Category("Regression")]
public sealed class SignInTests : BrowserTest
{
    private static readonly Regex Account = new("/practice/account$");

    [TestCase("standard", "Sam Standard", "customer", "This needs the role admin")]
    [TestCase("viewer", "Vic Viewer", "viewer", "This needs the role admin")]
    [TestCase("admin", "Ada Admin", "admin", "There are 6 users.")]
    [Scenario("login", "Sign in and check that you reach the account page.")]
    [Scenario("account", "Check the name and role after signing in.")]
    [Scenario("account", "Open the admin area as each role.")]
    public async Task Each_role_sees_its_own_account(string username, string name, string role, string admin)
    {
        await OpenAsync("login");
        await SignInAsync(username);
        await Expect(Page).ToHaveURLAsync(Account);
        await ShowsAsync("user-name", name);
        await ShowsAsync("user-role", role);
        await ShowsAsync("user-email", $"{username}@example.com");
        await ClickAsync("open-admin");
        await Expect(Get("admin-result")).ToContainTextAsync(admin);
    }

    [Test]
    [Scenario("login", "Sign in with a wrong password.")]
    [Scenario("login", "Try the locked user.")]
    [Scenario("login", "Get five passwords wrong and check that you are locked out.")]
    public async Task Refused_sign_ins()
    {
        await OpenAsync("login");
        await ClickAsync("sign-in");
        await ShowsAsync("username-error", "Enter your username.");
        await ShowsAsync("password-error", "Enter your password.");
        await SignInAsync("locked");
        await ShowsAsync("login-error", "This account is locked. Contact support.");
        for (var attempt = 1; attempt <= 5; attempt++)
        {
            var reply = Page.WaitForResponseAsync("**/api/auth/login");
            await SignInAsync("standard", "wrong");
            (await reply).Status.IsEqualTo(401, $"status of attempt {attempt}");
            await ShowsAsync("login-error", "The username or password is incorrect.");
        }

        await SignInAsync("standard");
        await Expect(Get("login-error")).ToContainTextAsync("Too many");
        await Expect(Page).ToHaveURLAsync(new Regex("/practice/login$"));
    }

    [Test]
    [Scenario("login", "Sign in as the slow user without a fixed sleep.")]
    public async Task The_slow_user()
    {
        await OpenAsync("login");
        await SignInAsync("slow");
        await Expect(Get("sign-in")).ToBeDisabledAsync();
        await ShowsAsync("sign-in", "Signing in…");
        await Expect(Page).ToHaveURLAsync(Account, new() { Timeout = 10_000 });
    }

    [Test]
    [Scenario("login", "Finish signing in with a one-time code.")]
    public async Task The_second_step()
    {
        await OpenAsync("login");
        await SignInAsync("twofactor");
        await FillAsync("code", "12");
        await ClickAsync("verify-code");
        await ShowsAsync("login-error", "Enter the 6-digit code.");
        await FillAsync("code", Site.OneTimeCode());
        await ClickAsync("verify-code");
        await Expect(Page).ToHaveURLAsync(Account);
    }

    [Test]
    [Scenario("login", "Sign in through the API, then open the account page already signed in.")]
    [Scenario("account", "Open the page signed out and check that you are asked to sign in.")]
    [Scenario("account", "Sign out, go back and check that you stay signed out.")]
    [Scenario("account", "Sign in for one second through the API and check that the session ends.")]
    public async Task Sessions_start_and_end()
    {
        await OpenAsync("account");
        await Expect(Get("signed-out")).ToBeVisibleAsync();
        await Expect(Get("signed-in")).ToBeHiddenAsync();

        async Task SignInThroughApiAsync(int seconds)
        {
            var reply = await Context.APIRequest.PostAsync("/api/auth/login", new()
            {
                Headers = new Dictionary<string, string> { ["X-Sandbox-Id"] = Sandbox },
                DataObject = new { username = "standard", password = Site.Password, expiresIn = seconds },
            });
            reply.Status.IsEqualTo(200, "status of the sign-in");
        }

        await SignInThroughApiAsync(60);
        await OpenAsync("account");
        await ShowsAsync("user-name", "Sam Standard");
        await ClickAsync("sign-out");
        await Expect(Page).ToHaveURLAsync(new Regex("/practice/login$"));
        await Page.GoBackAsync();
        await Expect(Get("signed-out")).ToBeVisibleAsync();

        await SignInThroughApiAsync(1);
        await Expect(async () =>
        {
            await Page.ReloadAsync();
            await Expect(Get("signed-out")).ToBeVisibleAsync(new() { Timeout = 500 });
        }).ToPassAsync(new() { Timeout = 10_000 });
    }

    private async Task RegisterAsync(string username = "grace", string password = "Compiler1", string email = "grace@example.com")
    {
        await FillAsync("name", "Grace");
        await FillAsync("username", username);
        await FillAsync("email", email);
        await FillAsync("password", password);
        await ClickAsync("create-account");
    }

    [Test]
    [Scenario("register", "Register, open the email in the practice inbox and verify it.")]
    [Scenario("register", "Try to sign in before verifying.")]
    [Scenario("inbox", "Wait for an email to arrive after registering.")]
    [Scenario("inbox", "Open an email and follow its link.")]
    [Scenario("inbox", "Check that an opened email is no longer marked as new.")]
    [Scenario("inbox", "Read the same emails through the API.")]
    [Scenario("verify-email", "Open the link from the email and check the message.")]
    [Scenario("verify-email", "Open the same link twice.")]
    [Scenario("verify-email", "Change the token in the address.")]
    public async Task From_registering_to_the_first_sign_in()
    {
        await OpenAsync("inbox");
        await Expect(Get("no-mail")).ToBeVisibleAsync();
        var form = await OpenAsync("register", await Context.NewPageAsync());
        (var inbox, Page) = (Page, form);
        await RegisterAsync();
        await ShowsAsync("register-result", "We sent an email to grace@example.com. Open it to finish.");
        await OpenAsync("login");
        await SignInAsync("grace", "Compiler1");
        await ShowsAsync("login-error", "Verify your email before you sign in.");

        Page = inbox;
        await ClickAsync("refresh");
        await ShowsAsync("mail-to", "grace@example.com");
        await Expect(Get("mail-new")).ToBeVisibleAsync();
        await ClickAsync("open-mail");
        await Expect(Get("mail-new")).ToHaveCountAsync(0);
        var mail = (await Api.GetAsync("/api/mail")).Items().Single();
        await ShowsAsync("subject", mail.GetProperty("subject").GetString()!);
        await ShowsAsync("body", mail.GetProperty("body").GetString()!);

        await ClickAsync("mail-link");
        await ShowsAsync("verify-result", "Thank you, Grace. You can sign in now.");
        var address = new Uri(Page.Url).PathAndQuery;
        await OpenAsync(address);
        await Expect(Get("verify-result")).Not.ToContainTextAsync("Thank you");
        await OpenAsync($"{address}x");
        await Expect(Get("verify-result")).Not.ToContainTextAsync("Thank you");
        await OpenAsync("verify-email");
        await ShowsAsync("verify-result", "Open this page from the link in your email.");

        await OpenAsync("login");
        await SignInAsync("grace", "Compiler1");
        await Expect(Page).ToHaveURLAsync(Account);
        await OpenAsync("inbox");
        await ClickAsync("empty");
        await Expect(Get("no-mail")).ToBeVisibleAsync();
    }

    [Test]
    [Scenario("register", "Use a username that is taken, such as standard.")]
    public async Task A_taken_username()
    {
        await OpenAsync("register");
        await RegisterAsync(username: "standard");
        await ShowsAsync("username-error", "This username is taken.");
        await ShowsAsync("register-result", "");
    }

    [TestCase("Short1", "Use at least 8 characters.")]
    [TestCase("lowercase1", "Include an upper-case letter.")]
    [TestCase("UPPERCASE1", "Include a lower-case letter.")]
    [TestCase("NoDigitsHere", "Include a digit.")]
    [Scenario("register", "Check each password rule.")]
    public async Task Each_password_rule(string password, string message)
    {
        await OpenAsync("register");
        await RegisterAsync(password: password);
        await ShowsAsync("password-error", message);
    }

    [Test]
    [Scenario("forgot-password", "Reset the password of standard@example.com and sign in with the new one.")]
    [Scenario("forgot-password", "Ask for an unknown email and check that the message is the same.")]
    [Scenario("forgot-password", "Submit something that isn’t an email address.")]
    [Scenario("reset-password", "Set a new password and check that the old one stops working.")]
    [Scenario("reset-password", "Use the same link twice.")]
    [Scenario("reset-password", "Try a weak password.")]
    public async Task A_new_password()
    {
        await OpenAsync("forgot-password");
        await FillAsync("email", "not an email");
        await ClickAsync("send-link");
        await Expect(Get("email-error")).Not.ToBeEmptyAsync();
        await FillAsync("email", "nobody@example.com");
        await ClickAsync("send-link");
        await Expect(Get("forgot-result")).Not.ToBeEmptyAsync();
        var unknown = await TextAsync("forgot-result");
        await OpenAsync("forgot-password");
        await FillAsync("email", "standard@example.com");
        await ClickAsync("send-link");
        await ShowsAsync("forgot-result", unknown);
        (await Api.GetAsync("/api/mail")).Items().HasCount(1, "emails sent");

        await OpenAsync("inbox");
        await ClickAsync("open-mail");
        await ClickAsync("mail-link");
        await ReadyAsync(Page);
        var address = new Uri(Page.Url).PathAndQuery;
        address.StartsWithText("/practice/reset-password?token=");
        await FillAsync("password", "weak");
        await ClickAsync("save-password");
        await Expect(Get("password-error")).Not.ToBeEmptyAsync();
        await FillAsync("password", "Brandnew1");
        await ClickAsync("save-password");
        await Expect(Get("reset-form")).ToBeHiddenAsync();
        await Expect(Get("reset-result")).Not.ToBeEmptyAsync();

        await OpenAsync(address);
        await FillAsync("password", "Brandnew2");
        await ClickAsync("save-password");
        await Expect(Get("reset-result")).ToContainTextAsync("link");
        await Expect(Get("reset-form")).ToBeVisibleAsync();

        await OpenAsync("login");
        await SignInAsync("standard");
        await ShowsAsync("login-error", "The username or password is incorrect.");
        await SignInAsync("standard", "Brandnew1");
        await Expect(Page).ToHaveURLAsync(Account);
    }

    [Test]
    [Scenario("basic-auth", "Open the protected address with the right credentials set in your tool.")]
    [Scenario("basic-auth", "Open it with wrong credentials and check for status 401.")]
    [Scenario("basic-auth", "Send the right and the wrong API key.")]
    public async Task Other_ways_in()
    {
        foreach (var (password, status) in new[] { (Site.Password, 200), ("wrong", 401) })
        {
            var context = await NewContextAsync(new() { HttpCredentials = new() { Username = "standard", Password = password } });
            var page = await OpenAsync("basic-auth", await context.NewPageAsync());
            var reply = await page.RunAndWaitForResponseAsync(() => page.GetByTestId("open-basic").ClickAsync(), "**/api/schemes/basic");
            reply.Status.IsEqualTo(status, $"status with the password {password}");
        }

        await OpenAsync("basic-auth");
        await ClickAsync("send-key");
        await ShowsAsync("key-result", "Let in");
        await FillAsync("api-key", "wrong");
        await ClickAsync("send-key");
        await Expect(Get("key-result")).ToHaveTextAsync(new Regex("^403: "));
        await FillAsync("api-key", "");
        await ClickAsync("send-key");
        await Expect(Get("key-result")).ToHaveTextAsync(new Regex("^401: "));
    }
}
