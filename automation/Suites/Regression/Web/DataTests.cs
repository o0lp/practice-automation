using System.Globalization;
using System.Text.RegularExpressions;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>Tables, the grid, long lists, the tree and charts.</summary>
[Category("Regression")]
public sealed class DataTests : BrowserTest
{
    private static decimal Money(string text) => decimal.Parse(text, NumberStyles.Currency, CultureInfo.GetCultureInfo("en-US"));

    [Test]
    [Scenario("tables", "Read the price in the row for Fountain Pen.")]
    [Scenario("tables", "Sort by price in both directions and check the order.")]
    [Scenario("tables", "Add up a column and compare it with the footer.")]
    [Scenario("tables", "Read a cell under a merged heading.")]
    public async Task Plain_tables()
    {
        await OpenAsync("tables");
        await Expect(Get("stock-row").Filter(new() { HasText = "Fountain Pen" }).GetByTestId("stock-cell-price")).ToHaveTextAsync("$28.00");
        (await Get("stock-cell-units").AllInnerTextsAsync()).Sum(int.Parse).IsEqualTo(int.Parse(await TextAsync("total-units")), "sum of the units");

        foreach (var (button, cells) in new[] { ("sort-name", "product"), ("sort-category", "category") })
        {
            await ClickAsync(button);
            (await Get($"stock-cell-{cells}").AllInnerTextsAsync()).IsInOrder(cells);
        }

        foreach (var (button, cells) in new[] { ("sort-price", "price"), ("sort-units", "units") })
        {
            await ClickAsync(button);
            (await Get($"stock-cell-{cells}").AllInnerTextsAsync()).Select(Money).IsInOrder($"{cells}, ascending");
            await ClickAsync(button);
            (await Get($"stock-cell-{cells}").AllInnerTextsAsync()).Select(Money).IsInDescendingOrder($"{cells}, descending");
        }

        await Expect(Get("stock-header-units")).ToHaveAttributeAsync("aria-sort", "descending");
        await Expect(Get("stock-header-price")).ToHaveAttributeAsync("aria-sort", "none");

        // The headings span two columns each, so 2026, first half, is the third number in the row.
        await Expect(Get("merged-row").Filter(new() { HasText = "South" }).Locator("td").Nth(2)).ToHaveTextAsync("97");
    }

    private Task LoadedAsync() => Expect(Get("grid")).ToHaveAttributeAsync("aria-busy", "false");

    [Test]
    [Scenario("data-grid", "Go to the last page and check the row count.")]
    [Scenario("data-grid", "Search, then clear the search.")]
    [Scenario("data-grid", "Combine the department filter with sorting by salary.")]
    [Scenario("data-grid", "Compare what you see with the API’s reply.")]
    public async Task The_grid_pages_searches_and_sorts()
    {
        await OpenAsync("data-grid");
        await Get("grid-size").SelectOptionAsync("50");
        await ShowsAsync("page-label", "Page 1 of 2");
        await Get("grid-size").SelectOptionAsync("25");
        await ShowsAsync("page-label", "Page 1 of 4");
        await Expect(Get("previous")).ToBeDisabledAsync();
        for (var number = 2; number <= 4; number++)
        {
            await ClickAsync("next");
            await ShowsAsync("page-label", $"Page {number} of 4");
        }

        await Expect(Get("grid-row")).ToHaveCountAsync(25);
        await Expect(Get("next")).ToBeDisabledAsync();
        await ClickAsync("previous");
        await ShowsAsync("page-label", "Page 3 of 4");

        await FillAsync("grid-search", "zzzz");
        await ShowsAsync("grid-status", "No employees match.");
        await FillAsync("grid-search", "");
        await ShowsAsync("grid-status", "100 employees");

        await Get("grid-department").SelectOptionAsync("Sales");
        await ClickAsync("sort-salary");
        await Expect(Get("grid-header-salary")).ToHaveAttributeAsync("aria-sort", "ascending");
        await ClickAsync("sort-salary");
        await Expect(Get("grid-header-salary")).ToHaveAttributeAsync("aria-sort", "descending");
        var expected = (await Api.GetAsync("/api/employees?department=Sales&sort=salary&order=desc&limit=25")).Items()
            .Select(person => $"{person.GetProperty("firstName")} {person.GetProperty("lastName")}").ToList();
        await Expect(Get("cell-name")).ToHaveTextAsync(expected);
        (await Get("cell-salary").AllInnerTextsAsync()).Select(Money).IsInDescendingOrder("salaries");
        (await Get("cell-department").AllInnerTextsAsync()).AllSatisfy(department => department == "Sales", "only Sales");

        foreach (var column in new[] { "lastName", "department", "startDate" })
        {
            await ClickAsync($"sort-{column}");
            await Expect(Page.Locator($"th[data-sort={column}]")).ToHaveAttributeAsync("aria-sort", "ascending");
        }

        await LoadedAsync();
        (await Get("cell-start-date").AllInnerTextsAsync()).IsInOrder("start dates");
    }

    [Test]
    [Scenario("data-grid", "Edit a role in place and check that it was saved.")]
    [Scenario("data-grid", "Delete an employee and confirm.")]
    [Scenario("data-grid", "Select several rows and check the count.")]
    public async Task The_grid_edits_deletes_and_selects()
    {
        await OpenAsync("data-grid");
        var row = Get("grid-row").First;
        var id = await row.GetAttributeAsync("data-id");
        await row.GetByTestId("edit-row").ClickAsync();
        await row.GetByTestId("edit-role").FillAsync("");
        await row.GetByTestId("save-row").ClickAsync();
        await ShowsAsync("grid-status", "Required.");
        await row.GetByTestId("edit-role").FillAsync("Chief Tester");
        await row.GetByTestId("save-row").ClickAsync();
        await Expect(row.GetByTestId("cell-role")).ToHaveTextAsync("Chief Tester");
        (await Api.GetAsync($"/api/employees/{id}")).Text("role").IsEqualTo("Chief Tester");

        await Get("select-row").Nth(1).CheckAsync();
        await Get("select-row").Nth(3).CheckAsync();
        await ShowsAsync("selected-count", "2 selected");
        await Get("select-all").CheckAsync();
        await ShowsAsync("selected-count", "10 selected");
        await Get("select-all").UncheckAsync();
        await ShowsAsync("selected-count", "0 selected");

        await row.GetByTestId("delete-row").ClickAsync();
        await ClickAsync("cancel-delete");
        await ShowsAsync("page-label", "Page 1 of 10");
        await row.GetByTestId("delete-row").ClickAsync();
        await ShowsAsync("delete-name", (await row.GetByTestId("cell-name").InnerTextAsync()));
        await ClickAsync("confirm-delete");
        await ShowsAsync("grid-status", "99 employees");
        await Api.GetAsync($"/api/employees/{id}", 404);
    }

    [Test]
    [Scenario("infinite-scroll", "Scroll until all 100 employees are loaded.")]
    [Scenario("infinite-scroll", "Check that the list says when it ends.")]
    [Scenario("infinite-scroll", "Find row 7,500 in the list of 10,000.")]
    [Scenario("infinite-scroll", "Check how many rows of the long list exist at once.")]
    public async Task Long_lists()
    {
        await OpenAsync("infinite-scroll");
        for (var loaded = 20; loaded <= 100; loaded += 20)
        {
            await ShowsAsync("loaded", $"{loaded} of 100 loaded");
            await Get("feed").EvaluateAsync("feed => feed.scrollTo(0, feed.scrollHeight)");
        }

        await ShowsAsync("feed-end", "That’s everyone.");
        (await Get("feed-item").AllInnerTextsAsync()).HasCount(100).HasNoDuplicates("employees");

        var row = Page.GetByText("Row 7,500", new() { Exact = true });
        await Expect(row).ToHaveCountAsync(0);
        await Get("virtual").EvaluateAsync("list => list.scrollTo(0, 7499 * 48)");
        await Expect(row).ToBeInViewportAsync();
        (await Get("virtual-row").CountAsync()).IsLessThan(20, "rows on the page at once");
    }

    [Test]
    [Scenario("tree-view", "Open folders until you reach report.pdf.")]
    [Scenario("tree-view", "Check a folder and check that everything inside is selected.")]
    [Scenario("tree-view", "Clear one file and check that its folder is partly selected.")]
    public async Task The_tree_with_the_mouse()
    {
        await OpenAsync("tree-view");
        await Expect(Get("node-report.pdf")).ToBeHiddenAsync();
        foreach (var folder in new[] { "Documents", "Work", "Home", "Pictures", "Music" })
        {
            await Get($"node-{folder}").Locator(".twist").First.ClickAsync();
        }

        await Expect(Get("node-report.pdf")).ToBeVisibleAsync();
        await Get("select-Documents").CheckAsync();
        await ShowsAsync("tree-result", "report.pdf, budget.xlsx, recipes.txt");
        await Get("select-report.pdf").UncheckAsync();
        await Expect(Get("select-Work")).ToBeCheckedAsync(new() { Indeterminate = true });
        await Expect(Get("select-Documents")).ToBeCheckedAsync(new() { Indeterminate = true });
        await Expect(Get("select-Home")).ToBeCheckedAsync();
        await Get("select-Documents").CheckAsync();
        await Get("select-Documents").UncheckAsync();
        await ShowsAsync("tree-result", "Nothing selected");

        foreach (var name in new[] { "Work", "budget.xlsx", "Home", "recipes.txt", "Pictures", "beach.jpg", "mountain.jpg", "Music", "song.mp3" })
        {
            await Get($"select-{name}").SetCheckedAsync(true);
            await Expect(Get($"node-{name}")).ToHaveAttributeAsync("aria-selected", "true");
            await Get($"select-{name}").SetCheckedAsync(false);
        }

        await ShowsAsync("tree-result", "Nothing selected");
    }

    [Test]
    [Scenario("tree-view", "Move through the tree with the arrow keys.")]
    public async Task The_tree_with_the_keyboard()
    {
        await OpenAsync("tree-view");
        await Get("node-Documents").FocusAsync();
        foreach (var (key, focused) in new[]
        {
            ("ArrowRight", "Documents"), ("ArrowRight", "Work"), ("Enter", "Work"), ("ArrowDown", "report.pdf"), ("ArrowLeft", "Work"),
            ("ArrowUp", "Documents"), ("End", "Music"), ("Home", "Documents"), ("ArrowDown", "Work"), ("ArrowDown", "report.pdf"),
        })
        {
            await Page.Keyboard.PressAsync(key);
            await Expect(Get($"node-{focused}")).ToBeFocusedAsync();
        }

        await Page.Keyboard.PressAsync("Space");
        await ShowsAsync("tree-result", "report.pdf");
        foreach (var (key, focused) in new[]
        {
            ("ArrowDown", "budget.xlsx"), ("ArrowDown", "Home"), ("ArrowRight", "Home"), ("ArrowDown", "recipes.txt"), ("ArrowDown", "Pictures"), ("ArrowRight", "Pictures"),
            ("ArrowDown", "beach.jpg"), ("ArrowDown", "mountain.jpg"), ("ArrowDown", "Music"), ("ArrowRight", "Music"), ("End", "song.mp3"), ("ArrowLeft", "Music"),
        })
        {
            await Page.Keyboard.PressAsync(key);
            await Expect(Get($"node-{focused}")).ToBeFocusedAsync();
        }

        await Get("node-report.pdf").FocusAsync();
        await Page.Keyboard.PressAsync("ArrowLeft");
        await Page.Keyboard.PressAsync("ArrowLeft");
        await Expect(Get("node-Work")).ToHaveAttributeAsync("aria-expanded", "false");
    }

    [Test]
    [Scenario("charts", "Read each SVG bar’s value and compare it with the table.")]
    [Scenario("charts", "Hover over a bar and check the tooltip.")]
    [Scenario("charts", "Click a bar and check the selection.")]
    [Scenario("charts", "Click a bar on the canvas by its position.")]
    [Scenario("charts", "Load new numbers and check that the chart follows.")]
    public async Task Charts_match_their_table()
    {
        await OpenAsync("charts");
        async Task<List<string>> CheckAsync()
        {
            var numbers = new List<string>();
            foreach (var row in await Get("chart-row").AllAsync())
            {
                var (day, orders) = (await row.GetByTestId("chart-day").InnerTextAsync(), await row.GetByTestId("chart-orders").InnerTextAsync());
                numbers.Add(orders);
                var bar = Get($"bar-{day}");
                (await bar.GetAttributeAsync("data-value")).IsEqualTo(orders, $"value of the bar for {day}");
                await bar.HoverAsync();
                await ShowsAsync("chart-tooltip", $"{day}: {orders} orders");
                await bar.ClickAsync();
                await ShowsAsync("chart-result", $"{day}: {orders} orders");
            }

            return numbers;
        }

        var first = await CheckAsync();
        await Get("svg-heading").HoverAsync();
        await Expect(Get("chart-tooltip")).ToBeHiddenAsync();
        // Tuesday starts at 74 and is 44 wide. Bars stand on 150.
        await Get("canvas-chart").ClickAsync(new() { Position = new() { X = 96, Y = 140 } });
        await ShowsAsync("chart-result", $"Tue: {first[1]} orders");

        await ClickAsync("new-data");
        await ShowsAsync("new-data", "Show this week");
        (await CheckAsync()).SequenceEquals(["8", "11", "15", "13", "20"], "last week");
        await Get("canvas-chart").ClickAsync(new() { Position = new() { X = 96, Y = 140 } });
        await ShowsAsync("chart-result", "Tue: 11 orders");
    }
}
