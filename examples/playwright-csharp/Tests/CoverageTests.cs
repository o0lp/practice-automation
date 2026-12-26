using System.Text.Json;

namespace PracticeTests.Tests;

// lesson:coverage
/// <summary>One quick check of every page. New pages join by themselves.</summary>
[Category("Regression")]
public sealed class CoverageTests : PracticeTest
{
    [Test]
    public async Task Every_page_opens()
    {
        var catalog = (await (await Api.GetAsync("/catalog.json")).JsonAsync())!.Value;

        foreach (JsonElement entry in catalog.GetProperty("pages").EnumerateArray())
        {
            await Page.GotoAsync(entry.GetProperty("path").GetString()!);
            await Expect(Page.GetByTestId("page-title")).ToHaveTextAsync(entry.GetProperty("title").GetString()!);
        }
    }
}
// end:coverage
