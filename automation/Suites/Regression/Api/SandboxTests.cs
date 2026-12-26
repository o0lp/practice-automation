using Fetchly.Extensions;
using Waitr;

namespace PracticeAutomation.Suites.Regression.Api;

/// <summary>Private data for each test, slow jobs and webhooks.</summary>
[Category("Regression")]
public sealed class SandboxTests : PracticeTest
{
    [Test]
    public async Task Sandboxes_are_separate_and_can_be_reset()
    {
        await Api.DeleteAsync("/api/todos/1");
        await Api.GetAsync("/api/todos/1", 404);
        await Api.GetAsync("/api/todos/1", 200, request => request.Headers["X-Sandbox-Id"] = $"{Sandbox}-other");
        (await Api.GetAsync("/api/sandbox")).Text("counts.todos").IsEqualTo("4");
        (await Api.PostAsync("/api/sandbox/reset", null, 200)).Text("counts.todos").IsEqualTo("5");
        await Api.GetAsync("/api/todos/1");
    }

    [Test]
    public async Task The_sandbox_can_come_from_a_header_the_address_or_a_cookie()
    {
        await Api.DeleteAsync("/api/todos/1");
        await Api.GetAsync($"/api/todos/1?sandbox={Sandbox}", 404, request => request.Headers.Remove("X-Sandbox-Id"));
        await Api.GetAsync("/api/todos/1", 404, request =>
        {
            request.Headers.Remove("X-Sandbox-Id");
            request.WithHeader("Cookie", $"sandbox={Sandbox}");
        });
    }

    [TestCase("succeeded", "Report ready")]
    [TestCase("failed", "The report could not be created.")]
    public async Task A_job_runs_until_it_is_done(string outcome, string result)
    {
        var job = await Api.PostAsync("/api/jobs", new { durationMs = 500, outcome }, 202);
        job.Text("status").IsEqualTo("queued");
        var address = job.Header("location")!;

        var progress = new List<int>();
        Reply latest;
        do
        {
            await Wait.DelayAsync(TimeSpan.FromMilliseconds(100));
            latest = await Api.GetAsync(address);
            progress.Add((int)latest.Number("progress"));
        }
        while (progress[^1] < 100 && progress.Count < 100);

        progress.IsInOrder("progress");
        latest.Text("status").IsEqualTo(outcome);
        latest.Text("result").IsEqualTo(result);
        await Api.GetAsync("/api/jobs/unknown", 404);
    }

    [Test]
    public async Task A_bin_keeps_webhooks_without_their_secrets()
    {
        await Api.PostAsync("/api/webhooks/orders?source=test", new { @event = "paid" }, 202, request => request.WithBearerToken("secret"));
        await Api.PostAsync("/api/webhooks/other", new { @event = "ignored" }, 202);
        var received = await Api.GetAsync("/api/webhooks/orders");
        received.Items().HasCount(1);
        received.Text("items.0.body").IsEqualTo("{\"event\":\"paid\"}");
        received.Text("items.0.query.source").IsEqualTo("test");
        received.Body.DoesNotContainText("secret");
        await Api.DeleteAsync("/api/webhooks/orders");
        (await Api.GetAsync("/api/webhooks/orders")).Items().IsEmpty();
        (await Api.GetAsync("/api/webhooks/other")).Items().HasCount(1, "webhooks in the other bin");
    }
}
