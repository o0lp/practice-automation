namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>Elements that are hard to find, hidden, or inside shadow roots.</summary>
[Category("Regression")]
public sealed class LocatorsTests : BrowserTest
{
    /// <summary>The eight answers, by role, name and place in the page. Nothing here depends on a class, an id or a position.</summary>
    private ILocator[] Answers()
    {
        ILocator Card(int number) => Get($"challenge-{number}");
        ILocator In(ILocator place, string name) => place.GetByRole(AriaRole.Button, new() { Name = name, Exact = true });
        return
        [
            In(Card(1), "Start engine"),
            In(Card(2).GetByRole(AriaRole.Listitem).Filter(new() { HasText = "Tea" }), "Buy"),
            In(Card(3), "My Button"),
            // The three options differ only by their class, so this one has to use it.
            Card(4).Locator(".btn-primary"),
            In(Card(5), "Delete"),
            In(Card(6), "Order number 42"),
            In(Card(7), "Continue"),
            In(Card(8).GetByRole(AriaRole.Row, new() { Name = "10:00" }).GetByRole(AriaRole.Cell).Last, "Free"),
        ];
    }

    private async Task SolveAsync(IEnumerable<ILocator> answers)
    {
        var solved = 0;
        foreach (var answer in answers)
        {
            await answer.ClickAsync();
            await ShowsAsync("score", $"{++solved} of 8 solved");
        }
    }

    [Test]
    [Scenario("locator-challenges", "Solve every challenge and check that the score is 8 of 8.")]
    [Scenario("locator-challenges", "Reload and check that your locators still work, because the ids change.")]
    public async Task All_eight_challenges_twice()
    {
        await OpenAsync("locator-challenges");
        var id = await Answers()[0].GetAttributeAsync("id");
        await SolveAsync(Answers());
        await Page.ReloadAsync();
        await ReadyAsync(Page);
        (await Answers()[0].GetAttributeAsync("id")).IsNotEqualTo(id, "id after a reload");
        await SolveAsync(Answers());
        await Get("challenge-7").GetByRole(AriaRole.Button).ClickAsync();
        await Get("challenge-5").GetByRole(AriaRole.Button, new() { Name = "Edit" }).ClickAsync();
        await ShowsAsync("score", "7 of 8 solved");
    }

    [Test]
    [Scenario("locator-challenges", "Solve them again without CSS classes or positions.")]
    public async Task All_eight_challenges_by_test_id()
    {
        await OpenAsync("locator-challenges");
        await ClickAsync("testids-link");
        await ReadyAsync(Page);
        await SolveAsync(Enumerable.Range(1, 8).Select(number => Get($"challenge-{number}-answer")));
        foreach (var number in new[] { 2, 4, 5, 8 })
        {
            await Get($"challenge-{number}-decoy").First.ClickAsync();
        }

        await ShowsAsync("score", "4 of 8 solved");
        await ShowsAsync("testids-link", "Hide the test ids");
    }

    [Test]
    [Scenario("shadow-dom", "Fill in the field inside the open shadow root.")]
    [Scenario("shadow-dom", "Reach the button two roots deep.")]
    [Scenario("shadow-dom", "Check that XPath can’t see inside a shadow root.")]
    [Scenario("shadow-dom", "Read text that a page passes into a slot.")]
    [Scenario("shadow-dom", "Show that a closed root can’t be reached, and test it through the keyboard instead.")]
    public async Task Shadow_roots()
    {
        await OpenAsync("shadow-dom");
        await ClickAsync("shadow-greet");
        await ShowsAsync("shadow-result", "Hello, stranger.");
        await FillAsync("shadow-name", "Ada");
        await ClickAsync("shadow-greet");
        await ShowsAsync("shadow-result", "Hello, Ada.");
        await ShowsAsync("slotted", "Slotted text");
        await ClickAsync("deep-button");
        await ShowsAsync("deep-result", "You went two roots deep.");
        await Expect(Page.Locator("xpath=//*[@data-testid='shadow-greet']")).ToHaveCountAsync(0);

        await Expect(Get("closed-button")).ToHaveCountAsync(0);
        await Get("deep-button").FocusAsync();
        await Page.Keyboard.PressAsync("Tab");
        await Page.Keyboard.PressAsync("Enter");
        await ShowsAsync("closed-result", "You pressed the closed button.");
    }

    [Test]
    [Scenario("hidden-elements", "Hide the buttons and check which ones your tool calls visible.")]
    [Scenario("hidden-elements", "Compare “not visible” with “not on the page”.")]
    [Scenario("hidden-elements", "Check which hidden buttons a screen reader would still find.")]
    public async Task Seven_ways_to_hide()
    {
        string[] ways = ["removed", "display", "visibility", "opacity", "zero", "offscreen", "covered"];
        await OpenAsync("hidden-elements");
        foreach (var way in ways)
        {
            await ClickAsync($"way-{way}");
        }

        await ClickAsync("toggle-hidden");
        await ShowsAsync("toggle-hidden", "Show the buttons");
        async Task<List<string>> WhichAsync(Func<string, Task<bool>> test)
        {
            var found = new List<string>();
            foreach (var way in ways)
            {
                if (await test(way))
                {
                    found.Add(way);
                }
            }

            return found;
        }

        (await WhichAsync(way => Get($"way-{way}").IsVisibleAsync())).SequenceEquals(["opacity", "offscreen", "covered"], "visible to Playwright");
        (await WhichAsync(async way => await Get($"way-{way}").CountAsync() == 1)).DoesNotContainValue("removed").HasCount(6, "still on the page");
        // Roles come from the accessibility tree, which is what a screen reader reads.
        (await WhichAsync(async way => await Get("hideable").GetByRole(AriaRole.Button).And(Get($"way-{way}")).CountAsync() == 1))
            .SequenceEquals(["opacity", "zero", "offscreen", "covered"], "found by a screen reader");
        await ClickAsync("toggle-hidden");
        await Expect(Get("way-removed")).ToBeVisibleAsync();
    }
}
