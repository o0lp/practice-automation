using PracticeAutomation.Suites.Pages;

namespace PracticeAutomation.Suites.Smoke;

/// <summary>The few journeys that must work before anything else is worth testing.</summary>
[Category("Smoke")]
public sealed class Journeys : BrowserTest
{
    [Test]
    public async Task A_customer_signs_in()
    {
        await OpenAsync("login");
        await SignInAsync("standard");
        await ShowsAsync("user-name", "Sam Standard");
    }

    [Test]
    public async Task A_customer_buys_a_product()
    {
        var shop = new ShopPage(Page);
        await OpenAsync("shop");
        await shop.Product("Ceramic Mug").AddToCartAsync();
        await ShowsAsync("cart-count", "1");
        await shop.CheckOutAsync(Site.GoodCard);
        await ShowsAsync("order-total", "$22.89");
        (await Api.GetAsync("/api/orders")).Items().HasCount(1, "orders");
    }

    [Test]
    public async Task Money_moves_between_accounts()
    {
        await OpenAsync("bank");
        await FillAsync("amount", "100");
        await ClickAsync("transfer");
        await ShowsAsync("balance-CHK-1001", "$2,400.00");
        await ShowsAsync("balance-SAV-2001", "$10,100.00");
    }

    [Test]
    public async Task A_guest_books_a_room()
    {
        var hotel = new HotelPage(Page);
        await OpenAsync("hotel");
        await hotel.SearchAsync("2031-03-01", "2031-03-03");
        await hotel.BookAsync("Garden Single", "Ada", "ada@example.com", 1);
        await ShowsAsync("booking-result", "Booked for Ada. The total is $160.00.");
    }

    [Test]
    public async Task Data_from_the_api_shows_in_the_browser()
    {
        await Api.PostAsync("/api/todos", new { title = "Added by the API" });
        await OpenAsync("todo-list");
        await Expect(Get("todo").Filter(new() { HasText = "Added by the API" })).ToBeVisibleAsync();
    }
}
