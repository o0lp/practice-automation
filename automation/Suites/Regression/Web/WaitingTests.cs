using System.Globalization;
using System.Text.RegularExpressions;
using Waitr;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>Content that is late, changes, fails or is pushed by the server. No test here sleeps for a fixed time.</summary>
[Category("Regression")]
public sealed class WaitingTests : BrowserTest
{
    [Test]
    [Scenario("dynamic-loading", "Wait for the hidden message to become visible.")]
    [Scenario("dynamic-loading", "Wait for the new message to be added to the page.")]
    [Scenario("dynamic-loading", "Wait for the spinner to go away.")]
    [Scenario("dynamic-loading", "Remove the checkbox and check that it is gone.")]
    [Scenario("dynamic-loading", "Check that a message that never comes makes your wait time out.")]
    public async Task Late_content()
    {
        await OpenAsync("dynamic-loading");
        await ClickAsync("show-hidden");
        await Expect(Get("spinner-hidden")).ToBeVisibleAsync();
        await Expect(Get("hidden-message")).ToBeVisibleAsync();
        await Expect(Get("spinner-hidden")).ToBeHiddenAsync();

        await ClickAsync("add-new");
        await Expect(Get("new-message")).ToHaveCountAsync(0);
        await ShowsAsync("new-message", "I was just added.");
        await Expect(Get("spinner-new")).ToHaveCountAsync(0);

        await Get("removable").CheckAsync();
        await ClickAsync("toggle-checkbox");
        await ShowsAsync("checkbox-status", "It’s gone.");
        await Expect(Get("removable")).ToHaveCountAsync(0);
        await ClickAsync("toggle-checkbox");
        await ShowsAsync("checkbox-status", "It’s back.");
        await Expect(Get("removable")).ToBeVisibleAsync();

        await ClickAsync("random-start");
        await ClickAsync("never-start");
        await ShowsAsync("random-result", "Done.", 10);
        await Expect(Get("spinner-never")).ToBeVisibleAsync();
        await Assert.CatchAsync<TimeoutException>(() => Get("never-area").Locator(".notice").WaitForAsync(new() { Timeout = 1000 }));
    }

    [Test]
    [Scenario("changing-content", "Click a button in a list that is redrawn every second.")]
    [Scenario("changing-content", "Click the moving button.")]
    [Scenario("changing-content", "Wait for the price to reach 100.")]
    [Scenario("changing-content", "Wait for the text to settle before you read it.")]
    public async Task Changing_content()
    {
        await OpenAsync("changing-content");
        foreach (var name in new[] { "Apples", "Bread", "Cheese" })
        {
            await ClickAsync($"pick-{name}");
            await ShowsAsync("redrawn-result", $"You picked {name}.");
        }

        await ClickAsync("mover");
        await ShowsAsync("mover-result", "Caught standing still.");
        await ClickAsync("move-start");
        // Playwright waits for an element to stand still, so catching it on the move means skipping that.
        await Get("mover").DispatchEventAsync("click");
        await ShowsAsync("mover-result", "Caught while moving.");

        await ClickAsync("price-start");
        await ClickAsync("settle-start");
        await ShowsAsync("price", "100");
        var last = "";
        await Wait.UntilValueAsync(_ => TextAsync("settling"), now =>
        {
            var settled = now.Length > 0 && now == last;
            last = now;
            return settled;
        }, TimeSpan.FromSeconds(10), TimeSpan.FromMilliseconds(700));
        last.IsEqualTo("Final price: $42.00");
    }

    [Test]
    [Scenario("changing-content", "Check that a list only grows and never repeats an entry.")]
    public async Task A_list_only_grows()
    {
        await OpenAsync("changing-content");
        await ClickAsync("log-start");
        IReadOnlyList<string> before = [];
        while (before.Count < 8)
        {
            var known = before;
            before = await Wait.UntilValueAsync(_ => Get("log-entry").AllInnerTextsAsync(), entries => entries.Count > known.Count, TimeSpan.FromSeconds(10), TimeSpan.FromMilliseconds(50));
            before.Take(known.Count).SequenceEquals(known, "entries that were there already");
            before.HasNoDuplicates("entries");
        }

        await Expect(Get("log-start")).ToBeEnabledAsync();
        await Expect(Get("log-entry")).ToHaveCountAsync(8);
    }

    [Test]
    [Scenario("network-requests", "Click and wait for a reply that takes three seconds.")]
    [Scenario("network-requests", "Make the request fail and check the message.")]
    [Scenario("network-requests", "Check that the page retries until the third try works.")]
    [Scenario("network-requests", "Cancel a request that is under way.")]
    [Scenario("network-requests", "Go offline and check the message.")]
    public async Task Slow_and_failing_requests()
    {
        await OpenAsync("network-requests");
        await ClickAsync("slow");
        await ShowsAsync("request-result", "Loading…");
        await ShowsAsync("request-result", "Loaded after 3000 ms.", 10);
        await ClickAsync("fails");
        await ShowsAsync("request-result", "Error 500: This call was unlucky.");
        await ClickAsync("retries");
        await ShowsAsync("request-result", "Worked on attempt 3.", 10);
        await ClickAsync("long");
        await ClickAsync("cancel");
        await ShowsAsync("request-result", "Cancelled.");
        await Expect(Get("cancel")).ToBeDisabledAsync();
        await Context.SetOfflineAsync(true);
        await ClickAsync("slow");
        await ShowsAsync("request-result", "You seem to be offline.");
    }

    [Test]
    [Scenario("network-requests", "Intercept the request and return your own reply.")]
    public async Task Intercepted_requests_and_a_job()
    {
        await OpenAsync("network-requests");
        await Page.RouteAsync("**/api/delay/3000", route => route.FulfillAsync(new() { Json = new { delayedMs = 1 } }));
        await ClickAsync("slow");
        await ShowsAsync("request-result", "Loaded after 1 ms.");
        await ClickAsync("start-job");
        await Expect(Get("job-status")).ToHaveTextAsync(new Regex("^Running, "));
        await ShowsAsync("job-status", "Report ready", 15);
        await Expect(Get("job-progress")).ToHaveJSPropertyAsync("value", 100);
    }

    [Test]
    [Scenario("progress", "Stop the bar as close to 75% as you can.")]
    [Scenario("progress", "Wait for the bar to reach 100%.")]
    public async Task The_progress_bar()
    {
        // With the page's clock in hand, 75 ticks of 60 milliseconds are exactly 75%.
        await Page.Clock.InstallAsync();
        await OpenAsync("progress");
        await Page.Clock.PauseAtAsync(DateTime.UtcNow.AddMinutes(1));
        await ClickAsync("bar-start");
        await Page.Clock.RunForAsync(75 * 60);
        await ClickAsync("bar-stop");
        await ShowsAsync("bar-result", "Exactly 75%.");
        await ClickAsync("bar-start");
        await Page.Clock.RunForAsync(100 * 60);
        await ShowsAsync("bar-result", "Finished.");
        await ShowsAsync("bar-value", "100%");
    }

    [Test]
    [Scenario("progress", "Skip ahead one minute with a fake clock and check that the offer ends.")]
    [Scenario("progress", "Pause the countdown and check that it stays put.")]
    public async Task The_countdown()
    {
        await Page.Clock.InstallAsync();
        await OpenAsync("progress");
        await Page.Clock.PauseAtAsync(DateTime.UtcNow.AddMinutes(1));
        await ClickAsync("countdown-start");
        await Page.Clock.RunForAsync(10_000);
        await ShowsAsync("countdown", "00:50");
        await ClickAsync("countdown-pause");
        await Page.Clock.RunForAsync(20_000);
        await ShowsAsync("countdown", "00:50");
        await ShowsAsync("countdown-result", "Paused.");
        await ClickAsync("countdown-start");
        await Page.Clock.FastForwardAsync("01:00");
        await ShowsAsync("countdown-result", "The offer has ended.");
        await ShowsAsync("countdown", "00:00");
    }

    [Test]
    [Scenario("live-updates", "Connect, send a message and wait for the echo.")]
    [Scenario("live-updates", "Send ping and check for pong.")]
    [Scenario("live-updates", "Ask the server to close the connection and check the code.")]
    public async Task A_chat_over_websocket()
    {
        await OpenAsync("live-updates");
        await ClickAsync("connect");
        await ShowsAsync("socket-status", "Connected");
        var fromServer = Page.Locator("[data-from=server]");
        await Expect(fromServer).ToHaveCountAsync(1);
        foreach (var (text, answer) in new[] { ("hello", "hello"), ("ping", "pong") })
        {
            await FillAsync("chat-text", text);
            await ClickAsync("send");
            await Expect(fromServer.Last).ToHaveTextAsync($"Server: {answer}");
        }

        await FillAsync("chat-text", "close");
        await ClickAsync("send");
        await ShowsAsync("socket-status", "Disconnected (code 4000)");
        await ClickAsync("connect");
        await ShowsAsync("socket-status", "Connected");
        await ClickAsync("disconnect");
        await Expect(Get("socket-status")).ToHaveTextAsync(new Regex("^Disconnected"));
        await Expect(Get("send")).ToBeDisabledAsync();
    }

    [Test]
    [Scenario("live-updates", "Listen for five price updates in order.")]
    public async Task Prices_over_server_sent_events()
    {
        await OpenAsync("live-updates");
        var counts = new List<int>();
        await ClickAsync("listen");
        await Wait.UntilValueAsync(async _ =>
        {
            counts.Add(await Get("tick").CountAsync());
            return await TextAsync("listen-status");
        }, status => status == "Finished.", TimeSpan.FromSeconds(10), TimeSpan.FromMilliseconds(100));
        counts.IsInOrder("number of ticks over time");
        var prices = await Get("tick").AllInnerTextsAsync();
        prices.HasCount(5, "ticks").AllSatisfy(price => Regex.IsMatch(price, @"^\$\d+(\.\d+)?$"), "prices");
        // The same numbers must come from the API, in the same order.
        var events = (await Api.GetAsync("/api/events?count=5&intervalMs=1")).Body;
        Regex.Matches(events, "\"price\":([\\d.]+)").Select(match => $"${match.Groups[1].Value}").SequenceEquals(prices);
    }

    [Test]
    [Scenario("live-updates", "Mock the WebSocket and send your own message to the page.")]
    public async Task A_mocked_websocket()
    {
        await Page.RouteWebSocketAsync(new Regex("/api/ws"), socket =>
        {
            socket.OnMessage(message => socket.Send(JsonSerializer.Serialize(new { text = $"mock of {message.Text}" })));
        });
        await OpenAsync("live-updates");
        await ClickAsync("connect");
        await FillAsync("chat-text", "hi");
        await ClickAsync("send");
        await Expect(Page.Locator("[data-from=server]")).ToHaveTextAsync("Server: mock of hi");
    }
}
