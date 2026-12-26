// lesson:toolkit
using Fetchly;
using Microsoft.Playwright;
using Softly.Automation.NUnit;
using Softly.Extensions;
using Waitr.Playwright;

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
    public async Task The_heading_matches_the_lesson()
    {
        using var playwright = await Playwright.CreateAsync();
        await using var browser = await playwright.Chromium.LaunchAsync();
        var page = await browser.NewPageAsync();
        await page.GotoAsync($"{BaseUrl}/learn/test-the-api");

        // Waitr waits until the page has settled.
        await PlaywrightWait.ForPageReadyAsync(page, TimeSpan.FromSeconds(10));

        (await page.GetByTestId("page-title").InnerTextAsync()).ContainsText("API", "heading");
        (await page.TitleAsync()).ContainsText("Practice Automation", "browser tab");
    }

    private sealed record Product(string name, decimal price);
}
// end:toolkit
