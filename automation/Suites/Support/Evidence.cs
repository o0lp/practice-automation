using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;

namespace PracticeAutomation.Suites.Support;

/// <summary>What one test really did. The runner adds this up, and only counts tests that passed.</summary>
public sealed class Evidence
{
    private readonly ConcurrentDictionary<string, bool> _facts = new();

    /// <summary>Notes one thing, such as <c>page</c> and <c>/practice/buttons</c>.</summary>
    public void Add(string kind, string what) => _facts[$"{kind} {what}"] = true;

    /// <summary>Saves the facts under the test's full name. A retry replaces what the failed attempt saved.</summary>
    public void Save(string testName)
    {
        if (Environment.GetEnvironmentVariable("EVIDENCE_DIRECTORY") is not { Length: > 0 } folder)
        {
            return;
        }

        Directory.CreateDirectory(folder);
        var file = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(testName)))[..24];
        File.WriteAllText(Path.Combine(folder, $"{file}.json"), JsonSerializer.Serialize(new { test = testName, facts = _facts.Keys.Order() }));
    }
}
