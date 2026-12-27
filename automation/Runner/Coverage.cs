using System.Text;
using System.Text.Json;
using Softly.Automation.Execution;

namespace PracticeAutomation.Runner;

/// <summary>One thing the site publishes, and whether a passing test covers it.</summary>
internal sealed record CoverageItem(string Kind, string What, bool Covered);

/// <summary>Compares what the site says it has with what the passing tests really did.</summary>
internal static class Coverage
{
    /// <summary>The pages that are not in the catalog.</summary>
    private static readonly string[] SitePages = ["/", "/learn", "/guide", "/api-docs", "/404"];

    private static readonly string[] Methods = ["get", "post", "put", "patch", "delete"];

    /// <summary>Reads the evidence of the tests that passed. Without a passing result, a test proves nothing.</summary>
    public static HashSet<string> Facts(string evidenceDirectory, IEnumerable<TestCaseResult> results)
    {
        // Several cases can share an identity. All of them have to pass.
        var passed = results.Where(result => result.Id is not null).GroupBy(result => result.Id!)
            .Where(group => group.All(result => result.Outcome is TestOutcome.Passed or TestOutcome.Flaky)).Select(group => group.Key).ToHashSet();
        var facts = new HashSet<string>();
        foreach (var file in Directory.EnumerateFiles(evidenceDirectory, "*.json"))
        {
            using var evidence = JsonDocument.Parse(File.ReadAllText(file));
            if (passed.Contains(evidence.RootElement.GetProperty("test").GetString()!))
            {
                facts.UnionWith(evidence.RootElement.GetProperty("facts").EnumerateArray().Select(fact => fact.GetString()!));
            }
        }

        return facts;
    }

    /// <summary>Smoke covers every page and every area of the API.</summary>
    public static List<CoverageItem> Smoke(JsonElement catalog, JsonElement openApi, HashSet<string> facts)
    {
        var areas = Operations(openApi).GroupBy(operation => operation.Tag);
        return
        [
            .. Pages(catalog, facts),
            .. areas.Select(area => new CoverageItem("API areas", area.Key, area.Any(operation => facts.Any(fact => fact.StartsWith($"reply {operation.Call} ", StringComparison.Ordinal))))),
        ];
    }

    /// <summary>Regression covers everything the site publishes about itself.</summary>
    public static List<CoverageItem> Regression(JsonElement catalog, JsonElement openApi, HashSet<string> facts)
    {
        var items = Pages(catalog, facts).ToList();
        foreach (var page in catalog.GetProperty("pages").EnumerateArray())
        {
            var (slug, path) = (Text(page, "slug"), Text(page, "path"));
            items.AddRange(page.GetProperty("scenarios").EnumerateArray().Select(text => new CoverageItem(
                "Things to test", $"{slug}: {text.GetString()}", facts.Contains($"scenario {slug}|{text.GetString()}") && facts.Contains($"visit {path}"))));
            items.AddRange(page.GetProperty("testIds").EnumerateArray().Select(id => new CoverageItem("Test ids", $"{slug}: {id.GetString()}", facts.Contains($"testid {slug}|{id.GetString()}"))));
        }

        // The site doesn't publish its controls, so a test reads them from each page. The test ids above prove that it ran.
        var used = facts.Where(fact => fact.StartsWith("control ", StringComparison.Ordinal)).Select(fact => fact["control ".Length..]).ToHashSet();
        var usedAnywhere = used.Select(control => control[(control.IndexOf('|') + 1)..]).ToHashSet();
        items.AddRange(facts.Where(fact => fact.StartsWith("needs ", StringComparison.Ordinal)).Select(fact => fact["needs ".Length..]).Order(StringComparer.Ordinal)
            .Select(control => new CoverageItem("Controls", control, control.StartsWith("*|", StringComparison.Ordinal) ? usedAnywhere.Contains(control[2..]) : used.Contains(control))));

        items.AddRange(Operations(openApi).SelectMany(operation => operation.Statuses.Select(status => new CoverageItem("API replies", $"{operation.Call} {status}", facts.Contains($"reply {operation.Call} {status}")))));
        return items;
    }

    /// <summary>Scenarios that a test names but no page lists, for example because the page changed its words.</summary>
    public static IEnumerable<string> UnknownScenarios(JsonElement catalog, HashSet<string> facts)
    {
        var known = catalog.GetProperty("pages").EnumerateArray()
            .SelectMany(page => page.GetProperty("scenarios").EnumerateArray().Select(text => $"scenario {Text(page, "slug")}|{text.GetString()}")).ToHashSet();
        return facts.Where(fact => fact.StartsWith("scenario ", StringComparison.Ordinal) && !known.Contains(fact)).Select(fact => fact["scenario ".Length..]);
    }

    /// <summary>A table with a line for each kind, and below it whatever is missing.</summary>
    public static string ToMarkdown(IReadOnlyList<CoverageItem> items)
    {
        var text = new StringBuilder("## Coverage\n\n| | Covered | Of | |\n|---|--:|--:|--:|\n");
        foreach (var kind in items.GroupBy(item => item.Kind))
        {
            var (covered, all) = (kind.Count(item => item.Covered), kind.Count());
            // Rounding down keeps 99.9% from looking like 100%.
            text.Append($"| {kind.Key} | {covered} | {all} | {Math.Floor(1000m * covered / all) / 10}% |\n");
        }

        foreach (var kind in items.Where(item => !item.Covered).GroupBy(item => item.Kind))
        {
            text.Append($"\n### {kind.Key} without a passing test\n\n").AppendJoin('\n', kind.Select(item => $"- `{item.What}`")).Append('\n');
        }

        return text.ToString();
    }

    private static IEnumerable<CoverageItem> Pages(JsonElement catalog, HashSet<string> facts) =>
        catalog.GetProperty("pages").EnumerateArray().Concat(catalog.GetProperty("lessons").EnumerateArray()).Concat(catalog.GetProperty("reference").EnumerateArray()).Select(page => Text(page, "path")).Concat(SitePages)
            .Select(path => new CoverageItem("Pages", path, facts.Contains($"page {path}")));

    private static IEnumerable<(string Call, string Tag, string[] Statuses)> Operations(JsonElement openApi) =>
        from path in openApi.GetProperty("paths").EnumerateObject()
        from operation in path.Value.EnumerateObject()
        where Methods.Contains(operation.Name)
        select ($"{operation.Name.ToUpperInvariant()} {path.Name}", operation.Value.GetProperty("tags")[0].GetString()!,
            operation.Value.GetProperty("responses").EnumerateObject().Select(reply => reply.Name).ToArray());

    private static string Text(JsonElement element, string name) => element.GetProperty(name).GetString()!;
}
