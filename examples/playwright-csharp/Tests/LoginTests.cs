using PracticeTests.Pages;

namespace PracticeTests.Tests;

// lesson:page-object-test
public sealed class LoginTests : PracticeTest
{
    private LoginPage Login => new(Page);

    [SetUp]
    public Task OpenLogin() => Login.OpenAsync();

    [Test, Category("Smoke")]
    public async Task A_customer_can_sign_in()
    {
        await Login.SignInAsync("standard", "Practice123!");

        await Expect(Page.GetByTestId("user-name")).ToHaveTextAsync("Sam Standard");
    }

    [TestCase("standard", "wrong", "The username or password is incorrect.")]
    [TestCase("locked", "Practice123!", "This account is locked. Contact support.")]
    public async Task A_refused_user_sees_why(string username, string password, string message)
    {
        await Login.SignInAsync(username, password);

        await Expect(Login.Error).ToHaveTextAsync(message);
    }
}
// end:page-object-test
