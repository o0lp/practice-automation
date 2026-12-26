using System.Text.RegularExpressions;

namespace PracticeAutomation.Suites.Support;

/// <summary>Compares JSON with the parts of JSON Schema that the site's API description uses.</summary>
public static class JsonContract
{
    private static readonly HashSet<string> Known =
    [
        "type", "properties", "required", "additionalProperties", "propertyNames", "items", "enum", "const", "anyOf", "$ref", "pattern",
        "minimum", "maximum", "exclusiveMinimum", "minLength", "maxLength", "description", "default", "format",
    ];

    public static IReadOnlyList<string> Differences(JsonElement value, JsonElement schema, JsonElement document) => [.. Check(value, schema, document, "$")];

    private static IEnumerable<string> Check(JsonElement value, JsonElement schema, JsonElement document, string at)
    {
        foreach (var keyword in schema.EnumerateObject().Where(keyword => !Known.Contains(keyword.Name)))
        {
            yield return $"{at}: this check does not know the keyword '{keyword.Name}'";
        }

        if (schema.TryGetProperty("$ref", out var reference))
        {
            var target = reference.GetString()!.TrimStart('#', '/').Split('/').Aggregate(document, (element, part) => element.GetProperty(part));
            foreach (var difference in Check(value, target, document, at))
            {
                yield return difference;
            }
        }

        if (schema.TryGetProperty("anyOf", out var options) && !options.EnumerateArray().Any(option => !Check(value, option, document, at).Any()))
        {
            yield return $"{at}: {Short(value)} fits none of the allowed shapes";
        }

        if (schema.TryGetProperty("type", out var type) && !(type.ValueKind == JsonValueKind.Array ? type.EnumerateArray().Any(option => HasType(value, option.GetString()!)) : HasType(value, type.GetString()!)))
        {
            yield return $"{at}: expected {type}, got {Short(value)}";
            yield break;
        }

        if (schema.TryGetProperty("enum", out var allowed) && !allowed.EnumerateArray().Any(option => JsonElement.DeepEquals(option, value)))
        {
            yield return $"{at}: {Short(value)} is not one of {allowed}";
        }

        if (schema.TryGetProperty("const", out var constant) && !JsonElement.DeepEquals(constant, value))
        {
            yield return $"{at}: expected {constant}, got {Short(value)}";
        }

        if (value.ValueKind == JsonValueKind.Number)
        {
            var number = value.GetDouble();
            if ((schema.TryGetProperty("minimum", out var minimum) && number < minimum.GetDouble())
                || (schema.TryGetProperty("maximum", out var maximum) && number > maximum.GetDouble())
                || (schema.TryGetProperty("exclusiveMinimum", out var above) && number <= above.GetDouble()))
            {
                yield return $"{at}: {number} is outside the allowed range";
            }
        }

        if (value.ValueKind == JsonValueKind.String)
        {
            var text = value.GetString()!;
            if ((schema.TryGetProperty("minLength", out var shortest) && text.Length < shortest.GetInt32())
                || (schema.TryGetProperty("maxLength", out var longest) && text.Length > longest.GetInt32())
                || (schema.TryGetProperty("pattern", out var pattern) && !Regex.IsMatch(text, pattern.GetString()!)))
            {
                yield return $"{at}: {Short(value)} breaks a rule for its length or pattern";
            }
        }

        if (value.ValueKind == JsonValueKind.Array && schema.TryGetProperty("items", out var items))
        {
            foreach (var difference in value.EnumerateArray().SelectMany((item, index) => Check(item, items, document, $"{at}[{index}]")))
            {
                yield return difference;
            }
        }

        if (value.ValueKind != JsonValueKind.Object)
        {
            yield break;
        }

        if (schema.TryGetProperty("required", out var required))
        {
            foreach (var name in required.EnumerateArray().Select(name => name.GetString()!).Where(name => !value.TryGetProperty(name, out _)))
            {
                yield return $"{at}.{name}: missing";
            }
        }

        var properties = schema.TryGetProperty("properties", out var described) ? described : default;
        var others = schema.TryGetProperty("additionalProperties", out var additional) ? additional : default;
        foreach (var property in value.EnumerateObject())
        {
            if (properties.ValueKind == JsonValueKind.Object && properties.TryGetProperty(property.Name, out var inner))
            {
                foreach (var difference in Check(property.Value, inner, document, $"{at}.{property.Name}"))
                {
                    yield return difference;
                }
            }
            else if (others.ValueKind == JsonValueKind.False)
            {
                yield return $"{at}.{property.Name}: not documented";
            }
            else if (others.ValueKind == JsonValueKind.Object)
            {
                foreach (var difference in Check(property.Value, others, document, $"{at}.{property.Name}"))
                {
                    yield return difference;
                }
            }
        }
    }

    private static bool HasType(JsonElement value, string type) => type switch
    {
        "object" => value.ValueKind == JsonValueKind.Object,
        "array" => value.ValueKind == JsonValueKind.Array,
        "string" => value.ValueKind == JsonValueKind.String,
        "boolean" => value.ValueKind is JsonValueKind.True or JsonValueKind.False,
        "null" => value.ValueKind == JsonValueKind.Null,
        "integer" => value.ValueKind == JsonValueKind.Number && value.GetDouble() % 1 == 0,
        "number" => value.ValueKind == JsonValueKind.Number,
        _ => false,
    };

    private static string Short(JsonElement value) => value.GetRawText() is { Length: > 80 } text ? text[..80] + "…" : value.GetRawText();
}
