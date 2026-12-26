using Fetchly.Extensions;
using Waitr;

namespace PracticeAutomation.Suites.Regression.Api;

/// <summary>Registration, sign-in, tokens and the practice inbox.</summary>
[Category("Regression")]
public sealed class AccountTests : PracticeTest
{
    private static readonly object Grace = new { username = "grace", email = "grace@example.com", name = "Grace", password = "Compiler1" };

    /// <summary>Reads the token out of the newest email, as a person would by opening its link.</summary>
    private async Task<string> TokenFromMailAsync()
    {
        var newest = (await Api.GetAsync("/api/mail")).Text("items.0.id");
        return (await Api.GetAsync($"/api/mail/{newest}")).Text("link").Split("token=")[1];
    }

    [Test]
    public async Task A_new_user_can_sign_in_once_verified()
    {
        (await Api.PostAsync("/api/auth/register", Grace)).Text("verified").IsEqualTo("False");
        (await Api.SignInAsync("grace", "Compiler1", expect: 403)).Detail.IsEqualTo("Verify your email before you sign in.");

        var token = await TokenFromMailAsync();
        (await Api.PostAsync("/api/auth/verify-email", new { token }, 200)).Text("verified").IsEqualTo("True");
        await Api.PostAsync("/api/auth/verify-email", new { token }, 400);
        (await Api.SignInAsync("GRACE@example.com", "Compiler1")).Text("user.name").IsEqualTo("Grace");
    }

    [Test]
    public async Task Registration_refuses_taken_and_bad_details()
    {
        (await Api.PostAsync("/api/auth/register", new { username = "Standard", email = "admin@example.com", name = "X", password = "Compiler1" }, 409)).FieldErrors
            .SequenceEquals(["username: This username is taken.", "email: This email is already registered."]);
        (await Api.PostAsync("/api/auth/register", new { username = "a b", email = "no", name = "", password = "short" }, 422)).FieldErrors.ContainsAll(
        [
            "username: Use letters, digits, dots, dashes and underscores only.", "email: Enter a valid email address.", "name: Required.",
            "password: Use at least 8 characters.", "password: Include an upper-case letter.", "password: Include a digit.",
        ]);
    }

    [Test]
    public async Task Sign_in_refuses_wrong_missing_and_locked()
    {
        (await Api.SignInAsync("standard", "wrong", expect: 401)).Detail.IsEqualTo("The username or password is incorrect.");
        // An unknown user gets the same answer, so nobody can find out which users exist.
        (await Api.SignInAsync("nobody", expect: 401)).Detail.IsEqualTo("The username or password is incorrect.");
        (await Api.SignInAsync("", "", expect: 422)).FieldErrors.SequenceEquals(["username: Enter your username.", "password: Enter your password."]);
        (await Api.SignInAsync("locked", expect: 423)).Detail.IsEqualTo("This account is locked. Contact support.");
    }

    [Test]
    public async Task Five_wrong_passwords_lock_a_user_for_a_while()
    {
        for (var attempt = 1; attempt <= 5; attempt++)
        {
            await Api.SignInAsync("standard", "wrong", expect: 401);
        }

        var locked = await Api.SignInAsync("standard", expect: 423);
        int.Parse(locked.Header("retry-after")!).IsInRange(1, 30, "seconds to wait");
        await Api.SignInAsync("admin");
    }

    [Test]
    public async Task A_one_time_code_finishes_signing_in()
    {
        var started = await Api.SignInAsync("twofactor");
        started.Text("mfaRequired").IsEqualTo("True");
        var challenge = started.Text("challenge");
        await Api.PostAsync("/api/auth/mfa", new { challenge, code = Site.OneTimeCode() == "000000" ? "111111" : "000000" }, 401);
        (await Api.PostAsync("/api/auth/mfa", new { challenge, code = Site.OneTimeCode() }, 200)).Text("user.username").IsEqualTo("twofactor");
        await Api.PostAsync("/api/auth/mfa", new { challenge, code = Site.OneTimeCode() }, 400);
    }

    [Test]
    public async Task Tokens_refresh_once_and_can_be_revoked()
    {
        var session = await Api.SignInAsync("standard");
        session.Header("set-cookie").ContainsText("HttpOnly");
        var refreshed = await Api.PostAsync("/api/auth/refresh", new { refreshToken = session.Text("refreshToken") }, 200);
        await Api.PostAsync("/api/auth/refresh", new { refreshToken = session.Text("refreshToken") }, 401);

        var token = refreshed.Text("accessToken");
        (await Api.GetAsync("/api/auth/me", with: request => request.WithBearerToken(token))).Text("username").IsEqualTo("standard");
        await Api.PostAsync("/api/auth/logout", null, 204, request => request.WithBearerToken(token));
        (await Api.GetAsync("/api/auth/me", 401, request => request.WithBearerToken(token))).Detail.IsEqualTo("The token is no longer valid.");
        await Api.PostAsync("/api/auth/logout", null, 401);
    }

    [Test]
    public async Task Missing_forged_and_expired_tokens_are_refused()
    {
        (await Api.GetAsync("/api/auth/me", 401)).Header("www-authenticate").IsEqualTo("Bearer realm=\"practice\"");
        var token = (await Api.SignInAsync("admin", expiresIn: 1)).Text("accessToken");
        (await Api.GetAsync("/api/auth/admin", 401, request => request.WithBearerToken($"{token}x"))).Detail.IsEqualTo("The token is not valid.");

        // The token lasts one second. Waiting a little longer is the point of this test.
        await Wait.DelayAsync(TimeSpan.FromSeconds(2.1));
        (await Api.GetAsync("/api/auth/me", 401, request => request.WithBearerToken(token))).Detail.IsEqualTo("The token has expired.");
    }

    [Test]
    public async Task Only_admins_read_the_admin_report()
    {
        (await Api.GetAsync("/api/auth/admin", with: await Api.AsAsync("admin"))).Text("users").IsEqualTo("6");
        foreach (var username in new[] { "standard", "viewer" })
        {
            (await Api.GetAsync("/api/auth/admin", 403, await Api.AsAsync(username))).Detail.StartsWithText("This needs the role admin.");
        }

        await Api.GetAsync("/api/auth/admin", 401);
    }

    [Test]
    public async Task A_forgotten_password_can_be_replaced_once()
    {
        var known = await Api.PostAsync("/api/auth/forgot-password", new { email = "standard@example.com" }, 202);
        var unknown = await Api.PostAsync("/api/auth/forgot-password", new { email = "nobody@example.com" }, 202);
        unknown.Body.IsEqualTo(known.Body, "answer for an unknown email");

        var token = await TokenFromMailAsync();
        (await Api.PostAsync("/api/auth/reset-password", new { token, password = "weak" }, 422)).FieldErrors.IsNotEmpty();
        await Api.PostAsync("/api/auth/reset-password", new { token, password = "Brandnew1" }, 200);
        await Api.PostAsync("/api/auth/reset-password", new { token, password = "Brandnew2" }, 400);
        await Api.SignInAsync("standard", expect: 401);
        await Api.SignInAsync("standard", "Brandnew1");
    }

    [Test]
    public async Task The_inbox_lists_filters_marks_and_empties()
    {
        await Api.PostAsync("/api/auth/forgot-password", new { email = "standard@example.com" }, 202);
        await Api.PostAsync("/api/auth/forgot-password", new { email = "admin@example.com" }, 202);
        var all = await Api.GetAsync("/api/mail");
        all.Items().Select(mail => mail.GetProperty("to").GetString()).SequenceEquals(["admin@example.com", "standard@example.com"], "newest first");
        (await Api.GetAsync("/api/mail?to=standard@example.com")).Items().HasCount(1);

        all.Text("items.0.read").IsEqualTo("False");
        (await Api.GetAsync($"/api/mail/{all.Text("items.0.id")}")).Text("read").IsEqualTo("True");
        await Api.GetAsync("/api/mail/999999", 404);
        await Api.DeleteAsync("/api/mail");
        (await Api.GetAsync("/api/mail")).Items().IsEmpty();
    }
}
