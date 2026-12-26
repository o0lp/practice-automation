package practice;

// lesson:api-test
import static org.junit.jupiter.api.Assertions.*;

import com.google.gson.JsonParser;
import com.microsoft.playwright.options.RequestOptions;
import java.util.Map;
import org.junit.jupiter.api.*;

class ApiTest extends PracticeTest {
  @Test
  @Tag("smoke")
  void aNewTodoCanBeReadBack() {
    var created = api.post("/api/todos", RequestOptions.create().setData(Map.of("title", "Learn API testing")));
    assertEquals(201, created.status());

    var read = api.get(created.headers().get("location"));
    var todo = JsonParser.parseString(read.text()).getAsJsonObject();
    assertEquals("Learn API testing", todo.get("title").getAsString());
  }

  @Test
  void aTodoWithoutATitleIsRefused() {
    var response = api.post("/api/todos", RequestOptions.create().setData(Map.of("title", "")));

    assertEquals(422, response.status());
    assertTrue(response.text().contains("\"field\":\"title\""));
  }
}
// end:api-test
