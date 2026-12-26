using Fetchly;
using Fetchly.Extensions;

namespace PracticeAutomation.Suites.Regression.Api;

/// <summary>The rules behind the shop, the bank and the hotel.</summary>
[Category("Regression")]
public sealed class AppTests : PracticeTest
{
    private const int Mug = 11;
    private const int Headphones = 8;
    private const int Planner = 17;
    private const int Lantern = 24;

    private static object Order(string card = Site.GoodCard, string name = "Ada", string expiry = "12/40") => new
    {
        customer = new { name, email = "ada@example.com", address = "1 Road", city = "Lima", postcode = "15001", country = "Peru" },
        card = new { number = card, expiry, cvc = "123" },
    };

    private Task<Reply> AddAsync(int productId, int quantity = 1, int expect = 201) => Api.PostAsync("/api/cart/items", new { productId, quantity }, expect);

    private static Action<ServiceRequest> Key(string key) => request => request.WithHeader("Idempotency-Key", key);

    [Test]
    public async Task A_cart_adds_up()
    {
        var cart = await AddAsync(Mug, 2);
        cart.Number("subtotal").IsEqualTo(28.50m);
        cart.Number("shipping").IsEqualTo(7.50m);
        cart.Number("tax").IsEqualTo(2.28m);
        cart.Number("total").IsEqualTo(38.28m);
        cart.Text("count").IsEqualTo("2");

        (await Api.PatchAsync($"/api/cart/items/{Mug}", new { quantity = 7 })).Number("shipping").IsEqualTo(7.50m, "shipping just below $100");
        (await Api.PatchAsync($"/api/cart/items/{Mug}", new { quantity = 8 })).Number("shipping").IsEqualTo(0m, "shipping from $100");
        (await Api.DeleteAsync($"/api/cart/items/{Mug}", 200)).Items().IsEmpty();
        await AddAsync(Mug);
        await Api.DeleteAsync("/api/cart");
        (await Api.GetAsync("/api/cart")).Number("total").IsEqualTo(0m);
    }

    [Test]
    public async Task A_cart_refuses_what_is_not_there()
    {
        await AddAsync(999, 1, 404);
        (await AddAsync(Planner, 1, 409)).Detail.IsEqualTo("Desk Planner is out of stock.");
        await AddAsync(Lantern);
        (await AddAsync(Lantern, 1, 409)).Detail.IsEqualTo("Only 1 of Camping Lantern left.");
        await Api.PatchAsync($"/api/cart/items/{Lantern}", new { quantity = 2 }, 409);
        await Api.PatchAsync($"/api/cart/items/{Mug}", new { quantity = 2 }, 404);
        await Api.DeleteAsync($"/api/cart/items/{Mug}", 404);
        (await AddAsync(Mug, 0, 422)).FieldErrors.SequenceEquals(["quantity: Must be at least 1."]);
        (await AddAsync(Mug, 100, 422)).FieldErrors.SequenceEquals(["quantity: Must be at most 99."]);
    }

    [Test]
    public async Task Coupons_change_the_total()
    {
        await AddAsync(Mug, 2);
        var saved = await Api.PostAsync("/api/cart/coupon", new { code = "save10" }, 200);
        saved.Number("discount").IsEqualTo(2.85m);
        saved.Number("total").IsEqualTo(35.20m);
        (await Api.PostAsync("/api/cart/coupon", new { code = "FREESHIP" }, 200)).Number("total").IsEqualTo(30.78m);
        (await Api.PostAsync("/api/cart/coupon", new { code = "EXPIRED" }, 422)).FieldErrors.SequenceEquals(["code: This coupon has expired."]);
        (await Api.PostAsync("/api/cart/coupon", new { code = "NOPE" }, 422)).FieldErrors.SequenceEquals(["code: This coupon does not exist."]);
        (await Api.GetAsync("/api/cart")).Text("coupon").IsEqualTo("FREESHIP", "coupon after two refused ones");
    }

    [Test]
    public async Task An_order_takes_stock_and_a_cancelled_one_gives_it_back()
    {
        await Api.PostAsync("/api/orders", Order(), 409);
        await AddAsync(Headphones, 2);
        (await Api.PostAsync("/api/orders", Order(Site.DeclinedCard), 402)).Detail.IsEqualTo("Your card was declined. Try another card.");
        (await Api.GetAsync($"/api/products/{Headphones}")).Text("stock").IsEqualTo("11", "stock after a declined card");

        var order = await Api.PostAsync("/api/orders", Order());
        var address = order.Header("location")!;
        order.Number("total").IsEqualTo(537.84m);
        order.Text("cardLast4").IsEqualTo("4242");
        order.Body.DoesNotContainText(Site.GoodCard, "order without the full card number");
        (await Api.GetAsync($"/api/products/{Headphones}")).Text("stock").IsEqualTo("9");
        (await Api.GetAsync("/api/cart")).Text("count").IsEqualTo("0");
        (await Api.GetAsync(address)).Body.IsJsonEquivalentTo(order.Body);

        (await Api.PostAsync($"{address}/cancel", null, 200)).Text("status").IsEqualTo("cancelled");
        (await Api.GetAsync($"/api/products/{Headphones}")).Text("stock").IsEqualTo("11");
        await Api.PostAsync($"{address}/cancel", null, 409);
        (await Api.GetAsync("/api/orders")).Items().HasCount(1);
        await Api.GetAsync("/api/orders/999999", 404);
        await Api.PostAsync("/api/orders/999999/cancel", null, 404);
    }

    [Test]
    public async Task The_same_key_never_orders_twice()
    {
        await AddAsync(Mug);
        var first = await Api.PostAsync("/api/orders", Order(), with: Key("k1"));
        var again = await Api.PostAsync("/api/orders", Order(), 200, Key("k1"));
        again.Text("id").IsEqualTo(first.Text("id"));
        again.Header("idempotent-replayed").IsEqualTo("true");
        (await Api.PostAsync("/api/orders", Order(name: "Someone else"), 409, Key("k1"))).Text("title").IsEqualTo("Key already used");
        (await Api.GetAsync("/api/orders")).Items().HasCount(1);
    }

    [TestCase("4111111111111111", "12/40", "card.number: Use one of the practice card numbers.")]
    [TestCase(Site.GoodCard, "13/40", "card.expiry: Use the format MM/YY.")]
    [TestCase(Site.GoodCard, "01/20", "card.expiry: This card has expired.")]
    public async Task A_bad_card_names_its_field(string card, string expiry, string error)
    {
        await AddAsync(Mug);
        (await Api.PostAsync("/api/orders", Order(card, expiry: expiry), 422)).FieldErrors.SequenceEquals([error]);
    }

    [Test]
    public async Task A_transfer_changes_both_balances_and_both_histories()
    {
        var moved = await Api.PostAsync("/api/transfers", new { from = "CHK-1001", to = "SAV-2001", amount = 100.25, memo = "rainy day" });
        moved.Number("from.balance").IsEqualTo(2399.75m);
        moved.Number("to.balance").IsEqualTo(10100.25m);
        var history = await Api.GetAsync("/api/accounts/CHK-1001/transactions");
        history.Text("items.0.description").IsEqualTo("Transfer to Rainy Day Savings: rainy day");
        history.Number("items.0.amount").IsEqualTo(-100.25m);
        (await Api.GetAsync("/api/accounts/SAV-2001/transactions")).Number("items.0.balanceAfter").IsEqualTo(10100.25m);
        (await Api.GetAsync("/api/accounts/CHK-1001/transactions?from=2026-01-03&to=2026-01-03")).Items().HasCount(1, "transactions on 3 January");
        await Api.GetAsync("/api/accounts/NOPE/transactions", 404);
    }

    [TestCase("CHK-1001", "SAV-2001", 2500, 201)]
    [TestCase("CHK-1001", "SAV-2001", 2500.01, 409)]
    [TestCase("CRD-3001", "SAV-2001", 4659.25, 201)]
    [TestCase("CRD-3001", "SAV-2001", 4659.26, 409)]
    [TestCase("CHK-1001", "NOPE", 1, 404)]
    [TestCase("CHK-1001", "CHK-1001", 1, 422)]
    [TestCase("CHK-1001", "SAV-2001", 0, 422)]
    [TestCase("CHK-1001", "SAV-2001", -5, 422)]
    [TestCase("CHK-1001", "SAV-2001", 1.234, 422)]
    public async Task A_transfer_keeps_to_its_limits(string from, string to, double amount, int status)
    {
        await Api.PostAsync("/api/transfers", new { from, to, amount }, status);
        var total = (await Api.GetAsync("/api/accounts")).Items().Sum(account => account.GetProperty("balance").GetDecimal());
        total.IsEqualTo(12159.25m, "money in all accounts together");
    }

    private static object Stay(string checkIn, string checkOut, int guests = 2, int roomId = 2) => new { roomId, guest = "Ben", email = "ben@example.com", checkIn, checkOut, guests };

    [Test]
    public async Task Stays_may_touch_but_not_overlap()
    {
        await Api.PostAsync("/api/bookings", Stay("2030-06-13", "2030-06-15"), 409);
        var booked = await Api.PostAsync("/api/bookings", Stay("2030-06-14", "2030-06-15"));
        booked.Number("total").IsEqualTo(140m);
        var rooms = await Api.GetAsync("/api/rooms?checkIn=2030-06-10&checkOut=2030-06-11");
        rooms.Items().Single(room => room.GetProperty("id").GetInt32() == 2).GetProperty("available").GetBoolean().IsFalse("the Harbour Double is free");
        rooms.Items().Count(room => room.GetProperty("available").GetBoolean()).IsEqualTo(2, "free rooms");
    }

    [Test]
    public async Task A_booking_can_be_read_moved_and_cancelled()
    {
        var address = (await Api.PostAsync("/api/bookings", Stay("2031-01-01", "2031-01-03"))).Header("location")!;
        (await Api.GetAsync(address)).Text("guest").IsEqualTo("Ben");
        (await Api.PutAsync(address, Stay("2031-01-02", "2031-01-05"))).Number("total").IsEqualTo(420m);
        await Api.PutAsync(address, Stay("2030-06-10", "2030-06-11"), 409);
        await Api.PutAsync(address, Stay("2031-01-02", "2031-01-05", 3), 422);
        await Api.DeleteAsync(address);
        await Api.GetAsync(address, 404);
        await Api.PutAsync(address, Stay("2031-01-02", "2031-01-05"), 404);
        await Api.DeleteAsync(address, 404);
        (await Api.GetAsync("/api/bookings")).Items().HasCount(1);
    }

    [TestCase("2030-07-02", "2030-07-02", 2, 2, "checkOut: Check-out must be after check-in.")]
    [TestCase("2030-07-01", "2030-08-01", 2, 2, "checkOut: Stay at most 30 nights.")]
    [TestCase("2030-07-01", "2030-07-02", 3, 2, "guests: This room sleeps 2.")]
    [TestCase("2030-07-01", "2030-07-02", 1, 9, "roomId: Choose a room from the list.")]
    public async Task A_bad_booking_names_its_field(string checkIn, string checkOut, int guests, int roomId, string error) =>
        (await Api.PostAsync("/api/bookings", Stay(checkIn, checkOut, guests, roomId), 422)).FieldErrors.SequenceEquals([error]);
}
