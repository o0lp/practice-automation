using System.Text;
using System.Text.RegularExpressions;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>The course: code in each language, quizzes, tasks, progress and the tools inside the lessons.</summary>
[Category("Regression")]
public sealed class LearnTests : BrowserTest
{
    [Test]
    public async Task The_course_can_be_finished()
    {
        var lessons = await Site.LessonsAsync();
        await OpenAsync("/learn");
        await ShowsAsync("course-progress", "Start with the first lesson.");
        foreach (var lesson in lessons)
        {
            await OpenAsync(lesson.Path);
            foreach (var question in await Get("question").AllAsync())
            {
                var right = int.Parse((await question.GetAttributeAsync("data-answer"))!);
                var options = question.GetByTestId("option");
                await options.Nth(right == 0 ? 1 : 0).CheckAsync();
                await Expect(question.GetByTestId("question-result")).ToHaveTextAsync("Not quite. Try another answer.");
                await options.Nth(right).CheckAsync();
                await Expect(question.GetByTestId("question-result")).ToHaveTextAsync(new Regex("^Right\\. .+"));
            }

            await Get("task-done").Last.CheckAsync();
            await ClickAsync("lesson-done");
            await ShowsAsync("lesson-done", "Done");
        }

        await Page.ReloadAsync();
        await ReadyAsync(Page);
        await Expect(Get("task-done").Last).ToBeCheckedAsync();
        await Expect(Get("task-done").First).Not.ToBeCheckedAsync();
        await ClickAsync("lesson-done");
        await ShowsAsync("lesson-done", "Mark as done");
        await OpenAsync("/learn");
        await ShowsAsync("course-progress", $"{lessons.Count - 1} of {lessons.Count} lessons done.");
        await OpenAsync(lessons[^1].Path);
        await ClickAsync("lesson-done");
        await OpenAsync("/learn");
        await ShowsAsync("course-progress", "You finished the course.");
    }

    [Test]
    public async Task Lessons_follow_each_other()
    {
        var lessons = await Site.LessonsAsync();
        await OpenAsync(lessons[0].Path);
        await Expect(Get("previous-lesson")).ToHaveCountAsync(0);
        foreach (var lesson in lessons.Skip(1))
        {
            await ClickAsync("next-lesson");
            await Expect(Page).ToHaveURLAsync($"{Site.BaseUrl}{lesson.Path}");
        }

        await Expect(Get("next-lesson")).ToHaveCountAsync(0);
        await ClickAsync("previous-lesson");
        await Expect(Page).ToHaveURLAsync($"{Site.BaseUrl}{lessons[^2].Path}");
    }

    [Test]
    public async Task Code_shows_and_copies_in_every_language()
    {
        foreach (var lesson in await Site.LessonsAsync())
        {
            await OpenAsync(lesson.Path);
            foreach (var block in await Page.Locator(".code").AllAsync())
            {
                var shown = block.GetByTestId("code-text").Filter(new() { Visible = true });
                var seen = new List<string>();
                foreach (var language in await block.GetByTestId("code-language").Locator("option").EvaluateAllAsync<string[]>("options => options.map(option => option.value)"))
                {
                    await block.GetByTestId("code-language").SelectOptionAsync(language);
                    await Expect(shown).ToHaveCountAsync(1);
                    seen.Add(await shown.InnerTextAsync());
                }

                seen.AllSatisfy(code => code.Length > 10, $"each language has code in {lesson.Slug}");
                if (await block.GetByTestId("code-system").CountAsync() > 0)
                {
                    var pipelines = new List<string>();
                    foreach (var system in await block.GetByTestId("code-system").Locator("option").EvaluateAllAsync<string[]>("options => options.map(option => option.value)"))
                    {
                        await block.GetByTestId("code-system").SelectOptionAsync(system);
                        pipelines.Add(await shown.InnerTextAsync());
                    }

                    pipelines.HasNoDuplicates("pipelines");
                }

                using var turn = await UseClipboardAsync();
                await block.GetByTestId("code-copy").ClickAsync();
                await Expect(block.GetByTestId("code-copy")).ToHaveTextAsync("Copied");
                var copied = await Page.EvaluateAsync<string>("() => navigator.clipboard.readText()");
                copied.ReplaceLineEndings("\n").Trim().IsEqualTo((await shown.Locator("pre").Or(shown).First.InnerTextAsync()).ReplaceLineEndings("\n").Trim(), $"copied code in {lesson.Slug}");
            }
        }
    }

    [Test]
    public async Task The_chosen_language_is_remembered()
    {
        await OpenAsync("/learn");
        await Get("language").SelectOptionAsync("selenium-python");
        await OpenAsync("/learn/page-objects");
        await Expect(Get("code-page-object").GetByTestId("code-language")).ToHaveValueAsync("selenium-python");
        await Expect(Get("code-page-object").GetByTestId("code-text").Filter(new() { Visible = true })).ToContainTextAsync("class LoginPage:");
    }

    [Test]
    public async Task The_locator_playground_solves_each_exercise()
    {
        await OpenAsync("/learn/find-locators");
        var result = Get("playground-result");
        await FillAsync("playground-input", "tr");
        await Expect(result).ToContainTextAsync("You need 3.");
        await FillAsync("playground-input", "tr[");
        await Expect(result).ToContainTextAsync("isn’t valid CSS");
        foreach (var (kind, locator) in new[]
        {
            ("css", "[data-testid='order']"), ("testid", "orders"), ("testid", "order-status"),
            ("xpath", "//tr[@data-testid='order'][contains(., 'Ben')]"), ("xpath", "//tr[@data-testid='order'][contains(., 'Chen')]//button"),
        })
        {
            await Get("playground-kind").SelectOptionAsync(kind);
            await FillAsync("playground-input", locator);
            await Expect(result).ToHaveTextAsync("Solved. Go on to the next exercise.");
            if (locator.Contains("Ben"))
            {
                await FillAsync("playground-input", "//tr[@data-testid='order'][2]");
                await Expect(result).ToContainTextAsync("without a position");
            }

            await ClickAsync("playground-skip");
        }

        await Get("open-order").First.ClickAsync();
        await Expect(Get("playground-task")).ToContainTextAsync("Exercise 1");
    }

    [Test]
    public async Task The_coverage_tracker_counts_and_exports()
    {
        var pages = await Site.PagesAsync();
        await OpenAsync("/learn/full-regression");
        await Expect(Get("tracker-row")).ToHaveCountAsync(pages.Count);
        await Page.GetByLabel("Checkboxes and radio buttons, smoke").CheckAsync();
        await Page.GetByLabel("Checkboxes and radio buttons, regression").CheckAsync();
        await Page.ReloadAsync();
        await ShowsAsync("tracker-total", $"Regression: 1 of {pages.Count} pages. Smoke: 1.");
        await Get("tracker-group").SelectOptionAsync("sign-in");
        await Expect(Get("tracker-row")).ToHaveCountAsync(pages.Count(page => page.Category == "sign-in"));
        var file = await DownloadAsync("tracker-download");
        file.Name.IsEqualTo("coverage.csv");
        var lines = Encoding.UTF8.GetString(file.Content).Split("\r\n");
        var scenarios = (await Site.CatalogAsync()).GetProperty("pages").EnumerateArray().Sum(page => page.GetProperty("scenarios").GetArrayLength());
        lines.HasCount(scenarios + 1, "a line for each thing to test, and a heading");
        lines.Count(line => line.EndsWith("\"yes\",\"yes\"", StringComparison.Ordinal)).IsEqualTo(5, "lines of the page that was ticked");
    }

    [Test]
    public async Task The_bug_report_builder_checks_and_exports()
    {
        await OpenAsync("/learn/report-bugs");
        var missing = Page.Locator("[data-testid=report-check][data-passed=false]");
        await Expect(missing).ToHaveCountAsync(9);
        await FillAsync("report-title", "Broken");
        await FillAsync("report-actual", "It doesn't work.");
        await Expect(missing).ToHaveCountAsync(9);

        await FillAsync("report-title", "Coupon SAVE10 is refused in small letters");
        await FillAsync("report-where", "Shop, Chrome on Windows");
        await FillAsync("report-steps", "1. Open the shop\n2) Enter save10");
        await FillAsync("report-expected", "$2.85 off");
        await FillAsync("report-actual", "The page says that it does not exist.");
        await Get("report-often").SelectOptionAsync(new SelectOptionValue { Index = 1 });
        await Get("report-severity").SelectOptionAsync(new SelectOptionValue { Index = 1 });
        await FillAsync("report-evidence", "Screenshot attached");
        await Expect(missing).ToHaveCountAsync(0);
        await Page.ReloadAsync();
        await ReadyAsync(Page);
        await Expect(Get("report-preview")).ToContainTextAsync("2. Enter save10");

        string copied;
        using (await UseClipboardAsync())
        {
            await ClickAsync("report-copy");
            await ShowsAsync("report-copy", "Copied");
            copied = (await Page.EvaluateAsync<string>("() => navigator.clipboard.readText()")).ReplaceLineEndings("\n");
        }

        var file = await DownloadAsync("report-download");
        file.Name.IsEqualTo("bug-report.md");
        Encoding.UTF8.GetString(file.Content).IsEqualTo(copied);
        await ClickAsync("report-clear");
        await Expect(missing).ToHaveCountAsync(9);
        await ClickAsync("report-example");
        await Expect(missing).ToHaveCountAsync(0);
    }
}
