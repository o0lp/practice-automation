using PracticeTests.Pages;

namespace PracticeTests.Tests;

public sealed class ShopTests : PracticeTest
{
    [Test, Category("Smoke")]
    public async Task A_product_can_be_added_to_the_cart()
    {
        var shop = new ShopPage(Page);
        await shop.OpenAsync();
        await shop.Product("Ceramic Mug").AddToCartAsync();
        await Expect(shop.CartCount).ToHaveTextAsync("1");
    }

    // lesson:setup-data
    [Test]
    public async Task Tax_and_shipping_are_added_to_the_total()
    {
        // The API fills the cart, so this test is only about the total.
        var added = await Api.PostAsync("/api/cart/items", new() { DataObject = new { productId = 11, quantity = 2 } });
        await Expect(added).ToBeOKAsync();

        var shop = new ShopPage(Page);
        await shop.OpenAsync();

        // 2 mugs at $14.25, plus 8% tax and $7.50 shipping.
        await Expect(shop.Total).ToHaveTextAsync("$38.28");
    }
    // end:setup-data
}
