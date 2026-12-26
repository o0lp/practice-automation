using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace PracticeTests.Tests;

// lesson:api-test
public sealed class ApiTests
{
    private HttpClient _api = null!;

    [SetUp]
    public void Start()
    {
        _api = new HttpClient { BaseAddress = new Uri(Environment.GetEnvironmentVariable("BASE_URL") ?? "http://localhost:8787") };
        _api.DefaultRequestHeaders.Add("X-Sandbox-Id", $"test-{Guid.NewGuid()}");
    }

    [TearDown]
    public void Finish() => _api.Dispose();

    [Test, Category("Smoke")]
    public async Task A_new_todo_can_be_read_back()
    {
        using var created = await _api.PostAsJsonAsync("/api/todos", new { title = "Learn API testing" });
        Assert.That(created.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var todo = await _api.GetFromJsonAsync<JsonElement>(created.Headers.Location);
        Assert.That(todo.GetProperty("title").GetString(), Is.EqualTo("Learn API testing"));
    }

    [Test]
    public async Task A_todo_without_a_title_is_refused()
    {
        using var response = await _api.PostAsJsonAsync("/api/todos", new { title = "" });

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.UnprocessableEntity));
        Assert.That(await response.Content.ReadAsStringAsync(), Does.Contain("\"field\":\"title\""));
    }
}
// end:api-test
