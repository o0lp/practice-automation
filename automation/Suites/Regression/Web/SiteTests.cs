using System.Collections.Concurrent;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>What all pages share, and what each page promises: its test ids, its controls and links that work.</summary>
[Category("Regression")]
public sealed class SiteTests : BrowserTest
{
    // Everything a visitor can operate, except links, which are followed below. Swagger UI is a finished product with its own tests.
    private const string Controls = ":is(button, input, select, textarea, summary, [contenteditable=true], [draggable=true], [role=button], [role=slider], [role=treeitem]):not(#swagger *)";

    // One button of the locator challenges is hidden for good, so that a careless locator finds it.
    private const string NeverShown = "challenge-7-decoy";

    /// <summary>Links that fail on purpose, with the status that each must have.</summary>
    private static readonly Dictionary<string, int> BadLinks = new() { ["/practice/no-such-page"] = 404, ["/api/status/500"] = 500, ["/api/schemes/basic"] = 401 };

    private static readonly ConcurrentDictionary<string, Task<int>> Statuses = new();

    [TestCase("elements")]
    [TestCase("forms")]
    [TestCase("sign-in")]
    [TestCase("data")]
    [TestCase("waiting")]
    [TestCase("overlays")]
    [TestCase("interactions")]
    [TestCase("locators")]
    [TestCase("browser")]
    [TestCase("quality")]
    [TestCase("apps")]
    [TestCase("learn")]
    [TestCase("reference")]
    [TestCase("site")]
    public async Task Pages_keep_their_test_ids_controls_and_links(string group)
    {
        IEnumerable<SitePage> pages = group switch
        {
            "learn" => await Site.LessonsAsync(),
            "reference" => await Site.ReferenceAsync(),
            "site" => new[] { "/", "/learn", "/guide", "/api-docs" }.Select(path => new SitePage(path, "", path, "site", [])),
            _ => (await Site.PagesAsync()).Where(page => page.Category == group),
        };
        foreach (var page in pages)
        {
            // The locator challenges leave their test ids out until the visitor asks.
            await OpenAsync(page.Slug == "locator-challenges" ? $"{page.Path}?testids=on" : page.Path);
            var present = (await Page.Locator("[data-testid]").EvaluateAllAsync<string[]>("all => all.map(element => element.dataset.testid)")).ToHashSet();
            page.TestIds.Where(id => !present.Contains(id)).IsEmpty($"test ids missing from {page.Path}");
            foreach (var id in page.TestIds.Where(present.Contains))
            {
                Evidence.Add("testid", $"{page.Slug}|{id}");
            }

            // What every page has counts once for the whole site. The rest has to be used on its own page.
            var controls = await Page.Locator(Controls).EvaluateAllAsync<string[]>("""
                all => all.map(element => `${element.closest('main') && !element.closest('.scenarios') ? location.pathname : '*'}|${element.dataset.testid ?? ''}`)
                """);
            controls.Where(control => control.EndsWith('|')).IsEmpty($"controls without a test id on {page.Path}");
            foreach (var control in controls.Where(control => !control.EndsWith($"|{NeverShown}", StringComparison.Ordinal)))
            {
                Evidence.Add("needs", control);
            }

            var links = await Page.Locator("a[href^='/']:not(#swagger *)").EvaluateAllAsync<string[]>("all => all.map(link => link.getAttribute('href').split('#')[0])");
            foreach (var link in links.Distinct())
            {
                var status = await Statuses.GetOrAdd(link, async address => (await Context.APIRequest.GetAsync(address)).Status);
                status.IsEqualTo(BadLinks.GetValueOrDefault(link, 200), $"status of {link}, linked from {page.Path}");
            }
        }
    }

    [Test]
    public async Task The_home_page_lists_and_filters_the_pages()
    {
        var pages = await Site.PagesAsync();
        await OpenAsync("/");
        foreach (var page in pages)
        {
            await Expect(Page.Locator($"main a[href='{page.Path}']")).ToHaveTextAsync(page.Title);
        }

        await FillAsync("page-filter", "drag and drop");
        await Expect(Page.Locator("[data-page]:visible").First).ToBeVisibleAsync();
        await ShowsAsync("page-filter-status", $"{await Page.Locator("[data-page]:visible").CountAsync()} {(await Page.Locator("[data-page]:visible").CountAsync() == 1 ? "page" : "pages")}");
        await FillAsync("page-filter", "zzzz");
        await ShowsAsync("page-filter-status", "No pages match.");
        await FillAsync("page-filter", "");
        await ShowsAsync("page-filter-status", $"{pages.Count} pages");
    }

    [Test]
    public async Task The_tour_starts_when_somebody_asks_for_it()
    {
        await OpenAsync("/");
        await Expect(Get("tour-question")).ToHaveCountAsync(0);
        await ClickAsync("tour-start");
        await ShowsAsync("tour-title", "Learn step by step");
        await ClickAsync("tour-next");
        await ClickAsync("tour-back");
        await ShowsAsync("tour-count", "1 of 4");
        await ClickAsync("tour-close");
        await Expect(Get("tour")).ToHaveCountAsync(0);
        await ClickAsync("tour-start");
        for (var step = 1; step < 4; step++)
        {
            await ClickAsync("tour-next");
        }

        await ShowsAsync("tour-title", "Get a locator");
        await ClickAsync("tour-done");
        await Expect(Get("tour")).ToHaveCountAsync(0);
    }

    [Test]
    public async Task The_menu_theme_and_checklist_work_on_every_page()
    {
        await OpenAsync("buttons");
        await Expect(Get("nav-buttons")).ToHaveAttributeAsync("aria-current", "page");
        foreach (var summary in await Get("page-nav").Locator("summary").AllAsync())
        {
            var open = await summary.EvaluateAsync<bool>("summary => summary.parentElement.open");
            await summary.ClickAsync();
            await Expect(summary.Locator("..")).ToHaveJSPropertyAsync("open", !open);
        }

        await Page.Keyboard.PressAsync("Home");
        await Get("skip-link").FocusAsync();
        await Page.Keyboard.PressAsync("Enter");
        new Uri(Page.Url).Fragment.IsEqualTo("#main");

        await Get("scenario-done").Nth(1).CheckAsync();
        await ClickAsync("theme-toggle");
        await Expect(Page.Locator("html")).ToHaveAttributeAsync("data-theme", "dark");
        await Page.ReloadAsync();
        await ReadyAsync(Page);
        await Expect(Page.Locator("html")).ToHaveAttributeAsync("data-theme", "dark");
        await ShowsAsync("theme-toggle", "Light theme");
        await Expect(Get("scenario-done").Nth(1)).ToBeCheckedAsync();
        await Expect(Get("scenario-done").First).Not.ToBeCheckedAsync();
        await Expect(Get("github-sponsors")).ToHaveAttributeAsync("href", "https://github.com/sponsors/o0lp");
        await Expect(Get("buy-me-a-coffee")).ToHaveAttributeAsync("href", new System.Text.RegularExpressions.Regex("^https://buymeacoffee.com/"));
        await Expect(Get("contact-link")).ToHaveAttributeAsync("href", "https://o0lp.com/contact?about=practice-automation");
        await Expect(Get("legal-link")).ToHaveAttributeAsync("href", "https://o0lp.com/legal#practice-automation");
        await Expect(Get("privacy-link")).ToHaveAttributeAsync("href", "https://o0lp.com/privacy");
    }

    [Test]
    public async Task The_sandbox_can_be_reset()
    {
        await Api.PostAsync("/api/todos", new { title = "Only here" });
        await OpenAsync("todo-list");
        await ShowsAsync("sandbox-id", Sandbox);
        await Expect(Page.GetByText("Only here")).ToBeVisibleAsync();
        await ClickAsync("sandbox-reset");
        await ShowsAsync("sandbox-status", "Your data is back to how it started. Reload to see it.");
        await Page.ReloadAsync();
        await Expect(Get("todo")).ToHaveCountAsync(5);
        await Expect(Page.GetByText("Only here")).ToHaveCountAsync(0);

        await OpenAsync($"/practice/todo-list?sandbox={Sandbox}-other");
        await ShowsAsync("sandbox-id", $"{Sandbox}-other");
    }

    [Test]
    public async Task The_inspector_describes_without_pressing()
    {
        await OpenAsync("todo-list");
        await ClickAsync("inspect-toggle");
        await Get("inspect-tool").SelectOptionAsync("playwright-csharp");
        var row = Get("todo").First;
        await row.GetByTestId("delete-todo").ClickAsync();
        await ShowsAsync("inspect-id", "delete-todo");
        await ShowsAsync("inspect-role", "button");
        await Expect(Get("todo")).ToHaveCountAsync(5);
        using (await UseClipboardAsync())
        {
            await Get("inspect-copy").First.ClickAsync();
            await Expect(Get("inspect-copy").First).ToHaveTextAsync("Copied");
            (await Page.EvaluateAsync<string>("() => navigator.clipboard.readText()")).IsEqualTo(await Get("inspect-locator-code").First.InnerTextAsync());
        }

        await Get("inspect-tool").SelectOptionAsync("selenium-java");
        await Expect(Get("inspect-locator-code").First).ToContainTextAsync("By.xpath(");
        await ClickAsync("inspect-close");
        await Expect(Get("inspector")).ToHaveCountAsync(0);
        await Expect(Get("inspect-toggle")).ToBeFocusedAsync();
    }

    [Test]
    public async Task The_api_page_lists_every_route_and_calls_one()
    {
        await OpenAsync("/api-docs");
        var tags = (await Site.OpenApiAsync()).GetProperty("paths").EnumerateObject().SelectMany(path => path.Value.EnumerateObject())
            .SelectMany(operation => operation.Value.GetProperty("tags").EnumerateArray()).Select(tag => tag.GetString()).Distinct().Count();
        await Expect(Page.Locator(".opblock-tag")).ToHaveCountAsync(tags);
        await Page.GetByRole(AriaRole.Heading, new() { Name = "HTTP basics" }).ClickAsync();
        await Page.GetByText("Check that the API is up").ClickAsync();
        await Page.GetByRole(AriaRole.Button, new() { Name = "Execute" }).ClickAsync();
        await Expect(Page.Locator(".live-responses-table").GetByText("\"status\": \"ok\"")).ToBeVisibleAsync();
    }
}
