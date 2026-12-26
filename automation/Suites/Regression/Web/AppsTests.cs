using System.Text.RegularExpressions;
using PracticeAutomation.Suites.Pages;

namespace PracticeAutomation.Suites.Regression.Web;

/// <summary>The shop, bank, hotel, to-do list and task board. What the page says is compared with what the API kept.</summary>
[Category("Regression")]
public sealed class AppsTests : BrowserTest
{
    private ShopPage Shop => new(Page);

    private HotelPage Hotel => new(Page);

    [Test]
    [Scenario("shop", "Buy two products from start to finish.")]
    [Scenario("shop", "Check that stock goes down after an order.")]
    [Scenario("shop", "Pay with the card that is declined, then with one that works.")]
    public async Task Two_products_are_bought()
    {
        await OpenAsync("shop");
        await Expect(Shop.Product("Noise-Cancelling Headphones").Stock).ToHaveTextAsync("11 in stock");
        await Shop.Product("Noise-Cancelling Headphones").AddToCartAsync();
        await ShowsAsync("cart-count", "1");
        await Shop.Product("Ceramic Mug").AddToCartAsync();
        await ShowsAsync("cart-count", "2");
        var total = await TextAsync("total");
        await ClickAsync("checkout");
        await ClickAsync("place-order");
        await ShowsAsync("name-error", "Required.");
        await Shop.CheckOutAsync(Site.DeclinedCard);
        await ShowsAsync("order-error", "Your card was declined. Try another card.");
        await Shop.PayAsync(Site.GoodCard);
        await ShowsAsync("order-total", total);
        await Expect(Shop.Product("Noise-Cancelling Headphones").Stock).ToHaveTextAsync("10 in stock");
        await ShowsAsync("cart-count", "0");
        var id = await TextAsync("order-id");
        (await Api.GetAsync($"/api/orders/{id}")).Items("lines").HasCount(2, "products in the order");
    }

    [Test]
    [Scenario("shop", "Fill the cart through the API, then check out in the browser.")]
    [Scenario("shop", "Check the totals, with 8% tax and free shipping from $100.")]
    [Scenario("shop", "Apply SAVE10, FREESHIP and EXPIRED.")]
    public async Task Totals_and_coupons()
    {
        await Api.PostAsync("/api/cart/items", new { productId = 11, quantity = 2 });
        await OpenAsync("shop");
        async Task TotalsAsync(string subtotal, string discount, string shipping, string tax, string total)
        {
            await ShowsAsync("total", total);
            foreach (var (id, text) in new[] { ("subtotal", subtotal), ("discount", discount), ("shipping", shipping), ("tax", tax) })
            {
                await ShowsAsync(id, text);
            }
        }

        await TotalsAsync("$28.50", "$0.00", "$7.50", "$2.28", "$38.28");
        await Shop.ApplyCouponAsync("SAVE10");
        await TotalsAsync("$28.50", "−$2.85", "$7.50", "$2.05", "$35.20");
        await Shop.ApplyCouponAsync("FREESHIP");
        await TotalsAsync("$28.50", "$0.00", "$0.00", "$2.28", "$30.78");
        await Shop.ApplyCouponAsync("EXPIRED");
        await ShowsAsync("cart-error", "This coupon has expired.");
        await ShowsAsync("total", "$30.78");
        await Shop.CheckOutAsync(Site.GoodCard);
        await ShowsAsync("order-total", "$30.78");

        await Api.PostAsync("/api/cart/items", new { productId = 11, quantity = 8 });
        await OpenAsync("shop");
        await TotalsAsync("$114.00", "$0.00", "$0.00", "$9.12", "$123.12");
    }

    [Test]
    [Scenario("shop", "Try to add more than is in stock.")]
    public async Task The_cart_keeps_to_the_stock()
    {
        await OpenAsync("shop");
        await Expect(Shop.Product("Desk Planner").Stock).ToHaveTextAsync("Out of stock");
        await Expect(Shop.Product("Desk Planner").Add).ToBeDisabledAsync();
        await Shop.Product("Camping Lantern").AddToCartAsync();
        await ShowsAsync("cart-count", "1");
        await Shop.QuantityOf("Camping Lantern").FillAsync("2");
        await Shop.QuantityOf("Camping Lantern").BlurAsync();
        await ShowsAsync("cart-error", "Only 1 of Camping Lantern left.");
        await Expect(Shop.QuantityOf("Camping Lantern")).ToHaveValueAsync("1");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Remove Camping Lantern" }).ClickAsync();
        await Expect(Get("cart-empty")).ToBeVisibleAsync();
        await Expect(Get("checkout")).ToBeDisabledAsync();
    }

    [Test]
    public async Task Products_are_searched_filtered_and_sorted()
    {
        await OpenAsync("shop");
        await FillAsync("shop-search", "mug");
        await ShowsAsync("shop-status", "1 product");
        await FillAsync("shop-search", "");
        await ShowsAsync("shop-status", "24 products");
        await Get("shop-category").SelectOptionAsync("Home");
        await ShowsAsync("shop-status", "5 products");
        foreach (var (sort, query) in new[] { ("price-asc", "sort=price&order=asc"), ("price-desc", "sort=price&order=desc"), ("name-asc", "sort=name&order=asc") })
        {
            await Get("shop-sort").SelectOptionAsync(sort);
            var expected = (await Api.GetAsync($"/api/products?category=Home&{query}")).Items().Select(product => product.GetProperty("name").GetString()!);
            await Expect(Get("product-name")).ToHaveTextAsync(expected);
        }
    }

    [Test]
    [Scenario("bank", "Move $100 to savings and check both balances.")]
    [Scenario("bank", "Check that the newest balance matches the last transaction.")]
    [Scenario("bank", "Filter transactions by date.")]
    public async Task Money_moves_and_leaves_a_trace()
    {
        await OpenAsync("bank");
        await ShowsAsync("balance-CHK-1001", "$2,500.00");
        await FillAsync("amount", "100");
        await FillAsync("memo", "holiday");
        await ClickAsync("transfer");
        await ShowsAsync("transfer-result", "Moved $100.00 to Rainy Day Savings.");
        await ShowsAsync("balance-CHK-1001", "$2,400.00");
        await ShowsAsync("balance-SAV-2001", "$10,100.00");
        await Expect(Get("transaction-description").First).ToHaveTextAsync("Transfer to Rainy Day Savings: holiday");
        await Expect(Get("transaction-balance").First).ToHaveTextAsync("$2,400.00");

        await Get("from").SelectOptionAsync("SAV-2001");
        await Get("to").SelectOptionAsync("CHK-1001");
        await FillAsync("amount", "0.01");
        await ClickAsync("transfer");
        await ShowsAsync("balance-CHK-1001", "$2,400.01");

        await Get("account").SelectOptionAsync("SAV-2001");
        await Expect(Get("transaction-balance").First).ToHaveTextAsync("$10,099.99");
        await Get("account").SelectOptionAsync("CHK-1001");
        await FillAsync("since", "2026-01-03");
        await FillAsync("until", "2026-01-03");
        await Expect(Get("transaction")).ToHaveCountAsync(1);
        await ShowsAsync("transaction-date", "2026-01-03");
        await FillAsync("since", "2001-01-01");
        await FillAsync("until", "2001-01-02");
        await Expect(Get("no-transactions")).ToBeVisibleAsync();
    }

    [Test]
    [Scenario("bank", "Try to move more than you have.")]
    [Scenario("bank", "Try zero, a negative amount and three decimals.")]
    public async Task Refused_transfers()
    {
        await OpenAsync("bank");
        foreach (var amount in new[] { "", "0", "-5", "1.234", "lots" })
        {
            await FillAsync("amount", amount);
            await ClickAsync("transfer");
            await Expect(Get("amount-error")).Not.ToBeEmptyAsync();
        }

        await FillAsync("amount", "2500.01");
        await ClickAsync("transfer");
        await Expect(Get("transfer-error")).Not.ToBeEmptyAsync();
        await ShowsAsync("amount-error", "");
        await FillAsync("amount", "1");
        await Get("to").SelectOptionAsync("CHK-1001");
        await ClickAsync("transfer");
        await Expect(Get("to-error")).Not.ToBeEmptyAsync();
        await ShowsAsync("balance-CHK-1001", "$2,500.00");
    }

    [Test]
    [Scenario("hotel", "Book a room and find it in the list.")]
    [Scenario("hotel", "Search 10 to 14 June 2030 and check that the Harbour Double is taken.")]
    [Scenario("hotel", "Book the same room for nights that touch but don’t overlap.")]
    [Scenario("hotel", "Ask for more guests than the room sleeps.")]
    [Scenario("hotel", "Cancel a booking and check that the room is free again.")]
    public async Task Rooms_are_booked_and_freed()
    {
        await OpenAsync("hotel");
        await Hotel.SearchAsync("2030-06-14", "2030-06-10");
        await ShowsAsync("search-error", "Check-out must be after check-in.");
        await Hotel.SearchAsync("2030-06-10", "2030-06-14");
        await Expect(Hotel.Room("Harbour Double").GetByTestId("room-taken")).ToBeVisibleAsync();

        await Hotel.SearchAsync("2030-06-14", "2030-06-16");
        await Hotel.BookAsync("Harbour Double", "Ben", "ben@example.com", 3);
        await ShowsAsync("guests-error", "This room sleeps 2.");
        await FillAsync("guests", "2");
        await ClickAsync("book");
        await ShowsAsync("booking-result", "Booked for Ben. The total is $280.00.");
        var mine = Hotel.Bookings.Filter(new() { HasText = "Ben" });
        await Expect(mine.GetByTestId("booking-check-in")).ToHaveTextAsync("2030-06-14");
        await Expect(Hotel.Room("Harbour Double").GetByTestId("room-taken")).ToBeVisibleAsync();

        await mine.GetByTestId("cancel-booking").ClickAsync();
        await ShowsAsync("booking-result", "Cancelled the booking for Ben.");
        await Expect(mine).ToHaveCountAsync(0);
        await Expect(Hotel.Room("Harbour Double").GetByTestId("choose-room")).ToBeVisibleAsync();
    }

    private ILocator Todo(string title) => Get("todo").Filter(new() { HasText = title });

    [Test]
    [Scenario("todo-list", "Add an item and check that it is still there after a reload.")]
    [Scenario("todo-list", "Double-click an item to rename it.")]
    [Scenario("todo-list", "Finish an item and check the number left.")]
    [Scenario("todo-list", "Filter by finished and unfinished.")]
    [Scenario("todo-list", "Clear everything that is finished.")]
    [Scenario("todo-list", "Add an item through the API and check that it shows here.")]
    public async Task To_do_items_live_their_life()
    {
        await Api.PostAsync("/api/todos", new { title = "From the API" });
        await OpenAsync("todo-list");
        await Expect(Todo("From the API")).ToBeVisibleAsync();
        var left = (await Api.GetAsync("/api/todos?limit=100")).Items().Count(todo => todo.GetProperty("status").GetString() != "done");
        await FillAsync("new-title", "Water plants");
        await Get("new-priority").SelectOptionAsync("high");
        await ClickAsync("add");
        await ShowsAsync("left", $"{left + 1} items left");
        await Expect(Todo("Water plants").GetByTestId("todo-priority")).ToHaveTextAsync("high");
        await Page.ReloadAsync();
        await ReadyAsync(Page);
        await Expect(Todo("Water plants")).ToBeVisibleAsync();

        await Todo("Water plants").GetByTestId("todo-title").DblClickAsync();
        await FillAsync("rename", "Not this");
        await Get("rename").PressAsync("Escape");
        await Todo("Water plants").GetByTestId("todo-title").DblClickAsync();
        await FillAsync("rename", "Water the garden");
        await Get("rename").PressAsync("Enter");
        await Expect(Todo("Water the garden")).ToBeVisibleAsync();

        await Todo("Water the garden").GetByTestId("todo-done").ClickAsync();
        await ShowsAsync("left", $"{left} items left");
        await ClickAsync("filter-open");
        await Expect(Todo("Water the garden")).ToHaveCountAsync(0);
        await ClickAsync("filter-done");
        await Expect(Todo("Water the garden")).ToBeVisibleAsync();
        await ClickAsync("clear-done");
        await Expect(Get("nothing")).ToBeVisibleAsync();
        await ClickAsync("filter-all");
        await Expect(Get("todo")).ToHaveCountAsync(left);
        await Todo("From the API").GetByTestId("delete-todo").ClickAsync();
        await ShowsAsync("left", $"{left - 1} items left");
        (await Api.GetAsync("/api/todos?limit=100")).Items().HasCount(left - 1, "items the API kept");
    }

    [Test]
    [Scenario("task-board", "Drag a card to Done and check the column counts.")]
    [Scenario("task-board", "Move a card with its buttons instead.")]
    [Scenario("task-board", "Reload and check that the card stayed where you put it.")]
    [Scenario("task-board", "Check the card’s status through the API after a move.")]
    public async Task Cards_move_between_columns()
    {
        await Api.PostAsync("/api/todos", new { title = "Drag me" });
        await OpenAsync("task-board");
        var (todo, done) = (int.Parse(await TextAsync("count-todo")), int.Parse(await TextAsync("count-done")));
        var card = Get("task").Filter(new() { HasText = "Drag me" });
        var id = await card.GetAttributeAsync("data-id");
        await card.DragToAsync(Get("column-done"));
        await ShowsAsync("board-status", "Moved “Drag me” to Done.");
        await ShowsAsync("count-done", $"{done + 1}");
        await ShowsAsync("count-todo", $"{todo - 1}");
        (await Api.GetAsync($"/api/todos/{id}")).Text("status").IsEqualTo("done");
        await Page.ReloadAsync();
        await ReadyAsync(Page);
        await Expect(Get("column-done").GetByTestId("task").Filter(new() { HasText = "Drag me" })).ToBeVisibleAsync();

        await card.GetByTestId("move-left").ClickAsync();
        await Expect(Get("column-doing").GetByText("Drag me")).ToBeVisibleAsync();
        await card.GetByTestId("move-left").ClickAsync();
        await Expect(card.GetByRole(AriaRole.Button, new() { NameRegex = new Regex("can’t move further") })).ToBeDisabledAsync();
        await card.GetByTestId("move-right").ClickAsync();
        await ShowsAsync("board-status", "Moved “Drag me” to Doing.");
        (await Api.GetAsync($"/api/todos/{id}")).Text("status").IsEqualTo("doing");
    }
}
