// lesson:toolkit
using Fetchly;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using Softly.Automation.NUnit;
using Softly.Extensions;
using Waitr.Selenium;

namespace PracticeTests.Tests;

public sealed class ToolkitTests : SoftlyTest
{
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("BASE_URL") ?? "http://localhost:8787";

    [Test]
    public async Task A_product_has_everything_a_customer_needs()
    {
        // Fetchly sends the request.
        var request = new ServiceRequest { Route = $"{BaseUrl}/api/products/11" };
        request.Headers["X-Sandbox-Id"] = $"test-{Guid.NewGuid()}";
        using var result = await request.ExecuteAsync<Product>();

        // Softly runs every check, then reports all the failures together.
        result.Response.HttpStatusCode.IsOk();
        (result.Data?.name ?? "").StartsWithText("Ceramic", "name");
        (result.Data?.price ?? 0).IsGreaterThan(0, "price");
    }

    [Test]
    public void A_new_message_arrives()
    {
        var options = new ChromeOptions();
        options.AddArgument("--headless=new");
        using var driver = new ChromeDriver(options);
        driver.Navigate().GoToUrl($"{BaseUrl}/practice/dynamic-loading");
        driver.FindElement(TestId.Is("add-new")).Click();

        // Waitr looks every 200 ms, for up to 10 seconds.
        var wait = SeleniumWait.Create(driver, TimeSpan.FromSeconds(10), TimeSpan.FromMilliseconds(200));
        wait.IgnoreExceptionTypes(typeof(NoSuchElementException));
        wait.Until(d => d.FindElement(TestId.Is("new-message")).Displayed);
    }

    private sealed record Product(string name, decimal price);
}
// end:toolkit
