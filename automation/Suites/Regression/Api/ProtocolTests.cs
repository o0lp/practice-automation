using Fetchly;
using Fetchly.Extensions;
using System.Net.WebSockets;
using System.Security.Cryptography;
using System.Text;

namespace PracticeAutomation.Suites.Regression.Api;

/// <summary>HTTP itself, sign-in schemes, files, streams, GraphQL and SOAP.</summary>
[Category("Regression")]
public sealed class ProtocolTests : PracticeTest
{
    [TestCase("GET")]
    [TestCase("POST")]
    [TestCase("PUT")]
    [TestCase("PATCH")]
    [TestCase("DELETE")]
    public async Task Echo_shows_the_request(string method)
    {
        var reply = await Api.SendAsync(new HttpMethod(method), "/api/echo?tag=a&tag=b&one=1", 200, method == "GET" ? null : new { hello = "world" }, request => request.WithHeader("X-Test", "yes"));
        reply.Text("method").IsEqualTo(method);
        reply.Text("query.tag.1").IsEqualTo("b");
        reply.Text("query.one").IsEqualTo("1");
        reply.Text("headers.x-test").IsEqualTo("yes");
        if (method != "GET")
        {
            reply.Text("json.hello").IsEqualTo("world");
        }
    }

    [Test]
    public async Task Forms_return_their_fields()
    {
        (await Api.PostAsync("/api/form", null, 200, request => request.WithFormField("name", "a&b = c"))).Text("fields.name").IsEqualTo("a&b = c");
        var multipart = await Api.PostAsync("/api/form", null, 200, request => request.WithFormField("name", "Ada").WithFile("file", "a.txt", [1, 2]));
        multipart.Text("fields.name").IsEqualTo("Ada");
        await Api.PostAsync("/api/form", new { name = "x" }, 415);
    }

    [TestCase(200)]
    [TestCase(204)]
    [TestCase(301)]
    [TestCase(404)]
    [TestCase(418)]
    [TestCase(599)]
    public Task Any_status_can_be_asked_for(int code) => Api.GetAsync($"/api/status/{code}", code);

    [TestCase("/api/status/199")]
    [TestCase("/api/status/600")]
    [TestCase("/api/status/abc")]
    [TestCase("/api/redirect/0")]
    [TestCase("/api/redirect/11")]
    [TestCase("/api/delay/10001")]
    public Task Values_outside_the_limits_are_refused(string path) => Api.GetAsync(path, 400);

    [TestCase(301)]
    [TestCase(302)]
    [TestCase(303)]
    [TestCase(307)]
    [TestCase(308)]
    public async Task Redirects_lead_to_the_echo(int status)
    {
        var next = $"/api/redirect/3?status={status}";
        for (var step = 0; step < 3; step++)
        {
            next = (await Api.GetAsync(next, status)).Header("location")!;
        }

        next.IsEqualTo("/api/echo");
    }

    [Test]
    public async Task Cookies_are_set_sent_and_cleared()
    {
        (await Api.PostAsync("/api/cookies", new { name = "flavour", value = "oat", httpOnly = true }, 204)).Header("set-cookie")!.ContainsText("flavour=oat").ContainsText("HttpOnly");
        (await Api.PostAsync("/api/cookies", new { name = "not valid", value = "x" }, 422)).FieldErrors.SequenceEquals(["name: Use letters, digits, dashes and underscores."]);
        (await Api.GetAsync("/api/cookies", with: request => request.WithHeader("Cookie", "flavour=oat"))).Text("cookies.flavour").IsEqualTo("oat");
        (await Api.DeleteAsync("/api/cookies/flavour")).Header("set-cookie").ContainsText("Max-Age=0");
        await Api.DeleteAsync("/api/cookies/not.valid", 400);
    }

    [Test]
    public async Task Cached_content_is_not_sent_again()
    {
        var full = await Api.GetAsync("/api/cached");
        full.Header("cache-control")!.ContainsText("private").ContainsText("max-age=60");
        await Api.GetAsync("/api/cached", 304, request => request.WithHeader("If-None-Match", full.Header("etag")!));
        await Api.GetAsync("/api/cached", 304, request => request.WithHeader("If-Modified-Since", full.Header("last-modified")!));
        await Api.GetAsync("/api/cached", 200, request => request.WithHeader("If-None-Match", "\"old\""));
    }

    [Test]
    public async Task A_delay_takes_as_long_as_asked()
    {
        var clock = System.Diagnostics.Stopwatch.StartNew();
        (await Api.GetAsync("/api/delay/700")).Text("delayedMs").IsEqualTo("700");
        clock.Elapsed.IsGreaterThan(TimeSpan.FromMilliseconds(650), "time taken");
    }

    [Test]
    public async Task Failures_come_when_asked_for()
    {
        await Api.GetAsync("/api/unstable?rate=0");
        (await Api.GetAsync("/api/unstable?rate=1", 500)).Detail.IsEqualTo("This call was unlucky.");
        foreach (var status in new[] { 503, 503, 200, 503 })
        {
            await Api.GetAsync("/api/flaky/key?failures=2", status);
        }
    }

    [Test]
    public async Task A_rate_limit_counts_down_and_refuses()
    {
        const string Path = "/api/rate-limited?limit=2&windowSeconds=60";
        (await Api.GetAsync(Path)).Text("remaining").IsEqualTo("1");
        (await Api.GetAsync(Path)).Header("x-ratelimit-remaining").IsEqualTo("0");
        int.Parse((await Api.GetAsync(Path, 429)).Header("retry-after")!).IsInRange(1, 60, "seconds to wait");
    }

    [Test]
    public async Task Basic_and_key_schemes_let_the_right_people_in()
    {
        await Api.GetAsync("/api/schemes/basic", with: request => request.WithBasicAuth("standard", Site.Password));
        (await Api.GetAsync("/api/schemes/basic", 401)).Header("www-authenticate").StartsWithText("Basic realm=");
        await Api.GetAsync("/api/schemes/basic", 401, request => request.WithBasicAuth("standard", "wrong"));
        await Api.GetAsync("/api/schemes/api-key", with: request => request.WithHeader("X-Api-Key", "practice-api-key"));
        await Api.GetAsync("/api/schemes/api-key", 401);
        await Api.GetAsync("/api/schemes/api-key", 403, request => request.WithHeader("X-Api-Key", "wrong"));
    }

    [Test]
    public async Task Oauth_gives_a_client_a_token()
    {
        Task<Reply> TokenAsync(int expect, string secret = "practice-client-secret", string grant = "client_credentials") =>
            Api.PostAsync("/api/schemes/oauth/token", null, expect, request => request.WithBasicAuth("practice-client", secret).WithFormField("grant_type", grant));

        var token = (await TokenAsync(200)).Text("access_token");
        await Api.GetAsync("/api/schemes/oauth/resource", with: request => request.WithBearerToken(token));
        await Api.GetAsync("/api/schemes/oauth/resource", 401);
        (await TokenAsync(401, secret: "wrong")).Text("error").IsEqualTo("invalid_client");
        (await TokenAsync(400, grant: "password")).Text("error").IsEqualTo("unsupported_grant_type");
        await Api.PostAsync("/api/schemes/oauth/token", null, 200, request => request
            .WithFormField("client_id", "practice-client").WithFormField("client_secret", "practice-client-secret").WithFormField("grant_type", "client_credentials"));
    }

    [TestCase("json", "application/json", "{")]
    [TestCase("xml", "application/xml", "<?xml")]
    [TestCase("csv", "text/csv; charset=utf-8", "id,name,price")]
    [TestCase("text", "text/plain; charset=utf-8", "Plain text")]
    [TestCase("html", "text/html; charset=utf-8", "<!doctype html>")]
    [TestCase("pdf", "application/pdf", "%PDF-1.4")]
    [TestCase("png", "image/png", "")]
    [TestCase("empty", "application/json", "")]
    public async Task Each_format_has_its_type(string format, string type, string start)
    {
        // "empty" and "broken-json" say that they are JSON and are not, which is what they are for.
        var reply = await Api.GetAsync($"/api/formats/{format}");
        reply.Header("content-type").IsEqualTo(type);
        reply.Body.StartsWithText(start);
    }

    [Test]
    public async Task Broken_json_can_not_be_read_and_an_unknown_format_is_not_found()
    {
        var broken = await Api.GetAsync("/api/formats/broken-json");
        Assert.Catch<JsonException>(() => JsonDocument.Parse(broken.Body));
        (await Api.GetAsync("/api/formats/yaml", 404)).Detail.StartsWithText("Choose one of:");
    }

    [TestCase("application/json", "application/json")]
    [TestCase("application/xml", "application/xml")]
    [TestCase("text/csv", "text/csv; charset=utf-8")]
    public async Task The_accept_header_chooses_the_format(string accept, string type)
    {
        (await Api.GetAsync("/api/negotiate", with: request => request.WithHeader("Accept", accept))).Header("content-type").IsEqualTo(type);
        await Api.GetAsync("/api/negotiate", 406, request => request.WithHeader("Accept", "image/png"));
    }

    [Test]
    public async Task A_download_can_come_in_parts()
    {
        var file = await Api.GetAsync("/api/downloads/report.csv");
        file.Header("content-disposition").IsEqualTo("attachment; filename=\"report.csv\"");
        file.Body.TrimEnd().Split('\n').HasCount(101, "header and 100 rows");

        async Task<Reply> PartAsync(string range, int status) => await Api.GetAsync("/api/downloads/report.csv", status, request => request.WithHeader("Range", range));
        (await PartAsync("bytes=0-8", 206)).Body.IsEqualTo("row,value");
        var end = await PartAsync("bytes=-5", 206);
        end.Body.IsEqualTo(file.Body[^5..]);
        end.Header("content-range").IsEqualTo($"bytes {file.Bytes.Length - 5}-{file.Bytes.Length - 1}/{file.Bytes.Length}");
        await PartAsync("bytes=999999-", 416);
        await Api.GetAsync("/api/downloads/nothing.zip", 404);
    }

    [Test]
    public async Task Uploads_are_described()
    {
        var content = Encoding.UTF8.GetBytes("hello");
        var reply = await Api.PostAsync("/api/uploads", null, 201, request => request.WithFile("file", "a.txt", content, "text/plain").WithFile("file", "b.bin", [1, 2, 3]));
        reply.Items("files").HasCount(2);
        reply.Text("files.0.name").IsEqualTo("a.txt");
        reply.Text("files.0.size").IsEqualTo("5");
        reply.Text("files.0.sha256").IsEqualTo(Convert.ToHexStringLower(SHA256.HashData(content)));
    }

    [Test]
    public async Task Uploads_keep_to_their_limits()
    {
        await Api.PostAsync("/api/uploads", new { file = "x" }, 415);
        (await Api.PostAsync("/api/uploads", null, 422, request => request.WithFormField("note", "x").WithFile("other", "a.txt", [1]))).FieldErrors.SequenceEquals(["file: Choose a file."]);
        await Api.PostAsync("/api/uploads", null, 201, request => request.WithFile("file", "limit.bin", new byte[1024 * 1024]));
        await Api.PostAsync("/api/uploads", null, 413, request => request.WithFile("file", "over.bin", new byte[1024 * 1024 + 1]));
        (await Api.PostAsync("/api/uploads", null, 422, request =>
        {
            for (var file = 1; file <= 6; file++)
            {
                request.WithFile("file", $"{file}.txt", [1]);
            }
        })).FieldErrors.SequenceEquals(["file: Send at most 5 files."]);
    }

    [Test]
    public async Task A_malformed_multipart_upload_is_a_bad_request()
    {
        var reply = await Api.PostRawAsync("/api/uploads", "not a multipart body", "multipart/form-data", 400);
        reply.Header("content-type").IsEqualTo("application/problem+json");
        reply.Text("title").IsEqualTo("Malformed multipart form");
    }

    [Test]
    public async Task Streams_and_events_arrive_in_order()
    {
        var lines = (await Api.GetAsync("/api/stream?count=4&intervalMs=10")).Body.TrimEnd().Split('\n').Select(line => JsonDocument.Parse(line).RootElement).ToList();
        lines.Select(line => line.GetProperty("sequence").GetInt32()).SequenceEquals([1, 2, 3, 4]);
        lines.Select(line => line.GetProperty("last").GetBoolean()).SequenceEquals([false, false, false, true]);

        var events = await Api.GetAsync("/api/events?count=3&intervalMs=10");
        events.Header("content-type").IsEqualTo("text/event-stream");
        events.Body.Split("event: tick").HasCount(4, "parts around three ticks");
        events.Body.TrimEnd().EndsWithText("event: done\ndata: {}");
    }

    [Test]
    public async Task A_websocket_greets_echoes_and_closes()
    {
        await Api.GetAsync("/api/ws", 426);

        using var socket = new ClientWebSocket();
        socket.Options.CollectHttpResponseDetails = true;
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        await socket.ConnectAsync(new Uri($"{Site.BaseUrl.Replace("http", "ws")}/api/ws?sandbox={Sandbox}"), limit.Token);
        ((int)socket.HttpStatusCode).IsEqualTo(101, "status of the handshake");

        async Task<string> ReceiveAsync()
        {
            var buffer = new byte[2048];
            var message = await socket.ReceiveAsync(buffer, limit.Token);
            return Encoding.UTF8.GetString(buffer, 0, message.Count);
        }

        Task SendAsync(string text) => socket.SendAsync(Encoding.UTF8.GetBytes(text), WebSocketMessageType.Text, true, limit.Token);

        (await ReceiveAsync()).ContainsText("\"type\":\"welcome\"");
        await SendAsync("ping");
        (await ReceiveAsync()).ContainsText("\"text\":\"pong\"");
        await SendAsync("héllo");
        (await ReceiveAsync()).IsEqualTo("{\"type\":\"echo\",\"text\":\"héllo\"}");
        await SendAsync("close");
        await ReceiveAsync();
        ((int?)socket.CloseStatus ?? 0).IsEqualTo(4000, "close code");
        await Api.NoteAsync(HttpMethod.Get, "/api/ws", 101);
    }

    private Task<Reply> GraphAsync(string query, object? variables = null, int expect = 200) => Api.PostAsync("/api/graphql", new { query, variables }, expect);

    [Test]
    public async Task Graphql_reads_and_changes_todos()
    {
        var added = await GraphAsync("mutation ($input: NewTodo!) { addTodo(input: $input) { id status priority } }", new { input = new { title = "From GraphQL", priority = "low" } });
        added.Text("data.addTodo.status").IsEqualTo("todo");
        var id = int.Parse(added.Text("data.addTodo.id"));
        await GraphAsync("mutation ($id: Int!) { setTodoStatus(id: $id, status: done) { id } }", new { id });
        (await Api.GetAsync($"/api/todos/{id}")).Text("status").IsEqualTo("done");
        (await GraphAsync("{ todos(status: done) { title } }")).Items("data.todos").HasCount(2);
        (await GraphAsync("mutation ($id: Int!) { deleteTodo(id: $id) }", new { id })).Text("data.deleteTodo").IsEqualTo("True");
        await Api.GetAsync($"/api/todos/{id}", 404);

        var lists = await GraphAsync("{ products(category: \"Home\", first: 2, offset: 1) { name } employees(department: \"Sales\", first: 3) { department } product(id: 999) { name } }");
        lists.Items("data.products").Select(product => product.GetProperty("name").GetString()).SequenceEquals(["Ceramic Mug", "Wool Throw"]);
        lists.Items("data.employees").HasCount(3);
        lists.Text("data.product").IsNullOrEmpty("a product that doesn't exist");
    }

    [Test]
    public async Task Graphql_reports_errors_in_the_body()
    {
        (await GraphAsync("mutation { deleteTodo(id: 999999) }")).Text("errors.0.extensions.code").IsEqualTo("NOT_FOUND");
        (await GraphAsync("mutation { addTodo(input: { title: \" \" }) { id } }")).Text("errors.0.extensions.code").IsEqualTo("BAD_USER_INPUT");
        (await GraphAsync("{ nothing }")).Text("errors.0.message").ContainsText("Cannot query field");
        await GraphAsync($"{{ {string.Join(' ', Enumerable.Range(0, 601).Select(number => $"a{number}"))} }}", expect: 400);
    }

    private Task<Reply> SoapAsync(string body, int expect) => Api.PostAsync("/api/soap/calculator",
        $"<soap:Envelope xmlns:soap=\"http://schemas.xmlsoap.org/soap/envelope/\"><soap:Body>{body}</soap:Body></soap:Envelope>", expect, request => request.WithHeader("Content-Type", "text/xml"));

    [TestCase("Add", 10)]
    [TestCase("Subtract", 6)]
    [TestCase("Multiply", 16)]
    [TestCase("Divide", 4)]
    public async Task Soap_calculates(string operation, int result) =>
        (await SoapAsync($"<{operation}><a>8</a><b>2</b></{operation}>", 200)).Body.ContainsText($"<{operation}Response xmlns=\"http://practice-automation.example/calculator\"><result>{result}</result>");

    [TestCase("<Divide><a>8</a><b>0</b></Divide>", "Cannot divide by zero.")]
    [TestCase("<Power><a>8</a><b>2</b></Power>", "Unknown operation.")]
    [TestCase("<Add><a>8</a></Add>", "Both a and b must be numbers.")]
    public async Task Soap_answers_with_a_fault(string body, string message) => (await SoapAsync(body, 500)).Body.ContainsText($"<faultstring>{message}</faultstring>");

    [Test]
    public async Task The_wsdl_names_every_operation()
    {
        var wsdl = (await Api.GetAsync("/api/soap/calculator")).Body;
        foreach (var operation in new[] { "Add", "Subtract", "Multiply", "Divide" })
        {
            wsdl.ContainsText($"<operation name=\"{operation}\">");
        }
    }
}
