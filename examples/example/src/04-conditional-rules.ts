import * as d from "dynz";

async function runExample() {
  const schema = d.object({
    country: d.options(["US", "CA", "UK", "NL"]),
    postalCode: d
      .string()
      // Different validation per country
      .when(d.eq(d.ref("country"), "US"), (s) => s.pattern("[0-9]{5}(-[0-9]{4})?"))
      .when(d.eq(d.ref("country"), "CA"), (s) => s.pattern("[A-Z][0-9][A-Z] ?[0-9][A-Z][0-9]"))
      .when(d.eq(d.ref("country"), "NL"), (s) => s.pattern("[1-9][0-9]{3} ?[A-Z]{2}"))
      .custom("postalCodeCheck", {
        country: d.ref("country"),
      }),
  });

  const result = await d.validate(
    schema,
    undefined,
    {
      country: "NL",
      postalCode: "1234B", // US = 12345  // CA = K1A0B1
    },
    {
      customRules: {
        postalCodeCheck: validatePostalCode,
      },
    }
  );

  console.log("result: ", result);
}

async function validatePostalCode({ value }: d.SchemaWithValue<d.Schema>, params: Record<string, unknown>) {
  console.log("running custom rule: validatePostalCode");

  if (value === "1234AB" && params.country === "NL") {
    return false;
  }

  return true;
}

runExample();
