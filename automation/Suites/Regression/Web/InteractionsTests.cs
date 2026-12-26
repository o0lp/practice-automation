namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>Dragging, the keyboard, the mouse and scrolling.</summary>
[Category("Regression")]
public sealed class InteractionsTests : BrowserTest
{
    /// <summary>Presses the mouse on an element and moves it by some pixels, in steps as a hand would.</summary>
    private async Task DragByAsync(ILocator element, float x, float y)
    {
        await element.ScrollIntoViewIfNeededAsync();
        var box = (await element.BoundingBoxAsync())!;
        var (left, top) = (box.X + box.Width / 2, box.Y + box.Height / 2);
        await Page.Mouse.MoveAsync(left, top);
        await Page.Mouse.DownAsync();
        await Page.Mouse.MoveAsync(left + x, top + y, new() { Steps = 8 });
        await Page.Mouse.UpAsync();
    }

    [Test]
    [Scenario("drag-and-drop", "Drag the parcel into the van.")]
    [Scenario("drag-and-drop", "Reorder the list so that Cherry is first.")]
    [Scenario("drag-and-drop", "Reorder with the keyboard instead.")]
    [Scenario("drag-and-drop", "Move the box by 100 pixels and check its position.")]
    [Scenario("drag-and-drop", "Make the panel wider and check its size.")]
    public async Task Things_are_dragged()
    {
        await OpenAsync("drag-and-drop");
        await Get("parcel").DragToAsync(Get("van"));
        await ShowsAsync("drop-result", "Loaded");
        await Expect(Get("van").GetByTestId("parcel")).ToBeVisibleAsync();

        ILocator Item(string name) => Get("sortable-item").Filter(new() { HasText = name });
        var (cherry, apple) = ((await Item("Cherry").BoundingBoxAsync())!, (await Item("Apple").BoundingBoxAsync())!);
        await DragByAsync(Item("Cherry"), 0, apple.Y - cherry.Y - 5);
        await ShowsAsync("order-result", "Cherry, Apple, Banana, Date");
        await Item("Date").PressAsync("Alt+ArrowUp");
        await ShowsAsync("order-result", "Cherry, Apple, Date, Banana");
        await Item("Cherry").PressAsync("Alt+ArrowDown");
        await ShowsAsync("order-result", "Apple, Cherry, Date, Banana");

        await DragByAsync(Get("movable"), 100, 50);
        await ShowsAsync("position", "100, 50");
        await DragByAsync(Get("movable"), -500, -500);
        await ShowsAsync("position", "0, 0");

        var before = (await TextAsync("size")).Split(" × ").Select(int.Parse).ToArray();
        await DragByAsync(Get("corner"), 60, 20);
        await ShowsAsync("size", $"{before[0] + 60} × {before[1] + 20}");
    }

    [Test]
    [Scenario("keyboard", "Press a key and check its name.")]
    [Scenario("keyboard", "Save with Ctrl+S or Command+S.")]
    [Scenario("keyboard", "Type or paste a six-digit code.")]
    public async Task Keys_shortcuts_and_a_code()
    {
        await OpenAsync("keyboard");
        foreach (var (press, shown) in new[] { ("Escape", "Escape"), ("Space", "Space"), ("Shift+A", "Shift+A"), ("Control+k", "Ctrl+k"), ("ArrowLeft", "ArrowLeft") })
        {
            await Get("key-input").PressAsync(press);
            await ShowsAsync("last-key", shown);
        }

        await Page.Keyboard.PressAsync("ControlOrMeta+s");
        await ShowsAsync("shortcut-result", "Saved.");
        await Get("key-input").BlurAsync();
        await Page.Keyboard.PressAsync("?");
        await ShowsAsync("shortcut-result", "Help is on its way.");

        await ClickAsync("otp-1");
        await Page.Keyboard.TypeAsync("246811");
        await ShowsAsync("otp-result", "The code is wrong.");
        await Get("otp-6").PressAsync("Backspace");
        await Get("otp-6").PressAsync("Backspace");
        await Expect(Get("otp-5")).ToBeFocusedAsync();
        using (await UseClipboardAsync())
        {
            await Page.EvaluateAsync("() => navigator.clipboard.writeText('246 810')");
            await Get("otp-1").PressAsync("ControlOrMeta+v");
        }

        await ShowsAsync("otp-result", "The code is right.");
        await Expect(Get("otp-6")).ToHaveValueAsync("0");
        for (var digit = 1; digit <= 6; digit++)
        {
            await FillAsync($"otp-{digit}", "246810"[digit - 1].ToString());
        }

        await ShowsAsync("otp-result", "The code is right.");
    }

    [Test]
    [Scenario("keyboard", "Tab through the fields and check the order.")]
    [Scenario("keyboard", "Check that Tab stays inside the trap until Escape.")]
    public async Task Focus_moves_in_order()
    {
        await OpenAsync("keyboard");
        await Get("focus-skipped").ClickAsync();
        await Get("focus-1").FocusAsync();
        await Page.Keyboard.PressAsync("Tab");
        await Expect(Get("focus-2")).ToBeFocusedAsync();
        await Page.Keyboard.PressAsync("Tab");
        await Expect(Get("trap-start")).ToBeFocusedAsync();
        await Page.Keyboard.PressAsync("Shift+Tab");
        await Page.Keyboard.PressAsync("Shift+Tab");
        await Expect(Get("focus-1")).ToBeFocusedAsync();

        await ClickAsync("trap-start");
        foreach (var (key, focused) in new[] { ("Tab", "trap-2"), ("Tab", "trap-1"), ("Shift+Tab", "trap-2") })
        {
            await Page.Keyboard.PressAsync(key);
            await Expect(Get(focused)).ToBeFocusedAsync();
        }

        await Page.Keyboard.PressAsync("Escape");
        await Expect(Get("trap")).ToBeHiddenAsync();
        await Expect(Get("trap-start")).ToBeFocusedAsync();
    }

    [Test]
    [Scenario("mouse-and-drawing", "Draw a line and check the number of points.")]
    [Scenario("mouse-and-drawing", "Clear the drawing.")]
    [Scenario("mouse-and-drawing", "Hover over a card and click the button it reveals.")]
    [Scenario("mouse-and-drawing", "Move to an exact position and check the coordinates.")]
    [Scenario("mouse-and-drawing", "Scroll the wheel over the zoom box.")]
    public async Task The_mouse_draws_hovers_and_zooms()
    {
        const string Ink = "pad => pad.getContext('2d').getImageData(0, 0, pad.width, pad.height).data.filter((value, index) => index % 4 === 3 && value > 0).length";
        await OpenAsync("mouse-and-drawing");
        (await Get("pad").EvaluateAsync<int>(Ink)).IsEqualTo(0, "drawn pixels at the start");
        await DragByAsync(Get("pad"), 60, 30);
        await ShowsAsync("points", "8 points");
        (await Get("pad").EvaluateAsync<int>(Ink)).IsGreaterThan(60, "drawn pixels");
        await ClickAsync("clear-pad");
        await ShowsAsync("points", "0 points");
        (await Get("pad").EvaluateAsync<int>(Ink)).IsEqualTo(0, "drawn pixels after clearing");

        await Expect(Get("hover-button")).ToBeHiddenAsync();
        await Get("hover-card").HoverAsync();
        await ClickAsync("hover-button");
        await ShowsAsync("hover-result", "You found it.");

        await Get("position-box").ScrollIntoViewIfNeededAsync();
        var box = (await Get("position-box").BoundingBoxAsync())!;
        await Page.Mouse.MoveAsync(box.X + 40, box.Y + 25);
        await ShowsAsync("coordinates", "40, 25");
        await Get("position-heading").HoverAsync();
        await ShowsAsync("coordinates", "Outside");

        await Get("zoom-box").HoverAsync();
        await Page.Mouse.WheelAsync(0, -100);
        await ShowsAsync("zoom", "110%");
        for (var turn = 0; turn < 8; turn++)
        {
            await Page.Mouse.WheelAsync(0, 100);
        }

        await ShowsAsync("zoom", "50%");
    }

    [Test]
    [Scenario("scrolling", "Scroll the box until its button is in view, then click it.")]
    [Scenario("scrolling", "Scroll sideways to the last card.")]
    [Scenario("scrolling", "Read to the end to enable the Agree button.")]
    [Scenario("scrolling", "Go to the bottom and use Back to top.")]
    public async Task Things_scroll_into_view()
    {
        await OpenAsync("scrolling");
        await Expect(Get("corner-button")).Not.ToBeInViewportAsync();
        await Get("corner-button").ScrollIntoViewIfNeededAsync();
        await Expect(Get("corner-button")).ToBeInViewportAsync();
        await ClickAsync("corner-button");
        await ShowsAsync("corner-result", "You found the corner.");

        await Expect(Get("strip-12")).Not.ToBeInViewportAsync();
        await Get("strip-12").ScrollIntoViewIfNeededAsync();
        await Expect(Get("strip-12")).ToBeInViewportAsync();
        await Expect(Get("strip-1")).Not.ToBeInViewportAsync();

        await Expect(Get("agree")).ToBeDisabledAsync();
        await Get("terms-text").HoverAsync();
        await Page.Mouse.WheelAsync(0, 5000);
        await ClickAsync("agree");
        await ShowsAsync("agree-result", "You agreed to nothing.");

        await Page.EvaluateAsync("() => scrollTo(0, document.body.scrollHeight)");
        await Expect(Get("to-top")).ToBeInViewportAsync();
        await Expect(Get("page-title")).Not.ToBeInViewportAsync();
        await ClickAsync("to-top");
        await Expect(Get("page-title")).ToBeInViewportAsync();
    }
}
