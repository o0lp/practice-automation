using System.Text.RegularExpressions;
using Waitr;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>Dialogs, windows, frames, menus and pop-ups.</summary>
[Category("Regression")]
public sealed class OverlaysTests : BrowserTest
{
    /// <summary>Does something that opens a browser dialog, answers it, and returns its kind and text.</summary>
    private async Task<string> AnswerAsync(Func<Task> action, Func<IDialog, Task> answer)
    {
        var seen = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        async void Handle(object? sender, IDialog dialog)
        {
            var text = $"{dialog.Type}: {dialog.Message}";
            await answer(dialog);
            seen.TrySetResult(text);
        }

        Page.Dialog += Handle;
        try
        {
            await action();
            return await seen.Task.WaitAsync(TimeSpan.FromSeconds(10));
        }
        finally
        {
            Page.Dialog -= Handle;
        }
    }

    [Test]
    [Scenario("js-dialogs", "Read an alert’s text and accept it.")]
    [Scenario("js-dialogs", "Accept and dismiss the confirm dialog.")]
    [Scenario("js-dialogs", "Type an answer in the prompt.")]
    [Scenario("js-dialogs", "Handle an alert that opens after two seconds.")]
    public async Task Browser_dialogs()
    {
        await OpenAsync("js-dialogs");
        foreach (var (button, answer, text, result) in new (string, Func<IDialog, Task>, string, string)[]
        {
            ("alert", dialog => dialog.AcceptAsync(), "alert: This is an alert.", "You closed the alert."),
            ("confirm", dialog => dialog.AcceptAsync(), "confirm: Do you want to continue?", "You chose OK."),
            ("confirm", dialog => dialog.DismissAsync(), "confirm: Do you want to continue?", "You chose Cancel."),
            ("prompt", dialog => dialog.AcceptAsync("Ada"), "prompt: What is your name?", "Hello, Ada."),
            ("prompt", dialog => dialog.DismissAsync(), "prompt: What is your name?", "You cancelled."),
            ("late-alert", dialog => dialog.AcceptAsync(), "alert: Sorry I’m late.", "You closed the late alert."),
        })
        {
            (await AnswerAsync(() => ClickAsync(button), answer)).IsEqualTo(text);
            await ShowsAsync("dialog-result", result);
        }
    }

    [Test]
    [Scenario("js-dialogs", "Try to leave with unsaved text and handle the warning.")]
    public async Task Leaving_with_unsaved_text()
    {
        await OpenAsync("js-dialogs");
        await FillAsync("draft", "Not saved yet");
        (await AnswerAsync(() => Get("leave").ClickAsync(), dialog => dialog.DismissAsync())).StartsWithText("beforeunload");
        await Expect(Page).ToHaveURLAsync(new Regex("/practice/js-dialogs$"));
        await Expect(Get("draft")).ToHaveValueAsync("Not saved yet");
        await ClickAsync("save-draft");
        await ClickAsync("leave");
        await Expect(Page).ToHaveURLAsync(new Regex("/guide$"));
    }

    [Test]
    [Scenario("modals", "Open the dialog and close it with the button, Escape and the backdrop.")]
    [Scenario("modals", "Check that focus returns to the button that opened it.")]
    [Scenario("modals", "Fill in the dialog and check that the page gets your answer.")]
    [Scenario("modals", "Open the second dialog from the first.")]
    public async Task Dialogs_in_the_page()
    {
        await OpenAsync("modals");
        foreach (var close in new Func<Task>[] { () => ClickAsync("modal-cancel"), () => Page.Keyboard.PressAsync("Escape"), () => Page.Mouse.ClickAsync(5, 5) })
        {
            await ClickAsync("open-modal");
            await Expect(Get("modal")).ToBeVisibleAsync();
            await close();
            await Expect(Get("modal")).ToBeHiddenAsync();
            await Expect(Get("open-modal")).ToBeFocusedAsync();
            await ShowsAsync("modal-result", "You closed the dialog.");
        }

        await ClickAsync("open-modal");
        await ClickAsync("modal-save");
        await Expect(Get("modal")).ToBeVisibleAsync();
        await FillAsync("nickname", "Ace");
        await ClickAsync("modal-save");
        await ShowsAsync("modal-result", "Hello, Ace.");

        await ClickAsync("open-outer");
        await ClickAsync("open-inner");
        await Expect(Get("inner")).ToBeVisibleAsync();
        await ClickAsync("close-inner");
        await Expect(Get("inner")).ToBeHiddenAsync();
        await Expect(Get("outer")).ToBeVisibleAsync();
        await ClickAsync("close-outer");
        await Expect(Get("outer")).ToBeHiddenAsync();
        await ClickAsync("open-panel");
        await ShowsAsync("panel-text", "This panel slides in.");
        await ClickAsync("close-panel");
        await Expect(Get("panel")).ToBeHiddenAsync();
    }

    [Test]
    [Scenario("modals", "Check a message before it goes away after three seconds.")]
    [Scenario("modals", "Close one of several messages.")]
    public async Task Messages_fade_or_stay()
    {
        await OpenAsync("modals");
        await ClickAsync("toast-error");
        await ClickAsync("toast-error");
        await ClickAsync("toast-success");
        var success = Get("toast").Filter(new() { HasText = "Your changes were saved." });
        await Expect(success).ToBeVisibleAsync();
        await Expect(Get("toast")).ToHaveCountAsync(3);
        await Get("close-toast").First.ClickAsync();
        await Expect(success).ToHaveCountAsync(0);
        await Expect(Get("toast")).ToHaveCountAsync(1);
        await Expect(Get("toast")).ToContainTextAsync("We couldn’t save your changes.");
    }

    [Test]
    [Scenario("windows-and-tabs", "Open a tab, check its title and come back.")]
    [Scenario("windows-and-tabs", "Open the small window and check its size.")]
    [Scenario("windows-and-tabs", "Send a message from the window to this page.")]
    [Scenario("windows-and-tabs", "Close the window and check that this page notices.")]
    [Scenario("windows-and-tabs", "Open two tabs at once and tell them apart.")]
    public async Task Tabs_and_windows()
    {
        await OpenAsync("windows-and-tabs");
        var tab = await Page.RunAndWaitForPopupAsync(() => ClickAsync("open-tab"));
        await Expect(tab).ToHaveTitleAsync("Child page: tab");
        await tab.CloseAsync();
        await Page.BringToFrontAsync();
        await Expect(Get("page-title")).ToBeVisibleAsync();

        var window = await Page.RunAndWaitForPopupAsync(() => ClickAsync("open-window"));
        await ReadyAsync(window);
        (await window.EvaluateAsync<int>("() => innerWidth")).IsEqualTo(420, "width of the window");
        (await window.EvaluateAsync<int>("() => innerHeight")).IsInRange(300, 360, "height of the window");
        await window.GetByTestId("child-text").FillAsync("hi there");
        await window.GetByTestId("child-send").ClickAsync();
        await ShowsAsync("window-result", "Message from window: hi there");
        await window.CloseAsync();
        await ShowsAsync("window-result", "The window was closed.");

        var two = new List<IPage>();
        Page.Popup += (_, page) => two.Add(page);
        await ClickAsync("open-two");
        var titles = await Wait.UntilValueAsync(_ => Task.WhenAll(two.ToArray().Select(page => page.TitleAsync())), titles => titles.Count(title => title.StartsWith("Child page: ", StringComparison.Ordinal)) == 2,
            TimeSpan.FromSeconds(10), TimeSpan.FromMilliseconds(100));
        titles.Order().SequenceEquals(["Child page: first", "Child page: second"]);
    }

    [Test]
    [Scenario("iframes", "Fill in the form inside a frame.")]
    [Scenario("iframes", "Reach the button in the inner frame.")]
    [Scenario("iframes", "Send a message from the frame to this page.")]
    [Scenario("iframes", "Wait for the late frame, then use it.")]
    [Scenario("iframes", "Go back to the main page after working in a frame.")]
    public async Task Frames()
    {
        await OpenAsync("iframes");
        async Task SendFromAsync(string frame, string text)
        {
            await Page.FrameLocator($"[data-testid={frame}]").GetByTestId("child-text").FillAsync(text);
            await Page.FrameLocator($"[data-testid={frame}]").GetByTestId("child-send").ClickAsync();
        }

        await SendFromAsync("simple-frame", "hello");
        await ShowsAsync("frame-result", "Message from frame: hello");
        await Expect(Page.FrameLocator("[data-testid=simple-frame]").GetByTestId("child-status")).ToHaveTextAsync("Sent.");
        var inner = Page.FrameLocator("[data-testid=outer-frame]").FrameLocator("[data-testid=inner-frame]");
        await inner.GetByTestId("inner-button").ClickAsync();
        await Expect(inner.GetByTestId("inner-status")).ToHaveTextAsync("You reached the inner frame.");
        await ClickAsync("load-frame");
        await SendFromAsync("late-frame", "late but here");
        await ShowsAsync("frame-result", "Message from late: late but here");
    }

    [Test]
    [Scenario("menus-and-tooltips", "Hover through the menu to reach Running shoes.")]
    [Scenario("menus-and-tooltips", "Open the menu with the keyboard.")]
    [Scenario("menus-and-tooltips", "Right-click the file and choose Rename.")]
    [Scenario("menus-and-tooltips", "Check that a click elsewhere closes the menu.")]
    [Scenario("menus-and-tooltips", "Read a tooltip on hover and on focus.")]
    public async Task Menus_and_tips()
    {
        await OpenAsync("menus-and-tooltips");
        await Get("menu-clothes").HoverAsync();
        await Get("menu-shoes").HoverAsync();
        await ClickAsync("menu-running");
        await ShowsAsync("menu-result", "You chose Running shoes.");
        await Get("tooltips-heading").HoverAsync();
        await Get("menu-running").BlurAsync();
        await Expect(Get("menu-coats")).ToBeHiddenAsync();
        await Get("menu-clothes").PressAsync("Tab");
        await Expect(Get("menu-coats")).ToBeFocusedAsync();
        await Page.Keyboard.PressAsync("Enter");
        await ShowsAsync("menu-result", "You chose Coats.");

        var file = Get("file");
        foreach (var name in new[] { "rename", "copy" })
        {
            await file.ClickAsync(new() { Button = MouseButton.Right });
            await IsOffAsync("context-delete");
            await ClickAsync($"context-{name}");
            await Expect(Get("context-menu")).ToBeHiddenAsync();
        }

        await ShowsAsync("context-result", "You chose Copy.");
        await file.ClickAsync(new() { Button = MouseButton.Right });
        await Expect(Get("context-rename")).ToBeFocusedAsync();
        await ClickAsync("page-title");
        await Expect(Get("context-menu")).ToBeHiddenAsync();

        await Expect(Get("tip-text")).ToBeHiddenAsync();
        await Get("tip-button").HoverAsync();
        await ShowsAsync("tip-text", "Saves the list as a CSV file");
        await Expect(Get("tip-text")).ToBeVisibleAsync();
        await Get("page-title").HoverAsync();
        await Expect(Get("tip-text")).ToBeHiddenAsync();
        await Get("file").PressAsync("Tab");
        await Expect(Get("tip-button")).ToBeFocusedAsync();
        await Expect(Get("tip-text")).ToBeVisibleAsync();
        await ClickAsync("tip-button");
        await Expect(Get("native-tip")).ToHaveAttributeAsync("title", "Application programming interface");
    }

    [Test]
    [Scenario("popups", "Accept or refuse cookies before you use the page.")]
    [Scenario("popups", "Check that your cookie choice is remembered.")]
    [Scenario("popups", "Deal with an offer that may or may not appear.")]
    [Scenario("popups", "Clear cookies and check that the notice comes back.")]
    public async Task Pop_ups_that_get_in_the_way()
    {
        await OpenAsync("/practice/popups?offer=never");
        await ClickAsync("accept-cookies");
        await ClickAsync("main-action");
        await ShowsAsync("main-result", "Nothing stood in your way.");
        await OpenAsync("/practice/popups?offer=never");
        await ShowsAsync("cookie-choice", "accepted");
        await Expect(Get("cookie-notice")).ToBeHiddenAsync();

        await Context.ClearCookiesAsync(new() { Name = "cookie-choice" });
        await OpenAsync("/practice/popups?offer=always");
        await Expect(Get("cookie-notice")).ToBeVisibleAsync();
        await Expect(Get("offer")).ToBeVisibleAsync();
        await ClickAsync("close-offer");
        await ClickAsync("reject-cookies");
        await ShowsAsync("cookie-choice", "refused");

        // Without a choice in the address nobody knows whether the offer comes, so Playwright closes it whenever it does.
        await Page.AddLocatorHandlerAsync(Get("offer"), offer => offer.GetByTestId("close-offer").ClickAsync());
        await OpenAsync("popups");
        await ClickAsync("main-action");
        await ShowsAsync("main-result", "Nothing stood in your way.");
    }
}
