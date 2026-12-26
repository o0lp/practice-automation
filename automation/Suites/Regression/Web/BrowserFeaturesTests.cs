using System.Text.RegularExpressions;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>Storage, permissions, layout, language, addresses and errors.</summary>
[Category("Regression")]
public sealed class BrowserFeaturesTests : BrowserTest
{
    private static readonly string[] Places = ["cookie", "local", "session", "database"];

    [Test]
    [Scenario("storage", "Save a value in each place and reload.")]
    [Scenario("storage", "Open a second tab and check which values carry over.")]
    [Scenario("storage", "Set a value from your test, then check that the page shows it.")]
    [Scenario("storage", "Clear storage and check that everything is empty.")]
    [Scenario("storage", "Check that a script can’t read an HttpOnly cookie.")]
    public async Task Values_are_kept_and_cleared()
    {
        await OpenAsync("storage");
        foreach (var place in Places)
        {
            await FillAsync("value", $"in {place}; ünïcode");
            await Get("place").SelectOptionAsync(place);
            await ClickAsync("save");
            await ShowsAsync($"stored-{place}", $"in {place}; ünïcode");
        }

        await Page.ReloadAsync();
        await ReadyAsync(Page);
        foreach (var place in Places)
        {
            await ShowsAsync($"stored-{place}", $"in {place}; ünïcode");
        }

        var tab = await OpenAsync("storage", await Context.NewPageAsync());
        await Expect(tab.GetByTestId("stored-local")).ToHaveTextAsync("in local; ünïcode");
        await Expect(tab.GetByTestId("stored-session")).ToHaveTextAsync("Empty");

        await Page.EvaluateAsync("() => localStorage.setItem('practice-value', 'from the test')");
        await Page.ReloadAsync();
        await ShowsAsync("stored-local", "from the test");
        await ReadyAsync(Page);
        await ClickAsync("clear");
        foreach (var place in Places)
        {
            await ShowsAsync($"stored-{place}", "Empty");
        }

        await ClickAsync("set-httponly");
        await ShowsAsync("httponly-result", "The server set it.");
        await ClickAsync("check-httponly");
        await ShowsAsync("httponly-result", "Script: not found. Server: found.");
        (await Context.CookiesAsync()).Single(cookie => cookie.Name == "practice-secret").HttpOnly.IsTrue("the cookie is HttpOnly");
    }

    [Test]
    [Scenario("permissions", "Set a location in your tool and check the coordinates.")]
    [Scenario("permissions", "Refuse the location and check the message.")]
    [Scenario("permissions", "Copy the code and read the clipboard.")]
    [Scenario("permissions", "Switch your tool offline and back.")]
    public async Task Location_clipboard_and_connection()
    {
        await OpenAsync("permissions");
        await ClickAsync("locate");
        await ShowsAsync("location", "You refused.");
        await Context.GrantPermissionsAsync(["geolocation"]);
        await Context.SetGeolocationAsync(new() { Latitude = 51.5007f, Longitude = -0.1246f });
        await ClickAsync("locate");
        await ShowsAsync("location", "51.5007, -0.1246");

        using (await UseClipboardAsync())
        {
            await ClickAsync("copy");
            await ShowsAsync("clipboard-result", "Copied.");
            (await Page.EvaluateAsync<string>("() => navigator.clipboard.readText()")).IsEqualTo("PRACTICE-2026");
            await ClickAsync("paste");
            await ShowsAsync("clipboard-result", "Clipboard: PRACTICE-2026");
        }

        await Context.SetOfflineAsync(true);
        await ShowsAsync("connection", "Offline");
        await Context.SetOfflineAsync(false);
        await ShowsAsync("connection", "Online");

        await ClickAsync("full-screen");
        await ShowsAsync("full-screen-result", "On");
        await ClickAsync("full-screen");
        await ShowsAsync("full-screen-result", "Off");
    }

    [TestCase(true)]
    [TestCase(false)]
    [Scenario("permissions", "Grant and refuse notifications.")]
    public async Task Notifications(bool granted)
    {
        // A headless browser always refuses, whatever it was granted. The answer is what this page depends on, so the test gives it.
        await Page.AddInitScriptAsync($"Notification.requestPermission = async () => '{(granted ? "granted" : "denied")}';");
        await OpenAsync("permissions");
        await ClickAsync("notify");
        await ShowsAsync("notify-result", granted ? "Permission: granted" : "Permission: denied");
    }

    [Test]
    [Scenario("responsive-layout", "Check the menu at 1280, 768 and 375 pixels wide.")]
    [Scenario("responsive-layout", "Open the small-screen menu.")]
    [Scenario("responsive-layout", "Emulate dark mode and reduced motion.")]
    [Scenario("responsive-layout", "Emulate print and check that the menu is gone.")]
    public async Task The_layout_follows_the_window()
    {
        await OpenAsync("responsive-layout");
        foreach (var (width, layout, button) in new[] { (1280, "Large layout", false), (768, "Medium layout", false), (375, "Small layout", true) })
        {
            await Page.SetViewportSizeAsync(width, 700);
            await ShowsAsync("layout", layout);
            await ShowsAsync("viewport", $"{width} × 700");
            await Expect(Get("menu-button")).ToBeVisibleAsync(new() { Visible = button });
            await Expect(Get("demo-links")).ToBeVisibleAsync(new() { Visible = !button });
        }

        await ClickAsync("menu-button");
        await Expect(Get("demo-links")).ToBeVisibleAsync();
        await Expect(Get("menu-button")).ToHaveAttributeAsync("aria-expanded", "true");

        await ShowsAsync("scheme", "Light");
        await Page.EmulateMediaAsync(new() { ColorScheme = ColorScheme.Dark, ReducedMotion = ReducedMotion.Reduce });
        await ShowsAsync("scheme", "Dark");
        await ShowsAsync("motion", "Reduced");
        await Page.EmulateMediaAsync(new() { Media = Media.Print });
        await Expect(Get("demo-links")).ToBeHiddenAsync();
        await Expect(Get("menu-button")).ToBeHiddenAsync();
    }

    [Test]
    [Scenario("responsive-layout", "Turn the device on its side.")]
    public async Task A_phone_turns_on_its_side()
    {
        var phone = await NewContextAsync(SharedBrowser.Playwright.Devices["iPhone 15"]);
        Page = await OpenAsync("responsive-layout", await phone.NewPageAsync());
        await ShowsAsync("pointer", "Touch");
        await ShowsAsync("orientation", "Portrait");
        var size = Page.ViewportSize!;
        await Page.SetViewportSizeAsync(size.Height, size.Width);
        await ShowsAsync("orientation", "Landscape");
    }

    [TestCase("Asia/Tokyo", "Jan 1, 2027, 5:30:00 AM", "Happy New Year!")]
    [TestCase("America/New_York", "Dec 31, 2026, 3:30:00 PM", "Happy New Year’s Eve!")]
    [Scenario("time-and-language", "Set the time zone in your tool and check the clock.")]
    [Scenario("time-and-language", "Freeze the clock on New Year’s Eve and check the greeting.")]
    public async Task The_clock_follows_the_time_zone(string zone, string local, string greeting)
    {
        var context = await NewContextAsync(new() { TimezoneId = zone });
        Page = await context.NewPageAsync();
        await Page.Clock.SetFixedTimeAsync(new DateTime(2026, 12, 31, 20, 30, 0, DateTimeKind.Utc));
        await OpenAsync("time-and-language");
        await ShowsAsync("time-zone", zone);
        // Browsers put a narrow space before AM and PM.
        (await TextAsync("local-time")).Replace('\u202f', ' ').IsEqualTo(local);
        await ShowsAsync("utc-time", "2026-12-31 20:30:00");
        await ShowsAsync("greeting", greeting);
    }

    [Test]
    [Scenario("time-and-language", "Switch to Arabic and check that the text runs right to left.")]
    [Scenario("time-and-language", "Check how German writes 1,234.5.")]
    [Scenario("time-and-language", "Check the plural of one and many items.")]
    public async Task Languages()
    {
        await OpenAsync("time-and-language");
        await ShowsAsync("number", "1,234.5");
        await ShowsAsync("items", "1 item in your basket");
        await ClickAsync("more-items");
        await ShowsAsync("items", "2 items in your basket");
        await ClickAsync("fewer-items");
        await ClickAsync("fewer-items");
        await ShowsAsync("items", "0 items in your basket");
        await ClickAsync("more-items");
        foreach (var (language, welcome, number, items) in new[]
        {
            ("de", "Willkommen", "1.234,5", "1 Artikel im Warenkorb"), ("es", "Bienvenido", "1234,5", "1 artículo en la cesta"), ("ja", "ようこそ", "1,234.5", "カートに1点"),
        })
        {
            await Get("language").SelectOptionAsync(language);
            await ShowsAsync("welcome", welcome);
            await ShowsAsync("number", number);
            await ShowsAsync("items", items);
            await Expect(Get("translated")).ToHaveAttributeAsync("dir", "ltr");
        }

        await Get("language").SelectOptionAsync("ar");
        await Expect(Get("translated")).ToHaveAttributeAsync("dir", "rtl");
        await Expect(Get("welcome")).ToHaveCSSAsync("direction", "rtl");
        await ShowsAsync("items", "عنصر واحد في السلة");
        await ClickAsync("more-items");
        await ShowsAsync("items", "عنصران في السلة");
    }

    [Test]
    [Scenario("single-page-app", "Move between views and check the address.")]
    [Scenario("single-page-app", "Use Back and Forward and check the view.")]
    [Scenario("single-page-app", "Open a view straight from its address.")]
    [Scenario("single-page-app", "Wait for the view that loads its data late.")]
    [Scenario("single-page-app", "Check that the document title changes.")]
    public async Task Views_follow_the_address()
    {
        async Task IsAtAsync(string view, string heading)
        {
            await Expect(Page).ToHaveURLAsync(new Regex($"\\?view={view}$"));
            await ShowsAsync("view-heading", heading);
            await Expect(Page).ToHaveTitleAsync($"{heading} | Single-page navigation");
        }

        await OpenAsync("single-page-app");
        await ShowsAsync("view-heading", "Home");
        await Page.EvaluateAsync("() => { window.samePage = true; }");
        await ClickAsync("view-team");
        await Expect(Get("view-spinner")).ToBeVisibleAsync();
        await Expect(Get("team-member")).ToHaveCountAsync(3);
        await IsAtAsync("team", "Team");
        await ClickAsync("view-contact");
        await IsAtAsync("contact", "Contact");
        await ClickAsync("view-lost");
        await IsAtAsync("lost", "Not found");
        await ClickAsync("view-home");
        await IsAtAsync("home", "Home");
        await Page.GoBackAsync();
        await Page.GoBackAsync();
        await IsAtAsync("contact", "Contact");
        await Page.GoForwardAsync();
        await IsAtAsync("lost", "Not found");
        (await Page.EvaluateAsync<bool>("() => window.samePage === true")).IsTrue("the page never loaded again");
        await OpenAsync("/practice/single-page-app?view=contact");
        await IsAtAsync("contact", "Contact");
    }

    [Test]
    [Scenario("page-errors", "Listen for page errors and check the message.")]
    [Scenario("page-errors", "Collect console warnings and errors.")]
    [Scenario("page-errors", "Catch an unhandled promise rejection.")]
    [Scenario("page-errors", "Find the request that returned 404.")]
    public async Task Trouble_is_noticed()
    {
        var (errors, console) = (new List<string>(), new List<string>());
        Page.PageError += (_, error) => errors.Add(error);
        Page.Console += (_, message) => console.Add($"{message.Type}: {message.Text}");
        await OpenAsync("page-errors");
        errors.IsEmpty("errors before anything was pressed");
        await ClickAsync("throw");
        await ShowsAsync("trouble-result", "An error was thrown.");
        await ClickAsync("reject");
        await ShowsAsync("trouble-result", "A promise was rejected.");
        await ClickAsync("log-error");
        await ShowsAsync("trouble-result", "An error was logged.");
        await ClickAsync("log-warning");
        await ShowsAsync("trouble-result", "A warning was logged.");
        var missing = await Page.RunAndWaitForResponseAsync(() => ClickAsync("missing"), response => response.Status == 404);
        new Uri(missing.Url).AbsolutePath.IsEqualTo("/assets/no-such-file.json");
        await ShowsAsync("trouble-result", "The server answered 404.");
        errors.HasCount(2, "page errors");
        errors[0].ContainsText("Practice error: the button broke");
        errors[1].ContainsText("Practice rejection: nobody caught this");
        console.ContainsAll(["error: Practice console error", "warning: Practice console warning"]);
    }
}
