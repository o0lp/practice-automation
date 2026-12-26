namespace PracticeTests.Tests;

public sealed class WaitingTests : PracticeTest
{
    [Test]
    public void Waits_for_what_the_user_waits_for()
    {
        Open("/practice/dynamic-loading");

        // lesson:waits
        Driver.FindElement(TestId.Is("add-new")).Click();

        // Checks again and again until it is true, for up to 10 seconds.
        Wait.Until(d => d.FindElement(TestId.Is("new-message")).Displayed);

        // Wait for the exact state you need, not only for the element.
        Driver.FindElement(TestId.Is("random-start")).Click();
        Wait.Until(d => d.FindElement(TestId.Is("random-result")).Text == "Done.");
        // end:waits
    }
}
