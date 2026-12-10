import { describe, expect, it } from "vitest";
import { findExactCity, uniqueDeliveryCities } from "./SearchableCitySelect";

describe("searchable city selection", () => {
  const cities = ["Karachi", "Karachi City", "Lahore"];

  it("accepts an exactly typed city without requiring a list tap", () => {
    expect(findExactCity(cities, "  karachi ")).toBe("Karachi");
  });

  it("does not accept a partial city as a delivery selection", () => {
    expect(findExactCity(cities, "Kara")).toBeUndefined();
  });

  it("shows one canonical Karachi delivery option", () => {
    expect(
      uniqueDeliveryCities([
        "Karachi",
        "Karachi Alhydri",
        "Karachi City",
        "Karachi Saddar",
        "Korangi Karachi",
        "New Town Karachi",
        "Lahore",
      ]),
    ).toEqual(["Karachi", "Lahore"]);
  });

  it("also removes exact duplicate city names", () => {
    expect(uniqueDeliveryCities(["Karachi", " karachi ", "Lahore", "LAHORE"])).toEqual([
      "Karachi",
      "Lahore",
    ]);
  });
});
