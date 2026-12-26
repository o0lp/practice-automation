using System.Reflection;
using NUnit.Framework.Interfaces;
using Softly.Automation.NUnit;
using Softly.Logging;
using Waitr.Playwright;

namespace PracticeAutomation.Suites.Support;

/// <summary>The base of every test: a sandbox of its own, an API client for it, and a record of what the test covered.</summary>
public abstract class PracticeTest : SoftlyTest
{
    // A line for each check that passed is enough. Failures always come with their details.
    protected override AssertionOptions AssertionLogOptions => new() { LogDetailedPassingAssertions = false };

    protected Evidence Evidence { get; } = new();

    protected ApiClient Api { get; private set; } = null!;

    protected string Sandbox => Api.Sandbox;

    [SetUp]
    public void CreateSandbox() => Api = new ApiClient($"auto-{Guid.NewGuid():N}", Evidence);

    [TearDown]
    public void SaveEvidence()
    {
        foreach (var scenario in GetType().GetMethod(TestContext.CurrentContext.Test.MethodName!)!.GetCustomAttributes<ScenarioAttribute>())
        {
            Evidence.Add("scenario", $"{scenario.Page}|{scenario.Text}");
        }

        Evidence.Save(TestContext.CurrentContext.Test.FullName);
    }

    /// <summary>Whether this test failed so far. Softly reports its failures after this class's own clean-up, so ask it too.</summary>
    protected bool Failed => Logging.FailCount > 0 || TestContext.CurrentContext.Result.Outcome.Status == TestStatus.Failed;
}

/// <summary>A test that uses the site in a browser. The browser and <see cref="PracticeTest.Api"/> share the sandbox.</summary>
public abstract class BrowserTest : PracticeTest
{
    // Reports each control that is used, by its test id. Links, and the checklist that every page has, are counted elsewhere.
    private const string WatchControls = """
        for (const type of ['click', 'dblclick', 'contextmenu', 'pointerdown', 'input', 'change', 'keydown', 'dragstart'])
          window.addEventListener(type, (event) => {
            const from = event.composedPath()[0];
            const element = from instanceof Element ? from.closest('[data-testid]') : null;
            // While the inspector is open, a click chooses an element and doesn't press it.
            const inspector = document.querySelector('[data-testid=inspector]');
            if (element && (!inspector || inspector.contains(element))) window.noteControl?.(`${location.pathname}|${element.dataset.testid}`);
          }, { capture: true, passive: true });
        """;

    private static readonly SemaphoreSlim Clipboard = new(1);

    private readonly List<IBrowserContext> _contexts = [];

    protected IBrowserContext Context { get; private set; } = null!;

    /// <summary>The page that the helpers below use. A test with several tabs sets it to the one it works in.</summary>
    protected IPage Page { get; set; } = null!;

    /// <summary>The settings of this class's browser contexts.</summary>
    protected virtual BrowserNewContextOptions Options => new();

    [SetUp]
    public async Task OpenBrowserAsync()
    {
        Context = await NewContextAsync(Options);
        Page = await Context.NewPageAsync();
    }

    [TearDown]
    public async Task CloseBrowserAsync()
    {
        foreach (var context in _contexts)
        {
            if (Failed)
            {
                var file = Path.Combine(TestContext.CurrentContext.WorkDirectory, "traces", $"{Guid.NewGuid():N}.zip");
                await context.Tracing.StopAsync(new() { Path = file });
                TestContext.AddTestAttachment(file, "Playwright trace. Open it at https://trace.playwright.dev");
            }

            await context.CloseAsync();
        }
    }

    /// <summary>Opens another browser context in the same sandbox, for example with another time zone.</summary>
    protected async Task<IBrowserContext> NewContextAsync(BrowserNewContextOptions options)
    {
        options.BaseURL = Site.BaseUrl;
        var context = await SharedBrowser.Browser.NewContextAsync(options);
        _contexts.Add(context);
        context.SetDefaultTimeout(10_000);
        await context.AddCookiesAsync([new() { Name = "sandbox", Value = Sandbox, Url = Site.BaseUrl }]);
        await context.ExposeFunctionAsync("noteControl", (string control) => Evidence.Add("control", control));
        await context.AddInitScriptAsync(WatchControls);
        await context.Tracing.StartAsync(new() { Screenshots = true, Snapshots = true });
        context.Response += (_, response) =>
        {
            if (response.Request.IsNavigationRequest && response.Status == 200)
            {
                Evidence.Add("visit", new Uri(response.Url).AbsolutePath);
            }
        };
        return context;
    }

    /// <summary>Opens a page and waits until its controls respond. A practice page can be named by its last part.</summary>
    protected async Task<IPage> OpenAsync(string path, IPage? page = null)
    {
        page ??= Page;
        var address = path.StartsWith('/') ? path : $"/practice/{path}";
        var response = await page.GotoAsync(address);
        (response?.Status ?? 0).IsEqualTo(200, $"status of {address}");
        await ReadyAsync(page);
        return page;
    }

    /// <summary>Waits for the document with Waitr, and then for the site's own sign that its scripts have run.</summary>
    protected static async Task ReadyAsync(IPage page)
    {
        await PlaywrightWait.ForPageReadyAsync(page, TimeSpan.FromSeconds(15));
        await Expect(page.Locator("html")).ToHaveAttributeAsync("data-ready", "true", new() { Timeout = 15_000 });
    }

    protected ILocator Get(string testId) => Page.GetByTestId(testId);

    protected ILocator Button(string name) => Page.GetByRole(AriaRole.Button, new() { Name = name, Exact = true });

    protected Task ClickAsync(string testId) => Get(testId).ClickAsync();

    protected Task FillAsync(string testId, string value) => Get(testId).FillAsync(value);

    /// <summary>Waits until an element shows exactly this text.</summary>
    protected Task ShowsAsync(string testId, string text, float seconds = 5) => Expect(Get(testId)).ToHaveTextAsync(text, new() { Timeout = seconds * 1000 });

    protected Task<string> TextAsync(string testId) => Get(testId).InnerTextAsync();

    /// <summary>Checks that a control is switched off, which is all a visitor can find out about it.</summary>
    protected async Task IsOffAsync(string testId)
    {
        await Expect(Get(testId)).ToBeDisabledAsync();
        Evidence.Add("control", $"{new Uri(Page.Url).AbsolutePath}|{testId}");
    }

    /// <summary>
    /// Waits for this test's turn to use the clipboard, and holds it until the result is disposed. All tests share one browser,
    /// and a browser has one clipboard.
    /// </summary>
    protected async Task<IDisposable> UseClipboardAsync()
    {
        await Context.GrantPermissionsAsync(["clipboard-read", "clipboard-write"]);
        await Clipboard.WaitAsync();
        return new ClipboardTurn();
    }

    /// <summary>Signs in on the login page.</summary>
    protected async Task SignInAsync(string username, string password = Site.Password)
    {
        await FillAsync("username", username);
        await FillAsync("password", password);
        await ClickAsync("sign-in");
    }

    /// <summary>Starts a download and returns its name and content.</summary>
    protected async Task<(string Name, byte[] Content)> DownloadAsync(string testId)
    {
        var download = await Page.RunAndWaitForDownloadAsync(() => ClickAsync(testId));
        return (download.SuggestedFilename, await File.ReadAllBytesAsync(await download.PathAsync()));
    }

    private sealed class ClipboardTurn : IDisposable
    {
        public void Dispose() => Clipboard.Release();
    }
}
