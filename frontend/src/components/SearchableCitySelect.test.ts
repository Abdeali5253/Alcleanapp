import { describe, expect, it } from "vitest";
import { findExactCity } from "./SearchableCitySelect";

describe("searchable city selection", () => {
  const cities = ["Karachi", "Karachi City", "Lahore"];

  it("accepts an exactly typed city without requiring a list tap", () => {
    expect(findExactCity(cities, "  karachi ")).toBe("Karachi");
  });

  it("does not accept a partial city as a delivery selection", () => {
    expect(findExactCity(cities, "Kara")).toBeUndefined();
  });
});
