namespace PracticeAutomation.Suites.Support;

/// <summary>
/// Names one of the "Things to test" that a practice page lists. Copy its text exactly: the coverage check fails when a page
/// has no such scenario, when the test never opened the page, and when the test did not pass.
/// </summary>
[AttributeUsage(AttributeTargets.Method, AllowMultiple = true)]
public sealed class ScenarioAttribute(string page, string text) : Attribute
{
    public string Page { get; } = page;

    public string Text { get; } = text;
}
