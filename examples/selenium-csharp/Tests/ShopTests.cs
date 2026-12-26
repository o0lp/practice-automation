using System.Net.Http.Json;
using PracticeTests.Pages;

namespace PracticeTests.Tests;

public sealed class ShopTests : PracticeTest
{
    [Test, Category("Smoke")]
    public void A_product_can_be_added_to_the_cart()
    {
        Open("/practice/shop");
        var shop = new ShopPage(Driver, Wait);
        shop.Product("Ceramic Mug").AddToCart();
        shop.WaitForCartCount("1");
    }

    // lesson:setup-data
    [Test]
    public async Task Tax_and_shipping_are_added_to_the_total()
    {
        // The API fills the cart, so this test is only about the total.
        using var added = await Api.PostAsJsonAsync("/api/cart/items", new { productId = 11, quantity = 2 });
        added.EnsureSuccessStatusCode();

        Open("/practice/shop");

        // 2 mugs at $14.25, plus 8% tax and $7.50 shipping.
        Assert.That(new ShopPage(Driver, Wait).Total, Is.EqualTo("$38.28"));
    }
    // end:setup-data
}
