using System.Text.Json;
using PracticeAutomation.Runner;
using Softly.Automation.Execution;

// Runs one of the two suites against the site at BASE_URL, and fails when a test fails or something has no test.
if (args is not [var suite] || suite is not ("smoke" or "regression"))
{
    Console.Error.WriteLine("Usage: dotnet run --project Runner -- smoke|regression");
    return 2;
}

var baseUrl = (Environment.GetEnvironmentVariable("BASE_URL") is { Length: > 0 } url ? url : "http://localhost:8787").TrimEnd('/');
var results = Path.GetFullPath(Environment.GetEnvironmentVariable("RESULTS_DIRECTORY") is { Length: > 0 } folder ? folder : Path.Combine("results", suite));
var evidence = Path.Combine(results, "evidence");
if (Directory.Exists(evidence))
{
    // Evidence from an earlier run would count for tests that didn't run this time.
    Directory.Delete(evidence, recursive: true);
}

Directory.CreateDirectory(evidence);

using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
JsonElement catalog, openApi;
try
{
    catalog = JsonDocument.Parse(await client.GetStringAsync($"{baseUrl}/catalog.json")).RootElement;
    openApi = JsonDocument.Parse(await client.GetStringAsync($"{baseUrl}/openapi.json")).RootElement;
}
catch (Exception problem) when (problem is HttpRequestException or TaskCanceledException or JsonException)
{
    Console.Error.WriteLine($"{baseUrl} doesn't answer as the practice site does: {problem.Message}");
    return 2;
}

// Both projects build into bin/<configuration>/<framework>.
var output = new DirectoryInfo(Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory));
var suites = Path.Combine(output.Parent!.Parent!.Parent!.Parent!.FullName, "Suites", "bin", output.Parent.Name, output.Name, "PracticeAutomation.Suites.dll");

Console.WriteLine($"Running {suite} against {baseUrl}");
var cases = (await DotNetTestRunner.RunAsync(new DotNetTestRequest(suites, results)
{
    Retries = 1,
    Timeout = TimeSpan.FromMinutes(15),
    Select = name => suite == "regression" || name.StartsWith("PracticeAutomation.Suites.Smoke.", StringComparison.Ordinal),
    Environment = new Dictionary<string, string?> { ["BASE_URL"] = baseUrl, ["EVIDENCE_DIRECTORY"] = evidence },
})).ToList();

var facts = Coverage.Facts(evidence, cases);
var items = suite == "smoke" ? Coverage.Smoke(catalog, openApi, facts) : Coverage.Regression(catalog, openApi, facts);

// A gap is a failure like any other, so it shows in the report and in the exit code.
cases.AddRange(items.Where(item => !item.Covered).Select(item => new TestCaseResult("Coverage", $"{item.Kind}: {item.What}", TestOutcome.Failed) { Message = "No passing test covers this." }));
cases.AddRange(Coverage.UnknownScenarios(catalog, facts).Select(scenario => new TestCaseResult("Coverage", scenario, TestOutcome.Failed) { Message = "A test names this scenario, but its page doesn't list it." }));

var report = new TestReport($"Practice site {suite}", cases);
ReportWriter.Write(report, results);
var coverage = Coverage.ToMarkdown(items);
await File.WriteAllTextAsync(Path.Combine(results, "coverage.md"), coverage);

Console.WriteLine(ReportWriter.ToMarkdown(report));
Console.WriteLine(coverage);
Console.WriteLine($"Reports: {results}");
return report.ExitCode;
