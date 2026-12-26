namespace PracticeTests.Tests;

public sealed class WaitingTests : PracticeTest
{
    [Test]
    public async Task Waits_for_what_the_user_waits_for()
    {
        await Page.GotoAsync("/practice/dynamic-loading");

        // lesson:waits
        await Page.GetByTestId("add-new").ClickAsync();

        // Checks again and again until it is true, for up to 5 seconds.
        await Expect(Page.GetByTestId("new-message")).ToBeVisibleAsync();

        // Something slower than usual gets its own limit.
        await Page.GetByTestId("random-start").ClickAsync();
        await Expect(Page.GetByTestId("random-result")).ToHaveTextAsync("Done.", new() { Timeout = 10_000 });
        // end:waits
    }
}
