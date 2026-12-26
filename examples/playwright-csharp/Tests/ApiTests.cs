namespace PracticeTests.Tests;

// lesson:api-test
public sealed class ApiTests : PracticeTest
{
    [Test, Category("Smoke")]
    public async Task A_new_todo_can_be_read_back()
    {
        var created = await Api.PostAsync("/api/todos", new() { DataObject = new { title = "Learn API testing" } });
        Assert.That(created.Status, Is.EqualTo(201));

        var read = await Api.GetAsync(created.Headers["location"]);
        var todo = (await read.JsonAsync())!.Value;
        Assert.That(todo.GetProperty("title").GetString(), Is.EqualTo("Learn API testing"));
    }

    [Test]
    public async Task A_todo_without_a_title_is_refused()
    {
        var response = await Api.PostAsync("/api/todos", new() { DataObject = new { title = "" } });

        Assert.That(response.Status, Is.EqualTo(422));
        Assert.That(await response.TextAsync(), Does.Contain("\"field\":\"title\""));
    }
}
// end:api-test
