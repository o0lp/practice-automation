using OpenQA.Selenium;

namespace PracticeTests.Tests;

public sealed class LocatorTests : PracticeTest
{
    [Test]
    public void Finds_one_row_among_many()
    {
        Open("/practice/todo-list");

        // lesson:locators
        // By test id: made for tests, so a new design doesn't break it.
        var title = Driver.FindElement(By.CssSelector("[data-testid='new-title']"));

        // By exact text: XPath can do this, and CSS can't.
        var add = Driver.FindElement(By.XPath("//button[normalize-space()='Add']"));

        // One row among many: find the row by its text, then look inside it.
        // The list loads after the page, so wait for it.
        var row = Wait.Until(d => d.FindElement(By.XPath("//li[@data-testid='todo'][contains(., 'Choose reliable locators')]")));
        var delete = row.FindElement(By.CssSelector("[data-testid='delete-todo']"));
        // end:locators

        title.SendKeys("Learn locators");
        delete.Click();
        Wait.Until(d => d.FindElements(TestId.Is("todo")).Count == 4);
        add.Click();
        Wait.Until(d => d.FindElements(TestId.Is("todo")).Count == 5);
    }
}
