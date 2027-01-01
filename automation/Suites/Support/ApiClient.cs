using Fetchly;
using Fetchly.Extensions;
using System.Text;
using System.Text.RegularExpressions;

namespace PracticeAutomation.Suites.Support;

/// <summary>
/// Calls the API with Fetchly, in the test's own sandbox. Each call says which status it expects. The status and the body are
/// checked against that and against <c>/openapi.json</c>, and only a call that got the expected status counts as coverage.
/// </summary>
public sealed class ApiClient(string sandbox, Evidence evidence)
{
    // Redirects and cookies are things to test here, so the client must not hide them.
    private static readonly FetchlyClient Client = new(new HttpClient(new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false }));
    private static readonly HttpClient RawClient = new(new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false });

    /// <summary>The id of the sandbox that every call uses.</summary>
    public string Sandbox { get; } = sandbox;

    public Task<Reply> GetAsync(string path, int expect = 200, Action<ServiceRequest>? with = null) => SendAsync(HttpMethod.Get, path, expect, null, with);

    public Task<Reply> PostAsync(string path, object? body = null, int expect = 201, Action<ServiceRequest>? with = null) => SendAsync(HttpMethod.Post, path, expect, body, with);

    public Task<Reply> PutAsync(string path, object? body = null, int expect = 200, Action<ServiceRequest>? with = null) => SendAsync(HttpMethod.Put, path, expect, body, with);

    public Task<Reply> PatchAsync(string path, object? body = null, int expect = 200, Action<ServiceRequest>? with = null) => SendAsync(HttpMethod.Patch, path, expect, body, with);

    public Task<Reply> DeleteAsync(string path, int expect = 204, Action<ServiceRequest>? with = null) => SendAsync(HttpMethod.Delete, path, expect, null, with);

    /// <summary>Sends a raw POST body for protocol tests that cannot use JSON or a valid form.</summary>
    public async Task<Reply> PostRawAsync(string path, string body, string contentType, int expect)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, Site.BaseUrl + path)
        {
            Content = new StringContent(body, Encoding.UTF8),
        };
        request.Content.Headers.ContentType = new(contentType);
        request.Headers.Add("X-Sandbox-Id", Sandbox);

        using var response = await RawClient.SendAsync(request);
        var bytes = await response.Content.ReadAsByteArrayAsync();
        var reply = new Reply((int)response.StatusCode, Encoding.UTF8.GetString(bytes), bytes, Headers(response));
        var call = $"POST {path}";
        reply.Status.IsEqualTo(expect, $"status of {call}");
        if (reply.Status != expect)
        {
            Assert.Fail($"{call} answered {reply.Status}, not {expect}. {reply.Body[..Math.Min(300, reply.Body.Length)]}");
        }

        await CheckContractAsync(HttpMethod.Post, path, reply, call);
        return reply;
    }

    /// <summary>Signs in and returns the reply, which holds the tokens.</summary>
    public Task<Reply> SignInAsync(string username, string password = Site.Password, int expiresIn = 900, int expect = 200) =>
        PostAsync("/api/auth/login", new { username, password, expiresIn }, expect);

    /// <summary>Signs in and returns a way to send the access token.</summary>
    public async Task<Action<ServiceRequest>> AsAsync(string username)
    {
        var token = (await SignInAsync(username)).Text("accessToken");
        return request => request.WithBearerToken(token);
    }

    public async Task<Reply> SendAsync(HttpMethod method, string path, int expect, object? body = null, Action<ServiceRequest>? with = null)
    {
        var request = new ServiceRequest { Route = Site.BaseUrl + path, Method = method, DataObject = body };
        request.Headers["X-Sandbox-Id"] = Sandbox;
        with?.Invoke(request);

        using var response = await request.ExecuteAsync(Client);
        var reply = new Reply((int)response.HttpStatusCode, response.Content, response.ReadBytes(), Headers(response));
        var call = $"{method} {path}";
        reply.Status.IsEqualTo(expect, $"status of {call}");
        if (reply.Status != expect)
        {
            // Nothing after this can be trusted, so stop here. The body says what went wrong.
            Assert.Fail($"{call} answered {reply.Status}, not {expect}. {reply.Body[..Math.Min(300, reply.Body.Length)]}");
        }

        await CheckContractAsync(method, path, reply, call);
        return reply;
    }

    /// <summary>Notes a reply that was checked without this client, such as an opened WebSocket.</summary>
    public async Task NoteAsync(HttpMethod method, string path, int status)
    {
        if (await FindAsync(method, path) is { } operation)
        {
            evidence.Add("reply", $"{method} {operation.Path} {status}");
        }
    }

    private async Task CheckContractAsync(HttpMethod method, string path, Reply reply, string call)
    {
        if (await FindAsync(method, path) is not { } operation)
        {
            return;
        }

        evidence.Add("reply", $"{method} {operation.Path} {reply.Status}");
        if (!operation.Definition.GetProperty("responses").TryGetProperty(reply.Status.ToString(), out var documented) || !documented.TryGetProperty("content", out var content))
        {
            return;
        }

        var type = reply.Header("content-type")?.Split(';')[0] ?? "";
        if ((type is "application/json" or "application/problem+json") && content.TryGetProperty(type, out var media))
        {
            JsonContract.Differences(reply.Json, media.GetProperty("schema"), await Site.OpenApiAsync()).IsEmpty($"{call} {reply.Status} matches openapi.json");
        }
    }

    private static async Task<(string Path, JsonElement Definition)?> FindAsync(HttpMethod method, string path)
    {
        var address = path.Split('?')[0];
        var matches = (await Site.OpenApiAsync()).GetProperty("paths").EnumerateObject()
            .Where(entry => Regex.IsMatch(address, $"^{Regex.Replace(entry.Name, @"\{\w+\}", "[^/]+")}$") && entry.Value.TryGetProperty(method.Method.ToLowerInvariant(), out _))
            .ToList();
        return matches.Count == 0 ? null : (matches[0].Name, matches[0].Value.GetProperty(method.Method.ToLowerInvariant()));
    }

    private static Dictionary<string, string> Headers(ServiceResponse response) =>
        response.Headers.Concat(response.RawResponse.Message.Content.Headers)
            .ToDictionary(header => header.Key, header => string.Join(", ", header.Value), StringComparer.OrdinalIgnoreCase);

    private static Dictionary<string, string> Headers(HttpResponseMessage response) =>
        response.Headers.Concat(response.Content.Headers)
            .ToDictionary(header => header.Key, header => string.Join(", ", header.Value), StringComparer.OrdinalIgnoreCase);
}

/// <summary>What the API answered.</summary>
public sealed record Reply(int Status, string Body, byte[] Bytes, IReadOnlyDictionary<string, string> Headers)
{
    private JsonElement? _json;

    public JsonElement Json => _json ??= JsonDocument.Parse(Body).RootElement;

    public string? Header(string name) => Headers.GetValueOrDefault(name);

    /// <summary>Reads text at a path such as <c>items.0.name</c>. Numbers come back as they were written.</summary>
    public string Text(string path) => At(path).ToString();

    public decimal Number(string path) => At(path).GetDecimal();

    public IReadOnlyList<JsonElement> Items(string path = "items") => [.. At(path).EnumerateArray()];

    /// <summary>Why the API refused, from its problem document.</summary>
    public string Detail => Text("detail");

    /// <summary>The messages of the fields that were refused, as <c>field: message</c>.</summary>
    public IReadOnlyList<string> FieldErrors => [.. Items("errors").Select(error => $"{error.GetProperty("field")}: {error.GetProperty("message")}")];

    private JsonElement At(string path) => path.Split('.').Aggregate(Json, (element, part) => int.TryParse(part, out var index) ? element[index] : element.GetProperty(part));
}
