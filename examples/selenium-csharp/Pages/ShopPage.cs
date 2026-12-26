using OpenQA.Selenium;
using OpenQA.Selenium.Support.UI;

namespace PracticeTests.Pages;

// lesson:component
public sealed class ShopPage(WebDriverWait wait)
{
    public ProductCard Product(string name) => new(wait.Until(d => d
        .FindElements(TestId.Is("product"))
        .FirstOrDefault(card => card.FindElement(TestId.Is("product-name")).Text == name))!);

    public void WaitForTotal(string total) =>
        wait.Until(d => d.FindElement(TestId.Is("total")).Text == total);

    public void WaitForCartCount(string count) =>
        wait.Until(d => d.FindElement(TestId.Is("cart-count")).Text == count);
}

/// <summary>One product in the list. Every search starts from its own card.</summary>
public sealed class ProductCard(IWebElement card)
{
    public void AddToCart() => card.FindElement(TestId.Is("add-to-cart")).Click();
}
// end:component
