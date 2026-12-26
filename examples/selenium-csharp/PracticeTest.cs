using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace PracticeTests;

// lesson:base
/// <summary>Gives every test its own browser and data, and keeps a screenshot when a test fails.</summary>
public abstract class PracticeTest
{
    protected static readonly string BaseUrl = Environment.GetEnvironmentVariable("BASE_URL") ?? "http://localhost:8787";

    protected string Sandbox { get; private set; } = "";
    protected HttpClient Api { get; private set; } = null!;
    protected IWebDriver Driver { get; private set; } = null!;
    protected WebDriverWait Wait { get; private set; } = null!;

    [SetUp]
    public void Start()
    {
        Sandbox = $"test-{Guid.NewGuid()}";
        Api = new HttpClient { BaseAddress = new Uri(BaseUrl) };
        Api.DefaultRequestHeaders.Add("X-Sandbox-Id", Sandbox);

        var options = new ChromeOptions();
        options.AddArguments("--headless=new", "--window-size=1280,900");
        Driver = new ChromeDriver(options);
        Wait = new WebDriverWait(Driver, TimeSpan.FromSeconds(10));
    }

    /// <summary>Opens a page in this test's sandbox and waits until its controls respond.</summary>
    protected void Open(string path)
    {
        Driver.Navigate().GoToUrl($"{BaseUrl}{path}?sandbox={Sandbox}");
        Wait.Until(d => d.FindElement(By.CssSelector("html[data-ready='true']")));
    }

    [TearDown]
    public void Finish()
    {
        if (TestContext.CurrentContext.Result.Outcome.Status == NUnit.Framework.Interfaces.TestStatus.Failed)
        {
            Directory.CreateDirectory("screenshots");
            ((ITakesScreenshot)Driver).GetScreenshot().SaveAsFile(Path.Combine("screenshots", $"{TestContext.CurrentContext.Test.ID}.png"));
        }
        Driver.Dispose();
        Api.Dispose();
    }
}
// end:base

/// <summary>Finds elements by data-testid, which Selenium has no method for.</summary>
public static class TestId
{
    public static By Is(string id) => By.CssSelector($"[data-testid='{id}']");
}
