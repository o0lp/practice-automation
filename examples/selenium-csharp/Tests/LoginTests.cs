using PracticeTests.Pages;

namespace PracticeTests.Tests;

// lesson:page-object-test
public sealed class LoginTests : PracticeTest
{
    private LoginPage Login => new(Driver, Wait);

    [SetUp]
    public void OpenLogin() => Open("/practice/login");

    [Test, Category("Smoke")]
    public void A_customer_can_sign_in()
    {
        Login.SignIn("standard", "Practice123!");

        Assert.That(Wait.Until(d => d.FindElement(TestId.Is("user-name")).Text is { Length: > 0 } name ? name : null), Is.EqualTo("Sam Standard"));
    }

    [TestCase("standard", "wrong", "The username or password is incorrect.")]
    [TestCase("locked", "Practice123!", "This account is locked. Contact support.")]
    public void A_refused_user_sees_why(string username, string password, string message)
    {
        Login.SignIn(username, password);

        Assert.That(Login.Error(), Is.EqualTo(message));
    }
}
// end:page-object-test
