using Microsoft.Playwright;

namespace PracticeTests.Pages;

// lesson:component
public sealed class ShopPage(IPage page)
{
    public ILocator CartCount => page.GetByTestId("cart-count");
    public ILocator Total => page.GetByTestId("total");

    public Task OpenAsync() => page.GotoAsync("/practice/shop");

    public ProductCard Product(string name) =>
        new(page.GetByTestId("product").Filter(new() { Has = page.GetByRole(AriaRole.Heading, new() { Name = name }) }));
}

/// <summary>One product in the list. Every locator starts from its own card.</summary>
public sealed class ProductCard(ILocator card)
{
    public ILocator Stock => card.GetByTestId("product-stock");

    public Task AddToCartAsync() => card.GetByTestId("add-to-cart").ClickAsync();
}
// end:component
