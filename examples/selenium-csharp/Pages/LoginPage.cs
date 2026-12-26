using OpenQA.Selenium;
using OpenQA.Selenium.Support.UI;

namespace PracticeTests.Pages;

// lesson:page-object
public sealed class LoginPage(IWebDriver driver, WebDriverWait wait)
{
    private IWebElement Username => driver.FindElement(TestId.Is("username"));
    private IWebElement Password => driver.FindElement(TestId.Is("password"));
    private IWebElement SignInButton => driver.FindElement(TestId.Is("sign-in"));

    public void SignIn(string username, string password)
    {
        Username.SendKeys(username);
        Password.SendKeys(password);
        SignInButton.Click();
    }

    /// <summary>Waits for the message, because it arrives after the server answers.</summary>
    public string Error() => wait.Until(d =>
    {
        var text = d.FindElement(TestId.Is("login-error")).Text;
        return text.Length > 0 ? text : null;
    })!;
}
// end:page-object
