using System.Security.Cryptography;
using System.Text;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>Validation, multi-step and changing forms, files and the editor.</summary>
[Category("Regression")]
public sealed class FormsTests : BrowserTest
{
    private async Task FillCustomAsync(string username = "ada99", string age = "18", string secret = "passw0rd", string? repeat = null)
    {
        await FillAsync("username", username);
        await FillAsync("age", age);
        await FillAsync("secret", secret);
        await FillAsync("repeat", repeat ?? secret);
    }

    [Test]
    [Scenario("validation", "Submit the empty form and check every message.")]
    [Scenario("validation", "Check that each message goes away once the field is right.")]
    [Scenario("validation", "Submit valid details and check the confirmation.")]
    public async Task Messages_come_and_go()
    {
        await OpenAsync("validation");
        await ClickAsync("submit-custom");
        foreach (var (field, message) in new[]
        {
            ("username", "Enter a username."), ("age", "Enter your age."), ("secret", "Use at least 8 characters."), ("repeat", ""), ("terms", "Accept the terms to continue."),
        })
        {
            await ShowsAsync($"{field}-error", message);
        }

        await Expect(Get("username")).ToBeFocusedAsync();
        await FillAsync("username", "ada99");
        await ShowsAsync("username-error", "");
        await FillAsync("age", "18");
        await ShowsAsync("age-error", "");
        await FillAsync("secret", "passw0rd");
        await ShowsAsync("secret-error", "");
        await ShowsAsync("repeat-error", "The passwords don’t match.");
        await FillAsync("repeat", "passw0rd");
        await ShowsAsync("repeat-error", "");
        await Get("terms").CheckAsync();
        await ShowsAsync("terms-error", "");
        await ClickAsync("submit-custom");
        await ShowsAsync("custom-result", "Welcome, ada99.");
    }

    [TestCase("username", "ab", "Use 3 to 12 letters or digits.")]
    [TestCase("username", "abc", "")]
    [TestCase("username", "abcdefghijkl", "")]
    [TestCase("username", "abcdefghijklm", "Use 3 to 12 letters or digits.")]
    [TestCase("username", "a_b", "Use 3 to 12 letters or digits.")]
    [TestCase("age", "17", "You must be at least 18.")]
    [TestCase("age", "18", "")]
    [TestCase("age", "120", "")]
    [TestCase("age", "121", "Enter an age of 120 or less.")]
    [TestCase("age", "18.5", "Use a whole number.")]
    [TestCase("secret", "abcde12", "Use at least 8 characters.")]
    [TestCase("secret", "abcdef12", "")]
    [TestCase("secret", "abcdefgh", "Include a digit.")]
    [Scenario("validation", "Try values on both sides of each limit.")]
    public async Task Each_limit(string field, string value, string message)
    {
        await OpenAsync("validation");
        await FillCustomAsync();
        await FillAsync(field, value);
        await ClickAsync("submit-custom");
        await ShowsAsync($"{field}-error", message);
        await Expect(Get("terms-error")).Not.ToBeEmptyAsync();
    }

    [Test]
    [Scenario("validation", "Read the browser’s message from the native form.")]
    public async Task The_browser_checks_the_native_form()
    {
        await OpenAsync("validation");
        Task<string> MessageAsync(string id) => Get(id).EvaluateAsync<string>("field => field.validationMessage");
        await ClickAsync("submit-native");
        (await MessageAsync("native-email")).IsNotNullOrEmpty("message for an empty email");
        await ShowsAsync("native-result", "");

        await FillAsync("native-email", "no-at-sign");
        (await MessageAsync("native-email")).ContainsText("@");
        await FillAsync("native-email", "ada@example.com");
        await FillAsync("native-code", "ab-123");
        (await MessageAsync("native-code")).IsNotNullOrEmpty("message for a bad code");
        await FillAsync("native-code", "AB-123");
        foreach (var (seats, right) in new[] { ("1", false), ("3", false), ("10", false), ("2", true), ("8", true) })
        {
            await FillAsync("native-seats", seats);
            string.IsNullOrEmpty(await MessageAsync("native-seats")).IsEqualTo(right, $"{seats} seats are allowed");
        }

        await ClickAsync("submit-native");
        await ShowsAsync("native-result", "Reserved.");
    }

    [Test]
    [Scenario("wizard", "Complete every step and check the review.")]
    [Scenario("wizard", "Go back and check that your answers are still there.")]
    [Scenario("wizard", "Try to continue with a required field empty.")]
    [Scenario("wizard", "Choose Business and check that a company field appears.")]
    public async Task The_wizard_from_start_to_finish()
    {
        await OpenAsync("wizard");
        await Get("plan-business").CheckAsync();
        await Get("plan-personal").CheckAsync();
        await ClickAsync("next");
        await Expect(Get("company")).ToBeHiddenAsync();
        await ClickAsync("back");
        await Get("plan-business").CheckAsync();
        await ClickAsync("next");
        await Expect(Get("company")).ToBeVisibleAsync();

        await ClickAsync("next");
        await ShowsAsync("wizard-error", "Name is required.");
        await Expect(Get("name")).ToBeFocusedAsync();
        await FillAsync("name", "Ada");
        await ClickAsync("next");
        await ShowsAsync("wizard-error", "Company is required.");
        await FillAsync("company", "Engines");
        await ClickAsync("next");
        await ClickAsync("back");
        await Expect(Get("name")).ToHaveValueAsync("Ada");
        await Expect(Get("company")).ToHaveValueAsync("Engines");
        await ClickAsync("next");
        await FillAsync("street", "1 Road");
        await FillAsync("city", "Lima");
        await ClickAsync("next");

        await Expect(Page.Locator("[aria-current=step]")).ToHaveTextAsync("Review");
        foreach (var (field, answer) in new[] { ("plan", "Business"), ("name", "Ada"), ("company", "Engines"), ("street", "1 Road"), ("city", "Lima") })
        {
            await ShowsAsync($"review-{field}", answer);
        }

        await ClickAsync("finish");
        await ShowsAsync("wizard-result", "Thank you, Ada. Your Business plan is ready.");
    }

    [Test]
    [Scenario("wizard", "Reload halfway and check that you start again.")]
    public async Task A_reload_starts_the_wizard_again()
    {
        await OpenAsync("wizard");
        await ClickAsync("next");
        await FillAsync("name", "Ada");
        await Page.ReloadAsync();
        await ReadyAsync(Page);
        await Expect(Get("step-1")).ToBeVisibleAsync();
        await Expect(Get("step-2")).ToBeHiddenAsync();
        await Expect(Get("back")).ToBeHiddenAsync();
    }

    [Test]
    [Scenario("dynamic-form", "Add two rows, fill them in and check the total.")]
    [Scenario("dynamic-form", "Remove the middle row and check that the others keep their values.")]
    [Scenario("dynamic-form", "Check that the last row can’t be removed.")]
    [Scenario("dynamic-form", "Submit and compare the sent data with what you typed.")]
    public async Task Rows_come_and_go()
    {
        await OpenAsync("dynamic-form");
        await Expect(Get("remove-row")).ToBeDisabledAsync();
        await ClickAsync("add-row");
        await ClickAsync("add-row");
        foreach (var (row, item, amount) in new[] { (0, "Taxi", "10.10"), (1, "Lunch", "20.20"), (2, "Hotel", "99.99") })
        {
            await Get("item").Nth(row).FillAsync(item);
            await Get("amount").Nth(row).FillAsync(amount);
        }

        await ShowsAsync("total", "$130.29");
        await Get("remove-row").Nth(1).ClickAsync();
        await ShowsAsync("total", "$110.09");
        await Expect(Get("item").First).ToHaveValueAsync("Taxi");
        await Expect(Get("item").Last).ToHaveValueAsync("Hotel");
        await ClickAsync("submit");
        (await TextAsync("sent")).IsJsonEquivalentTo("""[{ "item": "Taxi", "amount": 10.1 }, { "item": "Hotel", "amount": 99.99 }]""");
        await Get("remove-row").First.ClickAsync();
        await Expect(Get("remove-row")).ToBeDisabledAsync();
    }

    private static FilePayload TextFile(string name, string text) => new() { Name = name, MimeType = "text/plain", Buffer = Encoding.UTF8.GetBytes(text) };

    [Test]
    [Scenario("file-upload", "Upload one file and check its name and size.")]
    [Scenario("file-upload", "Compare the SHA-256 hash with your local file.")]
    [Scenario("file-upload", "Upload several files at once.")]
    [Scenario("file-upload", "Remove a chosen file before uploading.")]
    public async Task Files_are_chosen_and_uploaded()
    {
        await OpenAsync("file-upload");
        await Expect(Get("upload")).ToBeDisabledAsync();
        var file = TextFile("one.txt", "hello");
        await Get("file-input").SetInputFilesAsync(file);
        await ClickAsync("upload");
        await ShowsAsync("uploaded-name", "one.txt");
        await ShowsAsync("uploaded-size", "5");
        await ShowsAsync("uploaded-hash", Convert.ToHexStringLower(SHA256.HashData(file.Buffer)));

        await Get("file-input").SetInputFilesAsync([TextFile("two.txt", "22"), TextFile("three.txt", "333"), TextFile("four.txt", "4444")]);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Remove three.txt" }).ClickAsync();
        await Expect(Get("chosen-file")).ToHaveCountAsync(2);
        await ClickAsync("upload");
        await Expect(Get("uploaded-name")).ToHaveTextAsync(["one.txt", "two.txt", "four.txt"]);
        await Expect(Get("chosen-file")).ToHaveCountAsync(0);
    }

    [Test]
    [Scenario("file-upload", "Drop a file on the drop zone.")]
    [Scenario("file-upload", "Try a file over 1 MB and check the message.")]
    public async Task Files_are_dropped_and_refused()
    {
        await OpenAsync("file-upload");
        var files = await Page.EvaluateHandleAsync("() => { const data = new DataTransfer(); data.items.add(new File(['dropped'], 'dropped.txt', { type: 'text/plain' })); return data; }");
        await Get("drop-zone").DispatchEventAsync("drop", new { dataTransfer = files });
        await Expect(Get("chosen-file")).ToContainTextAsync("dropped.txt (7 bytes)");
        await ClickAsync("upload");
        await ShowsAsync("uploaded-name", "dropped.txt");

        await Get("file-input").SetInputFilesAsync(new FilePayload { Name = "big.bin", MimeType = "application/octet-stream", Buffer = new byte[1024 * 1024 + 1] });
        await ClickAsync("upload");
        await Expect(Get("upload-error")).ToHaveTextAsync(new System.Text.RegularExpressions.Regex("1 MB"));
        await Expect(Get("uploaded-row")).ToHaveCountAsync(1);

        var chooser = await Page.RunAndWaitForFileChooserAsync(() => ClickAsync("choose-avatar"));
        await chooser.SetFilesAsync(TextFile("not-a-picture.txt", "x"));
        await ShowsAsync("avatar-error", "Choose an image file.");
        await Get("avatar-input").SetInputFilesAsync(new FilePayload { Name = "pixel.png", MimeType = "image/png", Buffer = (await Api.GetAsync("/api/downloads/pixel.png")).Bytes });
        await Expect(Get("avatar-preview")).ToBeVisibleAsync();
        await ShowsAsync("avatar-error", "");
    }

    [Test]
    [Scenario("file-download", "Download the CSV and check that it has 100 rows.")]
    [Scenario("file-download", "Check the file name of each download.")]
    [Scenario("file-download", "Download the PDF and check its first bytes.")]
    public async Task Files_from_the_server()
    {
        await OpenAsync("file-download");
        var csv = await DownloadAsync("download-csv");
        csv.Name.IsEqualTo("report.csv");
        Encoding.UTF8.GetString(csv.Content).TrimEnd().Split('\n').Skip(1).HasCount(100, "rows");
        var json = await DownloadAsync("download-json");
        json.Name.IsEqualTo("data.json");
        using var parsed = JsonDocument.Parse(json.Content);
        var pdf = await DownloadAsync("download-pdf");
        pdf.Name.IsEqualTo("invoice.pdf");
        Encoding.ASCII.GetString(pdf.Content, 0, 5).IsEqualTo("%PDF-");
        var png = await DownloadAsync("download-png");
        png.Name.IsEqualTo("pixel.png");
        png.Content.Take(4).SequenceEquals([(byte)0x89, (byte)'P', (byte)'N', (byte)'G'], "first bytes of a PNG");
    }

    [Test]
    [Scenario("file-download", "Create a file from your own text and check its content.")]
    [Scenario("file-download", "Wait for the slow download.")]
    public async Task Files_made_in_the_browser()
    {
        await OpenAsync("file-download");
        await FillAsync("content", "Çok güzel ✓");
        var quick = await DownloadAsync("download-text");
        quick.Name.IsEqualTo("from-browser.txt");
        Encoding.UTF8.GetString(quick.Content).IsEqualTo("Çok güzel ✓");
        var slow = await DownloadAsync("download-slow");
        slow.Name.IsEqualTo("slow.txt");
        await ShowsAsync("download-status", "Saved slow.txt.");
    }

    [Test]
    [Scenario("rich-text-editor", "Type, select a word and make it bold.")]
    [Scenario("rich-text-editor", "Use the keyboard shortcut for italics.")]
    [Scenario("rich-text-editor", "Make a list and check the HTML.")]
    [Scenario("rich-text-editor", "Clear the editor and check that Publish is off.")]
    public async Task The_editor_formats_and_publishes()
    {
        await OpenAsync("rich-text-editor");
        var editor = Get("editor");
        await editor.PressSequentiallyAsync("Hello world");
        await ShowsAsync("words", "2 words");
        await editor.PressAsync("ControlOrMeta+Shift+ArrowLeft");
        await ClickAsync("bold");
        await ShowsAsync("html", "Hello <b>world</b>");
        await editor.PressAsync("ControlOrMeta+a");
        await editor.PressAsync("ControlOrMeta+i");
        await Expect(Get("html")).ToContainTextAsync("<i>");
        await ClickAsync("italic");
        await Expect(Get("html")).Not.ToContainTextAsync("<i>");
        await ClickAsync("list");
        await Expect(editor.Locator("ul > li")).ToHaveCountAsync(1);
        await Expect(Get("html")).ToContainTextAsync("<ul><li>");
        await ClickAsync("publish");
        await Expect(Get("published-body").Locator("li")).ToHaveTextAsync("Hello world");

        await ClickAsync("clear");
        await ShowsAsync("words", "0 words");
        await Expect(Get("publish")).ToBeDisabledAsync();
    }
}
