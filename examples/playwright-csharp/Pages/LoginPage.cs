using Microsoft.Playwright;

namespace PracticeTests.Pages;

// lesson:page-object
public sealed class LoginPage(IPage page)
{
    private ILocator Username => page.GetByTestId("username");
    private ILocator Password => page.GetByTestId("password");
    private ILocator SignIn => page.GetByTestId("sign-in");

    public ILocator Error => page.GetByTestId("login-error");

    public Task OpenAsync() => page.GotoAsync("/practice/login");

    public async Task SignInAsync(string username, string password)
    {
        await Username.FillAsync(username);
        await Password.FillAsync(password);
        await SignIn.ClickAsync();
    }
}
// end:page-object
