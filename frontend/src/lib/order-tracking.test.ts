import { describe, expect, it } from "vitest";
import { courierTrackingUrl, normalizeAccountOrder } from "./order-tracking";

describe("courier tracking normalization", () => {
  it("merges internal milestones with nested courier scans", () => {
    const order = normalizeAccountOrder({
      order_number: "123",
      total: 500,
      timeline: [{ label: "Order placed", timestamp: "2026-12-01T08:00:00Z" }],
      delivery: {
        courier: "Leopards",
        tracking_number: "KI123",
        tracking: {
          events: [
            { activity: "Arrived at hub", scan_time: "2026-12-02T08:00:00Z", city: "Lahore" },
            { activity: "Out for delivery", scan_time: "2026-12-03T08:00:00Z", city: "Karachi" },
          ],
        },
      },
    });

    expect(order.timeline?.map((event) => event.label)).toEqual([
      "Order placed",
      "Arrived at hub",
      "Out for delivery",
    ]);
    expect(order.timeline?.[1].location).toBe("Lahore");
  });

  it("recognizes supported courier tracking pages", () => {
    expect(courierTrackingUrl("Leopards Courier")).toContain("leopardscourier.com");
    expect(courierTrackingUrl("PostEx")).toContain("postex.pk");
    expect(courierTrackingUrl("Daewoo FastEx")).toContain("daewoo.com.pk");
  });
});
