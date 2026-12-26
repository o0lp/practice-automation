using Fetchly.Extensions;

namespace PracticeAutomation.Suites.Smoke;

/// <summary>Every area of the API answers, and keeps to what /openapi.json says.</summary>
[Category("Smoke")]
public sealed class ApiAnswers : PracticeTest
{
    [Test]
    public async Task The_api_is_up() => (await Api.GetAsync("/api/health")).Text("status").IsEqualTo("ok");

    [TestCase("/api/products", 24)]
    [TestCase("/api/employees", 100)]
    [TestCase("/api/todos", 5)]
    public async Task Collections_hold_their_starting_data(string path, int count) => ((int)(await Api.GetAsync(path)).Number("total")).IsEqualTo(count, $"items in {path}");

    [Test]
    public async Task Apps_hold_their_starting_data()
    {
        (await Api.GetAsync("/api/accounts")).Items().HasCount(3, "bank accounts");
        (await Api.GetAsync("/api/rooms")).Items().HasCount(3, "hotel rooms");
        (await Api.GetAsync("/api/bookings")).Items().HasCount(1, "bookings");
        (await Api.GetAsync("/api/cart")).Items().IsEmpty("cart");
        (await Api.GetAsync("/api/orders")).Items().IsEmpty("orders");
        (await Api.GetAsync("/api/mail")).Items().IsEmpty("inbox");
        (await Api.GetAsync("/api/sandbox")).Text("id").IsEqualTo(Sandbox);
    }

    [Test]
    public async Task A_token_opens_the_users_own_details()
    {
        var token = (await Api.SignInAsync("standard")).Text("accessToken");
        (await Api.GetAsync("/api/auth/me", with: request => request.WithBearerToken(token))).Text("name").IsEqualTo("Sam Standard");
    }

    [Test]
    public async Task Other_protocols_and_formats_answer()
    {
        var graph = await Api.PostAsync("/api/graphql", new { query = "{ product(id: 11) { name } }" }, 200);
        graph.Text("data.product.name").IsEqualTo("Ceramic Mug");
        (await Api.GetAsync("/api/soap/calculator")).Body.ContainsText("<definitions", "WSDL");
        (await Api.GetAsync("/api/formats/json")).Text("name").IsEqualTo("Canvas Backpack");
        (await Api.GetAsync("/api/stream?count=1&intervalMs=0")).Body.ContainsText("\"last\":true");
        (await Api.GetAsync("/api/schemes/basic", with: request => request.WithBasicAuth("standard", Site.Password))).Text("user").IsEqualTo("standard");
        (await Api.GetAsync("/api/flaky/smoke?failures=0")).Text("attempts").IsEqualTo("1");
        (await Api.PostAsync("/api/jobs", new { durationMs = 100 }, 202)).Text("id").IsNotNullOrEmpty();
    }
}
