namespace PracticeAutomation.Suites.Pages;

/// <summary>The hotel: search, booking form and list of bookings.</summary>
public sealed class HotelPage(IPage page)
{
    public ILocator Bookings => page.GetByTestId("booking");

    public ILocator Room(string name) => page.GetByTestId("room").Filter(new() { HasText = name });

    public async Task SearchAsync(string checkIn, string checkOut)
    {
        await page.GetByTestId("check-in").FillAsync(checkIn);
        await page.GetByTestId("check-out").FillAsync(checkOut);
        await page.GetByTestId("search").ClickAsync();
    }

    public async Task BookAsync(string room, string guest, string email, int guests)
    {
        await Room(room).GetByTestId("choose-room").ClickAsync();
        await page.GetByTestId("guest").FillAsync(guest);
        await page.GetByTestId("email").FillAsync(email);
        await page.GetByTestId("guests").FillAsync(guests.ToString());
        await page.GetByTestId("book").ClickAsync();
    }
}
