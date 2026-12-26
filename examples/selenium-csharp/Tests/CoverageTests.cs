using System.Net.Http.Json;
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
        var catalog = await Api.GetFromJsonAsync<JsonElement>("/catalog.json");

        foreach (var entry in catalog.GetProperty("pages").EnumerateArray())
        {
            Open(entry.GetProperty("path").GetString()!);
            Assert.That(Driver.FindElement(TestId.Is("page-title")).Text, Is.EqualTo(entry.GetProperty("title").GetString()));
        }
    }
}
// end:coverage
