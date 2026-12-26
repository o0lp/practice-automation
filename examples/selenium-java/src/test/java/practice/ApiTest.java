package practice;

// lesson:api-test
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import io.restassured.http.ContentType;
import io.restassured.specification.RequestSpecification;
import java.util.*;
import org.junit.jupiter.api.*;

class ApiTest {
  static final String BASE_URL = System.getenv().getOrDefault("BASE_URL", "http://localhost:8787");

  final String sandbox = "test-" + UUID.randomUUID();

  RequestSpecification api() {
    return given().baseUri(BASE_URL).header("X-Sandbox-Id", sandbox).contentType(ContentType.JSON);
  }

  @Test
  @Tag("smoke")
  void aNewTodoCanBeReadBack() {
    String location = api().body(Map.of("title", "Learn API testing")).post("/api/todos")
        .then().statusCode(201).extract().header("Location");

    api().get(location).then().statusCode(200).body("title", equalTo("Learn API testing"));
  }

  @Test
  void aTodoWithoutATitleIsRefused() {
    api().body(Map.of("title", "")).post("/api/todos")
        .then().statusCode(422).body("errors[0].field", equalTo("title"));
  }
}
// end:api-test
