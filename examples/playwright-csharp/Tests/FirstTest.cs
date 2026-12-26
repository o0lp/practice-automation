// lesson:first-test
using Microsoft.Playwright.NUnit;

namespace PracticeTests.Tests;

public sealed class FirstTest : PageTest
{
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("BASE_URL") ?? "http://localhost:8787";

    [Test]
    public async Task Clicking_the_button_shows_a_message()
    {
        await Page.GotoAsync($"{BaseUrl}/practice/buttons");

        await Page.GetByTestId("click").ClickAsync();

        await Expect(Page.GetByTestId("click-result")).ToHaveTextAsync("You clicked.");
    }
}
// end:first-test
