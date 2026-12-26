using System.Globalization;
using System.Text.RegularExpressions;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>Buttons, fields, lists, pickers, tabs and links.</summary>
[Category("Regression")]
public sealed class ElementsTests : BrowserTest
{
    [Test]
    [Scenario("text-inputs", "Type into each field and check the echoed value.")]
    public async Task Each_field_echoes_its_value()
    {
        await OpenAsync("text-inputs");
        foreach (var (id, label, value) in new[]
        {
            ("full-name", "Full name", "Zoë O’Neil"), ("email", "Email", "zoe@example.com"), ("phone", "Phone", "+1 555 0100"),
            ("website", "Website", "https://example.com"), ("quantity", "Quantity, 1 to 10", "7"), ("search", "Search", "tea & cake"),
        })
        {
            await FillAsync(id, value);
            await ShowsAsync("echo", $"{label}: {value}");
        }
    }

    [Test]
    [Scenario("text-inputs", "Clear a field that already has text.")]
    [Scenario("text-inputs", "Check that the read-only and disabled fields refuse input.")]
    [Scenario("text-inputs", "Check that the short field stops at 10 characters.")]
    public async Task Fields_keep_to_their_rules()
    {
        await OpenAsync("text-inputs");
        await Expect(Get("prefilled")).ToHaveValueAsync("Replace me");
        await Get("prefilled").ClearAsync();
        await Expect(Get("prefilled")).ToHaveValueAsync("");

        await Expect(Get("readonly")).Not.ToBeEditableAsync();
        await Get("readonly").PressSequentiallyAsync("x");
        await Expect(Get("readonly")).ToHaveValueAsync("You can’t change this");
        await IsOffAsync("disabled");

        await Get("short").PressSequentiallyAsync("123456789012");
        await Expect(Get("short")).ToHaveValueAsync("1234567890");
        await Get("masked").PressSequentiallyAsync("555a123b4567");
        await Expect(Get("masked")).ToHaveValueAsync("(555) 123-4567");
        await FillAsync("city", "Lima");
        (await Page.Locator("#cities option").AllTextContentsAsync()).SequenceEquals(["Lagos", "Lima", "Lisbon", "London"]);
    }

    [Test]
    [Scenario("text-inputs", "Reveal the password and check that the field type changes.")]
    [Scenario("text-inputs", "Edit the rich text area, which is not an input element.")]
    public async Task Password_and_longer_text()
    {
        await OpenAsync("text-inputs");
        await FillAsync("password", "secret");
        await Expect(Get("password")).ToHaveAttributeAsync("type", "password");
        await ClickAsync("reveal");
        await Expect(Get("password")).ToHaveAttributeAsync("type", "text");
        await Expect(Get("password")).ToHaveValueAsync("secret");
        await Expect(Get("reveal")).ToHaveAttributeAsync("aria-pressed", "true");

        await FillAsync("message", new string('x', 150));
        await ShowsAsync("count", "150 of 200 characters");
        await FillAsync("editable", "Edited by a test");
        await ShowsAsync("editable", "Edited by a test");
    }

    [Test]
    [Scenario("checkboxes-and-radios", "Check and uncheck a box and assert its state.")]
    [Scenario("checkboxes-and-radios", "Check one topping and assert that the parent is indeterminate.")]
    [Scenario("checkboxes-and-radios", "Use the parent to check and clear every topping.")]
    public async Task Toppings_follow_their_parent()
    {
        await OpenAsync("checkboxes-and-radios");
        await Get("olive").UncheckAsync();
        await Expect(Get("olive")).Not.ToBeCheckedAsync();
        await ShowsAsync("toppings-result", "No toppings");
        await Get("mushroom").CheckAsync();
        await Expect(Get("mushroom")).ToBeCheckedAsync();
        await Expect(Get("all-toppings")).ToBeCheckedAsync(new() { Indeterminate = true });

        await Get("pepper").CheckAsync();
        await Get("all-toppings").CheckAsync();
        await ShowsAsync("toppings-result", "Mushroom, Olive, Pepper");
        await Get("all-toppings").UncheckAsync();
        await ShowsAsync("toppings-result", "No toppings");
        await IsOffAsync("truffle");
        await Expect(Get("truffle")).Not.ToBeCheckedAsync();
    }

    [Test]
    [Scenario("checkboxes-and-radios", "Check that choosing one radio button clears the other.")]
    [Scenario("checkboxes-and-radios", "Turn the switch on with the keyboard.")]
    public async Task Radio_buttons_and_the_switch()
    {
        await OpenAsync("checkboxes-and-radios");
        await Expect(Get("standard")).ToBeCheckedAsync();
        await Get("express").CheckAsync();
        await Expect(Get("standard")).Not.ToBeCheckedAsync();
        await ShowsAsync("speed-result", "Express");
        await Get("standard").CheckAsync();
        await ShowsAsync("speed-result", "Standard");
        await IsOffAsync("drone");

        var toggle = Page.GetByRole(AriaRole.Switch, new() { Name = "Email updates" });
        await toggle.PressAsync("Space");
        await Expect(toggle).ToBeCheckedAsync();
        await ShowsAsync("switch-result", "Updates are on.");
        await toggle.PressAsync("Enter");
        await ShowsAsync("switch-result", "Updates are off.");
    }

    [Test]
    [Scenario("dropdowns", "Select by label, by value and by position.")]
    [Scenario("dropdowns", "Check that a disabled option can’t be chosen.")]
    [Scenario("dropdowns", "Select several languages at once.")]
    [Scenario("dropdowns", "Pick a country and check that the city list changes.")]
    public async Task Native_lists()
    {
        await OpenAsync("dropdowns");
        await Get("fruit").SelectOptionAsync(new SelectOptionValue { Label = "Lemon" });
        await ShowsAsync("fruit-result", "You chose Lemon.");
        await Get("fruit").SelectOptionAsync(new SelectOptionValue { Value = "orange" });
        await ShowsAsync("fruit-result", "You chose Orange.");
        await Get("fruit").SelectOptionAsync(new SelectOptionValue { Index = 3 });
        await ShowsAsync("fruit-result", "You chose Blueberry.");
        await Expect(Get("fruit").Locator("[value=cloudberry]")).ToBeDisabledAsync();
        await Assert.CatchAsync<TimeoutException>(() => Get("fruit").SelectOptionAsync("cloudberry", new() { Timeout = 500 }));
        await Expect(Get("fruit")).ToHaveValueAsync("blueberry");

        await Get("languages").SelectOptionAsync(["C#", "Python"]);
        await ShowsAsync("languages-result", "C#, Python");

        await IsOffAsync("town");
        await Get("country").SelectOptionAsync("Japan");
        (await Get("town").Locator("option").AllTextContentsAsync()).SequenceEquals(["Choose a city", "Kyoto", "Osaka", "Tokyo"]);
        await Get("town").SelectOptionAsync("Osaka");
        await ShowsAsync("town-result", "Osaka, Japan");
        await Get("country").SelectOptionAsync("Kenya");
        (await Get("town").Locator("option").AllTextContentsAsync()).ContainsValue("Nairobi").DoesNotContainValue("Osaka");
    }

    [Test]
    [Scenario("dropdowns", "Filter the custom list and choose with the arrow keys and Enter.")]
    public async Task The_custom_list_filters_and_takes_keys()
    {
        await OpenAsync("dropdowns");
        await Get("colour").PressSequentiallyAsync("bl");
        await Expect(Get("colour-list").GetByRole(AriaRole.Option)).ToHaveTextAsync(["Black", "Blue"]);
        await Get("colour").PressAsync("ArrowDown");
        await Expect(Get("colour-option-Blue")).ToHaveAttributeAsync("aria-selected", "true");
        await Get("colour").PressAsync("Enter");
        await ShowsAsync("colour-result", "You chose Blue.");
        await Expect(Get("colour-list")).ToBeHiddenAsync();
        await FillAsync("colour", "zzz");
        await ShowsAsync("colour-no-match", "No colours match");
        await Get("colour").PressAsync("Escape");
        await Expect(Get("colour")).ToHaveAttributeAsync("aria-expanded", "false");
        await FillAsync("colour", "Te");
        await ClickAsync("colour-option-Teal");
        await Expect(Get("colour")).ToHaveValueAsync("Teal");
    }

    [Test]
    [Scenario("buttons", "Trigger each kind of click and check the message.")]
    [Scenario("buttons", "Hold the long-press button for a second.")]
    public async Task Each_kind_of_click()
    {
        await OpenAsync("buttons");
        await ClickAsync("click");
        await ShowsAsync("click-result", "You clicked.");
        await Get("double-click").DblClickAsync();
        await ShowsAsync("click-result", "You double-clicked.");
        await Get("right-click").ClickAsync(new() { Button = MouseButton.Right });
        await ShowsAsync("click-result", "You right-clicked.");

        await ClickAsync("long-press");
        await ShowsAsync("click-result", "You right-clicked.");
        await Get("long-press").ClickAsync(new() { Delay = 1200 });
        await ShowsAsync("click-result", "You held the button.");
    }

    [Test]
    [Scenario("buttons", "Click the button that only becomes enabled after two seconds.")]
    [Scenario("buttons", "Click the button that is covered for a moment.")]
    [Scenario("buttons", "Check that a double submit is counted once.")]
    public async Task Buttons_that_make_you_wait()
    {
        await OpenAsync("buttons");
        await Expect(Get("enabled-later")).ToBeDisabledAsync();
        await ClickAsync("start-enable");
        await ClickAsync("enabled-later");
        await ShowsAsync("enabled-result", "You waited and clicked.");

        await ClickAsync("start-cover");
        await Expect(Get("cover")).ToBeVisibleAsync();
        await ClickAsync("covered");
        await ShowsAsync("covered-result", "You reached the button.");
        await Expect(Get("cover")).ToBeHiddenAsync();

        await Get("submit-once").DblClickAsync();
        await ShowsAsync("submit-result", "Orders placed: 1");
        await Expect(Get("submit-once")).ToBeEnabledAsync();
        await ShowsAsync("submit-result", "Orders placed: 1");
    }

    [Test]
    [Scenario("links", "Follow a link that opens a new tab and check its title.")]
    [Scenario("links", "Jump to a section and check that it is in view.")]
    [Scenario("links", "Find the image that did not load.")]
    [Scenario("links", "Scroll to the lazy image and check that it loads.")]
    public async Task Tabs_sections_and_images()
    {
        await OpenAsync("links");
        const string Loaded = "image => image.complete && image.naturalWidth > 0";
        await Expect(Get("good-image")).ToHaveJSPropertyAsync("complete", true);
        (await Get("good-image").EvaluateAsync<bool>(Loaded)).IsTrue("the logo loaded");
        await Expect(Get("broken-image")).ToHaveJSPropertyAsync("complete", true);
        (await Get("broken-image").EvaluateAsync<bool>(Loaded)).IsFalse("the broken image loaded");

        var tab = await Page.RunAndWaitForPopupAsync(() => ClickAsync("new-tab"));
        await Expect(tab).ToHaveTitleAsync(new Regex("^Guide"));
        await tab.CloseAsync();

        await ClickAsync("anchor");
        await Expect(Get("far-heading")).ToBeInViewportAsync();
        await Expect(Page).ToHaveURLAsync(new Regex("#far-section$"));
        await Get("lazy-image").ScrollIntoViewIfNeededAsync();
        await Expect(Get("lazy-image")).Not.ToHaveJSPropertyAsync("naturalWidth", 0);
    }

    [Test]
    [Scenario("links", "Check every link on the page for a status below 400, and find the broken one.")]
    public async Task Only_the_two_bad_links_are_broken()
    {
        await OpenAsync("links");
        var broken = new List<string>();
        foreach (var link in await Get("links-list").GetByRole(AriaRole.Link).AllAsync())
        {
            var address = await link.EvaluateAsync<string>("a => a.href");
            var reply = await Context.APIRequest.GetAsync(address);
            if (reply.Status >= 400)
            {
                broken.Add($"{await link.GetAttributeAsync("data-testid")} {reply.Status}");
            }
        }

        broken.SequenceEquals(["broken 404", "server-error 500"]);
        (await DownloadAsync("download")).Name.IsEqualTo("notes.txt");
    }

    [Test]
    [Scenario("sliders-and-steppers", "Set the slider to 75 with the keyboard and with the mouse.")]
    [Scenario("sliders-and-steppers", "Drag the custom slider to a value.")]
    public async Task Sliders()
    {
        await OpenAsync("sliders-and-steppers");
        for (var press = 0; press < 5; press++)
        {
            await Get("volume").PressAsync("ArrowRight");
        }

        await ShowsAsync("volume-result", "75");
        await FillAsync("volume", "0");
        var box = (await Get("volume").BoundingBoxAsync())!;
        // The thumb is 16 pixels wide, and its centre moves over the width that is left.
        await Page.Mouse.ClickAsync(box.X + 8 + (box.Width - 16) * 0.75f, box.Y + box.Height / 2);
        await ShowsAsync("volume-result", "75");

        await Get("handle").ScrollIntoViewIfNeededAsync();
        var track = (await Get("track").BoundingBoxAsync())!;
        await Get("handle").HoverAsync();
        await Page.Mouse.DownAsync();
        await Page.Mouse.MoveAsync(track.X + track.Width * 0.75f, track.Y, new() { Steps = 5 });
        await Page.Mouse.UpAsync();
        await ShowsAsync("temperature", "25 °C");
        await Get("handle").PressAsync("End");
        await Get("handle").PressAsync("ArrowUp");
        await ShowsAsync("temperature", "30 °C");
        await Get("handle").PressAsync("Home");
        await ShowsAsync("temperature", "10 °C");
    }

    [Test]
    [Scenario("sliders-and-steppers", "Step past the limits and check that the value stops.")]
    [Scenario("sliders-and-steppers", "Pick a colour and check the swatch.")]
    [Scenario("sliders-and-steppers", "Rate four stars.")]
    [Scenario("sliders-and-steppers", "Read the value of the progress bar and the meter.")]
    public async Task Stepper_colour_rating_and_meters()
    {
        await OpenAsync("sliders-and-steppers");
        await Expect(Get("fewer")).ToBeDisabledAsync();
        for (var guests = 2; guests <= 5; guests++)
        {
            await ClickAsync("more");
            await ShowsAsync("guests", guests.ToString(CultureInfo.InvariantCulture));
        }

        await Expect(Get("more")).ToBeDisabledAsync();
        await ClickAsync("fewer");
        await ShowsAsync("guests", "4");

        await FillAsync("paint", "#ff0000");
        await ShowsAsync("paint-result", "#ff0000");
        await Expect(Get("swatch")).ToHaveCSSAsync("background-color", "rgb(255, 0, 0)");

        foreach (var stars in new[] { 1, 2, 3, 5, 4 })
        {
            await Get($"star-{stars}").CheckAsync();
            await ShowsAsync("rating-result", $"{stars} out of 5");
        }

        await Expect(Get("progress")).ToHaveJSPropertyAsync("value", 40);
        await Expect(Get("meter")).ToHaveJSPropertyAsync("value", 72);
    }

    [Test]
    [Scenario("date-pickers", "Fill the native date, time and month fields.")]
    [Scenario("date-pickers", "Choose a date range and check the number of nights.")]
    public async Task Native_dates()
    {
        await OpenAsync("date-pickers");
        foreach (var (id, value, shown) in new[]
        {
            ("date", "1990-02-28", "Birthday: 1990-02-28"), ("time", "06:45", "Alarm: 06:45"),
            ("datetime", "2030-01-02T09:30", "Meeting: 2030-01-02T09:30"), ("month", "2031-12", "Card expiry month: 2031-12"),
        })
        {
            await FillAsync(id, value);
            await Get(id).BlurAsync();
            await ShowsAsync("native-result", shown);
        }

        await FillAsync("check-in", "2028-02-28");
        await ShowsAsync("nights", "Choose both dates.");
        foreach (var (date, nights) in new[] { ("2028-03-01", "2 nights"), ("2028-02-29", "1 night"), ("2028-02-28", "Check-out must be after check-in.") })
        {
            await FillAsync("check-out", date);
            await ShowsAsync("nights", nights);
        }
    }

    [Test]
    [Scenario("date-pickers", "Open the calendar, move two months ahead and pick the 15th.")]
    [Scenario("date-pickers", "Check that weekends can’t be picked.")]
    [Scenario("date-pickers", "Close the calendar with Escape.")]
    public async Task The_calendar()
    {
        // With a fixed clock, the 15th two months ahead is always a Friday.
        await Page.Clock.SetFixedTimeAsync(new DateTime(2030, 1, 31, 12, 0, 0, DateTimeKind.Utc));
        await OpenAsync("date-pickers");
        await ClickAsync("open-calendar");
        await ShowsAsync("calendar-title", "January 2030");
        await ClickAsync("previous-month");
        await ShowsAsync("calendar-title", "December 2029");
        for (var month = 0; month < 3; month++)
        {
            await ClickAsync("next-month");
        }

        await ShowsAsync("calendar-title", "March 2030");
        await Expect(Get("day")).ToHaveCountAsync(31);
        var weekend = Get("days").Locator("button:disabled");
        (await weekend.EvaluateAllAsync<string[]>("days => days.map(day => day.getAttribute('aria-label'))"))
            .HasCount(10, "weekend days in March 2030")
            .AllSatisfy(label => label.StartsWith("Saturday", StringComparison.Ordinal) || label.StartsWith("Sunday", StringComparison.Ordinal), "only weekend days");

        await Page.Keyboard.PressAsync("Escape");
        await Expect(Get("calendar")).ToBeHiddenAsync();
        await ClickAsync("open-calendar");
        await Page.Locator("[data-date='2030-03-15']").ClickAsync();
        await Expect(Get("delivery")).ToHaveValueAsync("2030-03-15");
        await Expect(Get("calendar")).ToBeHiddenAsync();
        await Expect(Get("open-calendar")).ToBeFocusedAsync();
        await Get("delivery").PressSequentiallyAsync("x");
        await Expect(Get("delivery")).ToHaveValueAsync("2030-03-15");
    }

    [Test]
    [Scenario("accordions-and-tabs", "Open a question and check that its answer is visible.")]
    [Scenario("accordions-and-tabs", "Check that opening one question closes the other.")]
    [Scenario("accordions-and-tabs", "Switch tabs with the mouse and with the arrow keys.")]
    [Scenario("accordions-and-tabs", "Check that hidden text is in the page but not visible.")]
    public async Task Questions_and_tabs()
    {
        await OpenAsync("accordions-and-tabs");
        await Expect(Get("faq-returns-answer")).ToBeHiddenAsync();
        (await Get("faq-returns-answer").TextContentAsync()).IsEqualTo("Yes, within 30 days.", "hidden answer");
        foreach (var question in new[] { "returns", "shipping", "gifts" })
        {
            await ClickAsync($"faq-{question}-summary");
            await Expect(Get($"faq-{question}-answer")).ToBeVisibleAsync();
            await Expect(Get("questions-section").Locator("details[open]")).ToHaveCountAsync(1);
        }

        await ClickAsync("tab-size");
        await Expect(Get("panel-size")).ToBeVisibleAsync();
        await Expect(Get("panel-description")).ToBeHiddenAsync();
        await Get("tab-size").PressAsync("ArrowRight");
        await Expect(Get("tab-care")).ToBeFocusedAsync();
        await Expect(Get("panel-care")).ToBeVisibleAsync();
        await Get("tab-care").PressAsync("ArrowRight");
        await Expect(Get("tab-description")).ToHaveAttributeAsync("aria-selected", "true");
        await Get("tab-description").PressAsync("ArrowLeft");
        await Expect(Get("panel-care")).ToBeVisibleAsync();
    }
}
