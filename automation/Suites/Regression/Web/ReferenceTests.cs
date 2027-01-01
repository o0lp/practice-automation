namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>The pages that explain testing: the glossary with its filter, the diagrams and the code.</summary>
[Category("Regression")]
public sealed class ReferenceTests : BrowserTest
{
    [Test]
    public async Task The_glossary_can_be_filtered()
    {
        await OpenAsync("/glossary");
        var terms = Get("term");
        var all = await terms.CountAsync();
        await ShowsAsync("term-status", $"{all} terms");

        await FillAsync("term-filter", "smoke test");
        await Expect(Page.Locator("#smoke-test")).ToBeVisibleAsync();
        await Expect(Page.Locator("#mock")).ToBeHiddenAsync();
        await FillAsync("term-filter", "zzzz");
        await ShowsAsync("term-status", "No terms match.");
        await FillAsync("term-filter", "");
        await ShowsAsync("term-status", $"{all} terms");

        await Get("term-topic").SelectOptionAsync("doubles");
        await Expect(Page.Locator("#mock")).ToBeVisibleAsync();
        await Expect(Page.Locator("#smoke-test")).ToBeHiddenAsync();
        var shown = await terms.Filter(new() { Visible = true }).CountAsync();
        await ShowsAsync("term-status", $"{shown} terms");
        shown.IsLessThan(all, "terms in one topic");

        // The index lists every term, and leads to one that the filter hides.
        await ClickAsync("term-index-summary");
        await Expect(Get("term-index-link")).ToHaveCountAsync(all);
        await Get("term-index-link").Filter(new() { HasText = "Smoke test" }).ClickAsync();
        await Expect(Page.Locator("#smoke-test")).ToBeInViewportAsync();
        await ShowsAsync("term-status", $"{all} terms");
    }

    [Test]
    public async Task Diagrams_show_their_source_and_copy_it()
    {
        foreach (var page in await Site.ReferenceAsync())
        {
            await OpenAsync(page.Path);
            var diagram = Page.Locator(".diagram").First;
            await Expect(diagram.GetByTestId("diagram-image")).ToBeVisibleAsync();
            var source = diagram.GetByTestId("diagram-source-text");
            await Expect(source).ToBeHiddenAsync();
            await diagram.GetByTestId("diagram-source-summary").ClickAsync();
            await Expect(source).ToBeVisibleAsync();
            using (await UseClipboardAsync())
            {
                await diagram.GetByTestId("diagram-copy").ClickAsync();
                await Expect(diagram.GetByTestId("diagram-copy")).ToHaveTextAsync("Copied");
                var copied = await Page.EvaluateAsync<string>("() => navigator.clipboard.readText()");
                var expected = await source.TextContentAsync() ?? throw new InvalidOperationException("Diagram source did not contain text.");
                copied.Replace("\r\n", "\n", StringComparison.Ordinal).IsEqualTo(expected.Replace("\r\n", "\n", StringComparison.Ordinal), $"copied diagram on {page.Path}");
            }
        }
    }

    [Test]
    public async Task The_pyramid_shows_code_in_the_chosen_language()
    {
        await OpenAsync("/testing-pyramid");
        var block = Get("code-api-test");
        await block.GetByTestId("code-language").SelectOptionAsync("playwright-python");
        foreach (var each in await Page.Locator(".code").AllAsync())
        {
            await Expect(each.GetByTestId("code-text").Filter(new() { Visible = true })).ToContainTextAsync("def test_");
        }

        using (await UseClipboardAsync())
        {
            await block.GetByTestId("code-copy").ClickAsync();
            await Expect(block.GetByTestId("code-copy")).ToHaveTextAsync("Copied");
            (await Page.EvaluateAsync<string>("() => navigator.clipboard.readText()")).Contains("def test_").IsTrue("copied code");
        }
    }

    [Test]
    public async Task The_page_about_smoke_tests_shows_how_to_run_only_those()
    {
        await OpenAsync("/smoke-sanity-and-regression-testing");
        var block = Get("code-run");
        await block.GetByTestId("code-language").SelectOptionAsync("playwright-csharp");
        var shown = block.GetByTestId("code-text").Filter(new() { Visible = true });
        await Expect(shown).ToContainTextAsync("dotnet test --filter TestCategory=Smoke");
        using (await UseClipboardAsync())
        {
            await block.GetByTestId("code-copy").ClickAsync();
            await Expect(block.GetByTestId("code-copy")).ToHaveTextAsync("Copied");
            (await Page.EvaluateAsync<string>("() => navigator.clipboard.readText()")).Contains("TestCategory=Smoke").IsTrue("copied command");
        }
    }
}
