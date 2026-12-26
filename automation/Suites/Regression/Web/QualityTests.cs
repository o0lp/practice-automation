using System.Diagnostics;
using System.Text.RegularExpressions;
using Deque.AxeCore.Commons;
using Deque.AxeCore.Playwright;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>Accessibility, appearance, speed and the calculator with planted bugs.</summary>
[Category("Regression")]
public sealed class QualityTests : BrowserTest
{
    [Test]
    [Scenario("accessibility", "Scan the good form and expect no faults.")]
    [Scenario("accessibility", "Scan the bad form and find as many of the eight as you can.")]
    [Scenario("accessibility", "List which faults a scanner misses.")]
    public async Task A_scanner_finds_five_of_the_eight_faults()
    {
        await OpenAsync("accessibility");
        (await Get("good-form").RunAxe()).Violations.Select(fault => fault.Id).IsEmpty("faults in the good form");

        var faults = (await Get("bad-form").RunAxe()).Violations;
        faults.Select(fault => fault.Id).ContainsAll(["image-alt", "select-name", "color-contrast", "link-name", "aria-hidden-focus"]);
        var touched = string.Join('\n', faults.SelectMany(fault => fault.Nodes).Select((AxeResultNode node) => node.Html));
        foreach (var missed in new[] { "bad-heading", "bad-name", "bad-send" })
        {
            touched.DoesNotContainText($"data-testid=\"{missed}\"", $"{missed} is a fault that the scanner misses");
        }

        await ClickAsync("faults-summary");
        await Expect(Get("faults-item")).ToHaveCountAsync(8);
    }

    [Test]
    [Scenario("accessibility", "Complete the good form with the keyboard alone.")]
    public async Task The_good_form_works_with_the_keyboard()
    {
        await OpenAsync("accessibility");
        await Get("good-name").FocusAsync();
        await Page.Keyboard.TypeAsync("Ada");
        await Page.Keyboard.PressAsync("Tab");
        await Expect(Get("good-topic")).ToBeFocusedAsync();
        await Page.Keyboard.PressAsync("D");
        await Page.Keyboard.PressAsync("Tab");
        await Expect(Get("send-message")).ToBeFocusedAsync();
        await Page.Keyboard.PressAsync("Enter");
        await Expect(Get("good-name")).ToHaveValueAsync("Ada");
        await Expect(Get("good-topic")).ToHaveValueAsync("Delivery");

        // The bad form works with a mouse, but the keyboard goes past its Send button.
        await FillAsync("bad-name", "Ada");
        await Get("bad-topic").SelectOptionAsync("Delivery");
        await ClickAsync("bad-send");
        await ClickAsync("bad-close");
        await Get("bad-topic").FocusAsync();
        await Page.Keyboard.PressAsync("Tab");
        await Expect(Get("bad-form-empty-link")).ToBeFocusedAsync();
    }

    /// <summary>
    /// Counts the pixels of two pictures that differ enough to see. Drawing the same thing twice can move a colour by one step
    /// out of 255, so that much is not a change.
    /// </summary>
    private static async Task<int> ChangedPixelsAsync(IPage canvas, string first, string second) => await canvas.EvaluateAsync<int>("""
        async (pictures) => {
          const [a, b] = await Promise.all(pictures.map(async (picture) => {
            const image = new Image();
            image.src = `data:image/png;base64,${picture}`;
            await image.decode();
            const pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
            pen.drawImage(image, 0, 0);
            return pen.getImageData(0, 0, image.width, image.height);
          }));
          if (a.width !== b.width || a.height !== b.height) return a.width * a.height;
          let changed = 0;
          for (let at = 0; at < a.data.length; at += 4) if ([0, 1, 2].some((part) => Math.abs(a.data[at + part] - b.data[at + part]) > 8)) changed++;
          return changed;
        }
        """, new[] { first, second });

    [Test]
    [Scenario("visual-changes", "Take a picture of the original and use it as the baseline.")]
    [Scenario("visual-changes", "Compare each version and check which ones your tool catches.")]
    [Scenario("visual-changes", "Mask the clock, which changes every second.")]
    [Scenario("visual-changes", "Compare the card in light and dark themes.")]
    public async Task Pictures_show_every_change()
    {
        await OpenAsync("visual-changes");
        // The baseline is taken in the same run, so fonts and graphics of the machine make no difference.
        // Playwright's own mask is as wide as the time it covers, and that changes. Hiding the clock leaves nothing to compare.
        async Task<string> PictureAsync() => Convert.ToBase64String(await Get("product-card").ScreenshotAsync(new() { Style = "[data-testid=clock] { visibility: hidden }", Animations = ScreenshotAnimations.Disabled }));
        var canvas = await Context.NewPageAsync();
        await Page.BringToFrontAsync();
        var baseline = await PictureAsync();
        async Task<int> ChangedAsync() => await ChangedPixelsAsync(canvas, baseline, await PictureAsync());
        var time = await TextAsync("clock");
        await Expect(Get("clock")).Not.ToHaveTextAsync(time);
        (await ChangedAsync()).IsEqualTo(0, "changed pixels while the hidden clock ticks");

        foreach (var version in new[] { "shifted", "colour", "text", "missing", "font" })
        {
            await Get("version").SelectOptionAsync(version);
            (await ChangedAsync()).IsGreaterThan(0, $"changed pixels in the version '{version}'");
        }

        await Get("version").SelectOptionAsync("original");
        (await ChangedAsync()).IsEqualTo(0, "changed pixels in the original");
        await ClickAsync("theme-toggle");
        (await ChangedAsync()).IsGreaterThan(1000, "changed pixels in the dark theme");
        await ClickAsync("buy");
        await OpenAsync("/practice/visual-changes?version=text");
        await ShowsAsync("product-card-heading", "Trail Bottie");
    }

    [Test]
    [Scenario("performance", "Measure how long the page freezes.")]
    [Scenario("performance", "Measure the layout shift when the banner arrives.")]
    [Scenario("performance", "Add 5,000 elements and time your locators.")]
    [Scenario("performance", "Set a budget for the slow request and check it.")]
    public async Task Speed_is_measured()
    {
        await OpenAsync("performance");
        await Page.EvaluateAsync("""
            () => {
              window.longest = 0; window.shifted = 0;
              new PerformanceObserver((list) => { for (const task of list.getEntries()) window.longest = Math.max(window.longest, task.duration); }).observe({ type: 'longtask' });
              new PerformanceObserver((list) => { for (const shift of list.getEntries()) window.shifted += shift.value; }).observe({ type: 'layout-shift' });
            }
            """);
        await ClickAsync("freeze");
        await Expect(Get("freeze-result")).ToHaveTextAsync(new Regex(@"^Frozen for 1\d{3} ms\.$"));
        (await Page.WaitForFunctionAsync("() => window.longest >= 1000 && window.longest")).IsNotNull("a task of a second or more");

        await ClickAsync("shift");
        await ShowsAsync("shift-result", "The banner is here.");
        await Expect(Get("banner")).ToBeVisibleAsync();
        await Page.WaitForFunctionAsync("() => window.shifted > 0");

        await ClickAsync("add-many");
        await Expect(Get("many-item")).ToHaveCountAsync(5000);
        var clock = Stopwatch.StartNew();
        await Expect(Page.GetByText("Element 4321", new() { Exact = true })).ToHaveCountAsync(1);
        clock.Elapsed.IsLessThan(TimeSpan.FromSeconds(3), "time to find one of 5,000 elements");

        await ClickAsync("slow-request");
        await Expect(Get("slow-result")).ToHaveTextAsync(new Regex(@"^Took \d+ ms\.$"));
        int.Parse(Regex.Match(await TextAsync("slow-result"), @"\d+").Value).IsInRange(1000, 3000, "milliseconds for the slow request");
    }

    /// <summary>The five rules on both sides of their limits: age, tickets, code, right answer, and the wrong answer that a planted bug gives.</summary>
    private static readonly (int Age, int Count, string Code, string Right, string? Planted)[] Rules =
    [
        (12, 1, "", "$10.00", null), (13, 1, "", "$20.00", "$10"), (64, 1, "", "$20.00", null), (65, 1, "", "$15.00", null),
        (30, 9, "", "$180.00", null), (30, 10, "", "$180.00", "$200"), (30, 11, "", "$198.00", null),
        (30, 0, "", "Order 1 to 50 tickets.", "$0"), (30, 1, "", "$20.00", null), (30, 50, "", "$900.00", null), (30, 51, "", "Order 1 to 50 tickets.", null),
        (30, 1, "WELCOME", "$15.00", null), (30, 1, "welcome", "$15.00", "$20"), (30, 1, "OTHER", "$20.00", null),
        (65, 11, "", "$148.50", "$148.5"),
        (-1, 1, "", "Enter an age from 0 to 120.", null), (0, 1, "WELCOME", "$5.00", null), (120, 1, "", "$15.00", null), (121, 1, "", "Enter an age from 0 to 120.", null),
    ];

    [Test]
    [Scenario("bug-hunt", "Write a test for each rule and see which fail.")]
    [Scenario("bug-hunt", "Test both sides of every boundary.")]
    [Scenario("bug-hunt", "Switch to the fixed version and check that every test passes.")]
    [Scenario("bug-hunt", "Compare the bugs you found with the list.")]
    public async Task The_calculator_has_exactly_the_five_planted_bugs()
    {
        await OpenAsync("bug-hunt");
        async Task<string> PriceAsync(int age, int count, string code)
        {
            await FillAsync("age", $"{age}");
            await FillAsync("count", $"{count}");
            await FillAsync("promo", code);
            await ClickAsync("calculate");
            return await TextAsync("total");
        }

        // The total never shows its second decimal in the version with bugs. One case stands for that bug, so the others compare numbers.
        static string Loose(string total) => total.StartsWith('$') ? $"${decimal.Parse(total[1..], System.Globalization.CultureInfo.InvariantCulture):0.##}" : total;
        foreach (var (age, count, code, right, planted) in Rules)
        {
            (await PriceAsync(age, count, code)).IsEqualTo(planted ?? Loose(right), $"with bugs: age {age}, {count} tickets, code '{code}'");
        }

        await Get("fixed").CheckAsync();
        foreach (var (age, count, code, right, _) in Rules)
        {
            (await PriceAsync(age, count, code)).IsEqualTo(right, $"fixed: age {age}, {count} tickets, code '{code}'");
        }

        await ClickAsync("bugs-summary");
        await Expect(Get("bugs-item")).ToHaveCountAsync(Rules.Count(rule => rule.Planted is not null));
    }
}
