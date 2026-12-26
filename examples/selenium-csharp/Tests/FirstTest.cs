// lesson:first-test
using OpenQA.Selenium;
using OpenQA.Selenium.Support.UI;
using OpenQA.Selenium.Chrome;

namespace PracticeTests.Tests;

public sealed class FirstTest
{
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("BASE_URL") ?? "http://localhost:8787";

    [Test]
    public void Clicking_the_button_shows_a_message()
    {
        var options = new ChromeOptions();
        options.AddArgument("--headless=new");
        using var driver = new ChromeDriver(options);
        driver.Navigate().GoToUrl($"{BaseUrl}/practice/buttons");

        driver.FindElement(By.CssSelector("[data-testid='click']")).Click();

        var wait = new WebDriverWait(driver, TimeSpan.FromSeconds(5));
        wait.Until(d => d.FindElement(By.CssSelector("[data-testid='click-result']")).Text == "You clicked.");
    }
}
// end:first-test
