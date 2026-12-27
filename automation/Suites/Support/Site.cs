using Fetchly;
using System.Security.Cryptography;

namespace PracticeAutomation.Suites.Support;

/// <summary>Where the site is, and the facts about it that every test may use.</summary>
public static class Site
{
    public const string Password = "Practice123!";
    public const string GoodCard = "4242424242424242";
    public const string DeclinedCard = "4000000000000002";

    /// <summary>The site under test. Set <c>BASE_URL</c> to test a deployed copy.</summary>
    public static string BaseUrl { get; } = (Environment.GetEnvironmentVariable("BASE_URL") is { Length: > 0 } url ? url : "http://localhost:8787").TrimEnd('/');

    private static readonly Lazy<Task<JsonElement>> LoadedCatalog = new(() => ReadAsync("/catalog.json"));
    private static readonly Lazy<Task<JsonElement>> LoadedOpenApi = new(() => ReadAsync("/openapi.json"));

    /// <summary>The site's own list of pages and lessons.</summary>
    public static Task<JsonElement> CatalogAsync() => LoadedCatalog.Value;

    /// <summary>The site's own description of its API.</summary>
    public static Task<JsonElement> OpenApiAsync() => LoadedOpenApi.Value;

    /// <summary>The practice pages, each with its address and title.</summary>
    public static async Task<IReadOnlyList<SitePage>> PagesAsync() =>
        [.. (await CatalogAsync()).GetProperty("pages").EnumerateArray().Select(page => new SitePage(
            Text(page, "path"), Text(page, "title"), Text(page, "slug"), Text(page, "category"),
            [.. page.GetProperty("testIds").EnumerateArray().Select(id => id.GetString()!)]))];

    /// <summary>The lessons of the course.</summary>
    public static Task<IReadOnlyList<SitePage>> LessonsAsync() => ListAsync("lessons", "learn");

    /// <summary>The pages that explain testing, such as the glossary.</summary>
    public static Task<IReadOnlyList<SitePage>> ReferenceAsync() => ListAsync("reference", "reference");

    /// <summary>The current one-time code for the <c>twofactor</c> user, by RFC 6238.</summary>
    public static string OneTimeCode()
    {
        var bits = string.Concat("JBSWY3DPEHPK3PXP".Select(letter => Convert.ToString("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".IndexOf(letter), 2).PadLeft(5, '0')));
        var key = bits.Chunk(8).Select(chunk => Convert.ToByte(new string(chunk), 2)).ToArray();
        var counter = BitConverter.GetBytes(DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30);
        if (BitConverter.IsLittleEndian)
        {
            Array.Reverse(counter);
        }

        var hash = HMACSHA1.HashData(key, counter);
        var start = hash[^1] & 0xf;
        var number = ((hash[start] & 0x7f) << 24 | hash[start + 1] << 16 | hash[start + 2] << 8 | hash[start + 3]) % 1_000_000;
        return number.ToString("D6");
    }

    private static async Task<IReadOnlyList<SitePage>> ListAsync(string list, string category) =>
        [.. (await CatalogAsync()).GetProperty(list).EnumerateArray().Select(page => new SitePage(Text(page, "path"), Text(page, "title"), Text(page, "slug"), category, []))];

    private static string Text(JsonElement element, string name) => element.GetProperty(name).GetString()!;

    private static async Task<JsonElement> ReadAsync(string path)
    {
        using var response = await new ServiceRequest { Route = BaseUrl + path }.ExecuteAsync();
        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException($"{BaseUrl}{path} answered {(int)response.HttpStatusCode}. Is the site running?");
        }

        return JsonDocument.Parse(response.Content).RootElement;
    }
}

/// <summary>One page of the site.</summary>
public sealed record SitePage(string Path, string Title, string Slug, string Category, IReadOnlyList<string> TestIds);
