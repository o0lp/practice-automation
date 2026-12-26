using Fetchly;
using Fetchly.Extensions;

namespace PracticeAutomation.Suites.Regression.Api;

/// <summary>The three collections share their behaviour, so each rule is checked on all of them.</summary>
[Category("Regression")]
public sealed class CollectionTests : PracticeTest
{
    private static readonly object Product = new { name = "Test Lamp", category = "Home", price = 19.99, stock = 3, rating = 4.5, description = "Made by a test." };
    private static readonly object Employee = new { firstName = "Ada", lastName = "Lovelace", email = "ada@example.com", department = "Engineering", role = "Analyst", salary = 90000, startDate = "2026-01-05" };
    private static readonly object Todo = new { title = "Test todo", priority = "high", dueDate = "2026-05-01" };

    private static object NewItem(string plural) => plural switch { "products" => Product, "employees" => Employee, _ => Todo };

    /// <summary>Only admins can change products. The other collections need no token.</summary>
    private Task<Action<ServiceRequest>> WriterAsync(string plural) =>
        plural == "products" ? Api.AsAsync("admin") : Task.FromResult<Action<ServiceRequest>>(_ => { });

    [TestCase("products", "name")]
    [TestCase("employees", "firstName")]
    [TestCase("todos", "title")]
    public async Task An_item_can_be_created_read_changed_and_deleted(string plural, string field)
    {
        var writer = await WriterAsync(plural);
        var created = await Api.PostAsync($"/api/{plural}", NewItem(plural), with: writer);
        var address = created.Header("location")!;
        address.IsEqualTo($"/api/{plural}/{created.Text("id")}");
        created.Text("version").IsEqualTo("1");
        created.Header("etag").IsEqualTo("\"v1\"");

        (await Api.GetAsync(address)).Body.IsJsonEquivalentTo(created.Body);

        var patched = await Api.PatchAsync(address, new Dictionary<string, object> { [field] = "Changed" }, with: writer);
        patched.Text(field).IsEqualTo("Changed");
        patched.Text("version").IsEqualTo("2");
        // A PATCH leaves every other field as it was.
        patched.Body.IsJsonEquivalentTo(created.Body, [field, "version", "updatedAt"]);

        var replaced = await Api.PutAsync(address, NewItem(plural), with: writer);
        replaced.Body.IsJsonEquivalentTo(created.Body, ["version", "updatedAt"]);
        replaced.Text("version").IsEqualTo("3");

        await Api.DeleteAsync(address, with: writer);
        await Api.GetAsync(address, 404);
    }

    [TestCase("products")]
    [TestCase("employees")]
    [TestCase("todos")]
    public async Task Etags_save_a_download_and_refuse_a_stale_change(string plural)
    {
        var writer = await WriterAsync(plural);
        var address = $"/api/{plural}/1";
        var etag = (await Api.GetAsync(address)).Header("etag")!;
        (await Api.GetAsync(address, 304, request => request.WithHeader("If-None-Match", etag))).Body.IsNullOrEmpty("body of a 304");

        void Stale(ServiceRequest request)
        {
            writer(request);
            request.WithHeader("If-Match", "\"v99\"");
        }

        (await Api.PatchAsync(address, new { }, 412, Stale)).Detail.ContainsText("Its current ETag is \"v1\"");
        await Api.PutAsync(address, NewItem(plural), 412, Stale);
        await Api.DeleteAsync(address, 412, Stale);
        (await Api.GetAsync(address)).Text("version").IsEqualTo("1", "version after refused changes");

        await Api.PatchAsync(address, new { }, 200, request => { writer(request); request.WithHeader("If-Match", etag); });
    }

    [TestCase("products", "name", "Required.")]
    [TestCase("employees", "firstName", "Required.")]
    [TestCase("todos", "title", "Required.")]
    public async Task Bad_values_name_their_field(string plural, string field, string message)
    {
        var writer = await WriterAsync(plural);
        var empty = new Dictionary<string, object> { [field] = " " };
        (await Api.PatchAsync($"/api/{plural}/1", empty, 422, writer)).FieldErrors.SequenceEquals([$"{field}: {message}"]);

        (await Api.PostAsync($"/api/{plural}", new { }, 422, writer)).FieldErrors.IsNotEmpty();
        (await Api.PutAsync($"/api/{plural}/1", new { }, 422, writer)).FieldErrors.IsNotEmpty();
    }

    [TestCase("products")]
    [TestCase("employees")]
    [TestCase("todos")]
    public async Task An_unknown_item_is_not_found(string plural)
    {
        var writer = await WriterAsync(plural);
        (await Api.GetAsync($"/api/{plural}/999999", 404)).Detail.EndsWithText("999999 was not found.");
        await Api.PatchAsync($"/api/{plural}/999999", new { }, 404, writer);
        await Api.PutAsync($"/api/{plural}/999999", NewItem(plural), 404, writer);
        await Api.DeleteAsync($"/api/{plural}/999999", 404, writer);
    }

    [TestCase("products", 24)]
    [TestCase("employees", 100)]
    [TestCase("todos", 5)]
    public async Task A_collection_stops_at_300_items(string plural, int start)
    {
        var writer = await WriterAsync(plural);
        // The API answers one sandbox in turn, so sending these together is safe and much quicker.
        await Task.WhenAll(Enumerable.Range(start, 300 - start).Select(_ => Api.PostAsync($"/api/{plural}", NewItem(plural), with: writer)));
        (await Api.PostAsync($"/api/{plural}", NewItem(plural), 409, writer)).Detail.IsEqualTo($"A sandbox holds at most 300 {plural}.");
        (await Api.GetAsync($"/api/{plural}?limit=1")).Text("total").IsEqualTo("300");
    }

    [Test]
    public async Task Only_admins_change_products()
    {
        var viewer = await Api.AsAsync("viewer");
        foreach (var (with, status) in new (Action<ServiceRequest>?, int)[] { (null, 401), (viewer, 403) })
        {
            await Api.PostAsync("/api/products", Product, status, with);
            await Api.PutAsync("/api/products/1", Product, status, with);
            await Api.PatchAsync("/api/products/1", new { price = 1 }, status, with);
            await Api.DeleteAsync("/api/products/1", status, with);
        }

        (await Api.GetAsync("/api/products/1")).Text("version").IsEqualTo("1", "version after refused changes");
    }

    [Test]
    public async Task Pages_link_to_their_neighbours()
    {
        var page = await Api.GetAsync("/api/employees?limit=10&page=2");
        page.Items().HasCount(10);
        page.Text("pages").IsEqualTo("10");
        page.Header("x-total-count").IsEqualTo("100");
        foreach (var (rel, number) in new[] { ("first", 1), ("prev", 1), ("next", 3), ("last", 10) })
        {
            page.Header("link").ContainsText($"</api/employees?limit=10&page={number}>; rel=\"{rel}\"");
        }

        (await Api.GetAsync("/api/employees?limit=10&page=10")).Header("link").DoesNotContainText("rel=\"next\"");
        (await Api.GetAsync("/api/employees?limit=10&page=1")).Header("link").DoesNotContainText("rel=\"prev\"");
        (await Api.GetAsync("/api/employees?limit=10&page=11")).Items().IsEmpty("items past the last page");
    }

    [Test]
    public async Task Lists_filter_sort_and_search()
    {
        var sales = await Api.GetAsync("/api/employees?department=Sales&active=true&sort=salary&order=desc&limit=100");
        sales.Items().IsNotEmpty();
        sales.Items().AllSatisfy(person => person.GetProperty("department").GetString() == "Sales" && person.GetProperty("active").GetBoolean(), "only active people in Sales");
        sales.Items().Select(person => person.GetProperty("salary").GetDecimal()).IsInDescendingOrder("salaries");

        var byPrice = await Api.GetAsync("/api/products?category=Home&sort=price");
        byPrice.Items().HasCount(5);
        byPrice.Items().Select(product => product.GetProperty("price").GetDecimal()).IsInOrder("prices");
        (await Api.GetAsync("/api/products?q=MUG")).Items().Select(product => product.GetProperty("name").GetString()).SequenceEquals(["Ceramic Mug"]);

        (await Api.GetAsync("/api/todos?status=todo&priority=medium")).Text("total").IsEqualTo("2");
    }

    [TestCase("/api/products?limit=0", "limit")]
    [TestCase("/api/products?limit=101", "limit")]
    [TestCase("/api/employees?page=0", "page")]
    [TestCase("/api/employees?active=maybe", "active")]
    [TestCase("/api/todos?sort=nothing", "sort")]
    [TestCase("/api/todos?order=up", "order")]
    public async Task A_bad_query_names_its_parameter(string path, string field) =>
        (await Api.GetAsync(path, 400)).Text("errors.0.field").IsEqualTo(field);

    [TestCase(0, 422)]
    [TestCase(0.01, 201)]
    [TestCase(100000, 201)]
    [TestCase(100001, 422)]
    public async Task A_price_stays_within_its_limits(double price, int status) =>
        await Api.PostAsync("/api/products", new { name = "Limit", category = "Home", price }, status, await Api.AsAsync("admin"));

    [Test]
    public async Task Requests_that_are_not_json_or_not_allowed_are_refused()
    {
        (await Api.PostAsync("/api/todos", "{oops", 400)).Text("title").IsEqualTo("Malformed JSON");
        await Api.PostAsync("/api/todos", null, 415, request => request.WithFormField("title", "x"));
        (await Api.PostAsync("/api/todos", new { title = new string('x', 65 * 1024) }, 413)).Detail.IsEqualTo("The body limit is 64 KB.");
        (await Api.DeleteAsync("/api/todos", 405)).Header("allow").IsEqualTo("GET, POST, HEAD, OPTIONS");
        await Api.GetAsync("/api/nothing", 404);
        await Api.SendAsync(HttpMethod.Head, "/api/todos", 200);
        (await Api.SendAsync(HttpMethod.Options, "/api/todos", 204)).Header("access-control-allow-methods").ContainsText("POST");
        await Api.GetAsync("/api/todos", 400, request => request.Headers["X-Sandbox-Id"] = "not valid!");
    }

    [Test]
    public async Task Text_from_a_visitor_comes_back_unchanged()
    {
        const string Tricky = "<script>alert(1)</script> \"quotes\" 日本語 👍 '; DROP TABLE todos;--";
        var created = await Api.PostAsync("/api/todos", new { title = Tricky });
        (await Api.GetAsync(created.Header("location")!)).Text("title").IsEqualTo(Tricky);
        created.Header("x-content-type-options").IsEqualTo("nosniff");
        created.Header("content-security-policy").ContainsText("default-src 'none'");
    }
}
