namespace PracticeAutomation.Suites;

/// <summary>Keeps one browser for each test process. Tests get a context each, which is quick and shares nothing.</summary>
[SetUpFixture]
public sealed class SharedBrowser
{
    public static IPlaywright Playwright { get; private set; } = null!;

    public static IBrowser Browser { get; private set; } = null!;

    [OneTimeSetUp]
    public static async Task StartAsync()
    {
        Playwright = await Microsoft.Playwright.Playwright.CreateAsync();
        Browser = await Playwright.Chromium.LaunchAsync(new() { ExecutablePath = Environment.GetEnvironmentVariable("CHROMIUM_PATH") is { Length: > 0 } path ? path : null });
    }

    [OneTimeTearDown]
    public static async Task StopAsync()
    {
        await Browser.DisposeAsync();
        Playwright.Dispose();
    }
}
