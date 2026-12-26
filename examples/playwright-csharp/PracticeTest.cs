using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;

namespace PracticeTests;

// lesson:base
/// <summary>Gives every test its own data, and keeps a trace when a test fails.</summary>
public abstract class PracticeTest : PageTest
{
    protected static readonly string BaseUrl = Environment.GetEnvironmentVariable("BASE_URL") ?? "http://localhost:8787";

    protected string Sandbox { get; private set; } = "";
    protected IAPIRequestContext Api { get; private set; } = null!;

    public override BrowserNewContextOptions ContextOptions() => new() { BaseURL = BaseUrl };

    [SetUp]
    public async Task StartAsync()
    {
        Sandbox = $"test-{Guid.NewGuid()}";
        Api = await Playwright.APIRequest.NewContextAsync(new()
        {
            BaseURL = BaseUrl,
            ExtraHTTPHeaders = new Dictionary<string, string> { ["X-Sandbox-Id"] = Sandbox },
        });
        await Context.AddCookiesAsync([new() { Name = "sandbox", Value = Sandbox, Url = BaseUrl }]);
        await Context.Tracing.StartAsync(new() { Screenshots = true, Snapshots = true });
    }

    [TearDown]
    public async Task FinishAsync()
    {
        var failed = TestContext.CurrentContext.Result.Outcome.Status == NUnit.Framework.Interfaces.TestStatus.Failed;
        var path = Path.Combine("traces", $"{TestContext.CurrentContext.Test.ID}.zip");
        await Context.Tracing.StopAsync(new() { Path = failed ? path : null });
        await Api.DisposeAsync();
    }
}
// end:base
