using Microsoft.Playwright;

namespace PracticeTests.Tests;

public sealed class LocatorTests : PracticeTest
{
    [Test]
    public async Task Finds_one_row_among_many()
    {
        await Page.GotoAsync("/practice/todo-list");

        // lesson:locators
        // By test id: made for tests, so a new design doesn't break it.
        var title = Page.GetByTestId("new-title");

        // By role and name: how a person or a screen reader finds it.
        var add = Page.GetByRole(AriaRole.Button, new() { Name = "Add", Exact = true });

        // One row among many: find the row by its text, then look inside it.
        var row = Page.GetByTestId("todo").Filter(new() { HasText = "Choose reliable locators" });
        var delete = row.GetByTestId("delete-todo");
        // end:locators

        await title.FillAsync("Learn locators");
        await add.ClickAsync();
        await delete.ClickAsync();
        await Expect(row).ToHaveCountAsync(0);
        await Expect(Page.GetByTestId("todo")).ToHaveCountAsync(5);
    }
}
