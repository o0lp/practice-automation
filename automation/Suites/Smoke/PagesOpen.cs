namespace PracticeAutomation.Suites.Smoke;

/// <summary>Every page of the site opens, shows its own title and has no script errors. New pages join by themselves.</summary>
[Category("Smoke")]
public sealed class PagesOpen : BrowserTest
{
    // The links page shows a broken image on purpose. Being signed out is a 401 on the account page.
    private static readonly Dictionary<string, string> Expected = new() { ["links"] = "404", ["account"] = "401" };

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
    public async Task Practice_pages_open(string category)
    {
        var pages = (await Site.PagesAsync()).Where(page => page.Category == category).ToList();
        pages.IsNotEmpty($"pages in {category}");
        await CheckAsync(pages);
    }

    [Test]
    public async Task Lessons_open()
    {
        var lessons = await Site.LessonsAsync();
        lessons.IsNotEmpty("lessons");
        await CheckAsync(lessons);
    }

    [Test]
    public async Task Reference_pages_open()
    {
        var pages = await Site.ReferenceAsync();
        pages.IsNotEmpty("reference pages");
        await CheckAsync(pages);
    }

    [Test]
    public async Task Home_course_guide_and_api_pages_open()
    {
        await CheckAsync(
        [
            new("/learn", "Learn test automation", "learn", "site", []),
            new("/api-docs", "API", "api-docs", "site", []),
        ]);
        await CheckAsync([new("/guide", "Guide", "guide", "site", [])], "guide-heading");
        await CheckAsync([new("/", "Learn and practise test automation", "home", "site", [])], "hero-heading");
    }

    [Test]
    public async Task An_unknown_address_shows_the_404_page()
    {
        var response = await Page.GotoAsync("/practice/no-such-page");
        response!.Status.IsEqualTo(404, "status");
        await Expect(Get("not-found")).ToContainTextAsync("There is no page at this address.");
        Evidence.Add("page", "/404");
    }

    private async Task CheckAsync(IEnumerable<SitePage> pages, string heading = "page-title")
    {
        foreach (var entry in pages)
        {
            // A new tab for each page, so a late error can't be blamed on the next one.
            var tab = await Context.NewPageAsync();
            var problems = new List<string>();
            tab.PageError += (_, error) => problems.Add(error);
            tab.Console += (_, message) =>
            {
                if (message.Type == "error" && !(Expected.TryGetValue(entry.Slug, out var known) && message.Text.Contains(known)))
                {
                    problems.Add(message.Text);
                }
            };
            await OpenAsync(entry.Path, tab);
            (await tab.GetByTestId(heading).InnerTextAsync()).IsEqualTo(entry.Title, $"heading of {entry.Path}");
            problems.IsEmpty($"script errors on {entry.Path}");
            await tab.CloseAsync();
            Evidence.Add("page", entry.Path);
        }
    }
}
