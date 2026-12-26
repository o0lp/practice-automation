namespace PracticeAutomation.Suites.Pages;

/// <summary>The shop: products, cart and checkout.</summary>
public sealed class ShopPage(IPage page)
{
    /// <summary>What a customer types at the checkout, by test id.</summary>
    public static readonly IReadOnlyDictionary<string, string> Customer = new Dictionary<string, string>
    {
        ["name"] = "Ada Lovelace",
        ["email"] = "ada@example.com",
        ["address"] = "1 Engine Road",
        ["city"] = "London",
        ["postcode"] = "N1 1AA",
        ["country"] = "United Kingdom",
        ["card-expiry"] = "12/40",
        ["card-cvc"] = "123",
    };

    public ILocator Products => page.GetByTestId("product");

    public ILocator CartLines => page.GetByTestId("cart-line");

    public ProductCard Product(string name) => new(Products.Filter(new() { Has = page.GetByRole(AriaRole.Heading, new() { Name = name, Exact = true }) }));

    public ILocator QuantityOf(string name) => page.GetByRole(AriaRole.Spinbutton, new() { Name = $"Quantity of {name}" });

    public async Task ApplyCouponAsync(string code)
    {
        await page.GetByTestId("coupon").FillAsync(code);
        await page.GetByTestId("apply-coupon").ClickAsync();
    }

    /// <summary>Opens the checkout, fills it in and pays.</summary>
    public async Task CheckOutAsync(string card)
    {
        await page.GetByTestId("checkout").ClickAsync();
        foreach (var (field, value) in Customer)
        {
            await page.GetByTestId(field).FillAsync(value);
        }

        await PayAsync(card);
    }

    public async Task PayAsync(string card)
    {
        await page.GetByTestId("card-number").FillAsync(card);
        await page.GetByTestId("place-order").ClickAsync();
    }
}

/// <summary>One product in the list. Every locator starts from its own card.</summary>
public sealed class ProductCard(ILocator card)
{
    public ILocator Stock => card.GetByTestId("product-stock");

    public ILocator Add => card.GetByTestId("add-to-cart");

    public Task AddToCartAsync() => Add.ClickAsync();
}
