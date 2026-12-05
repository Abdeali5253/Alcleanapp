import { describe, expect, it } from "vitest";
import { normalizeCourierEvents } from "./courier-tracking.js";

describe("courier scan normalization", () => {
  it("normalizes the Leopards Tracking Detail response", () => {
    const events = normalizeCourierEvents({
      packet_list: [{
        "Tracking Detail": [
          { Status: "Shipment picked", Activity_datetime: "2026-12-01 10:00:00" },
          { Status: "Delivered", Activity_datetime: "2026-12-03 16:20:00", Reciever_Name: "Ali" },
        ],
      }],
    }, "Leopards");

    expect(events.map((event) => event.label)).toEqual(["Shipment picked", "Delivered"]);
    expect(events[1].details).toContain("Received by Ali");
  });

  it("normalizes generic PostEx and Daewoo history fields", () => {
    const events = normalizeCourierEvents({
      data: {
        statusHistory: [
          { statusName: "Arrived at hub", created_at: "2026-12-02T10:00:00Z", city: "Lahore" },
        ],
      },
    }, "PostEx");

    expect(events[0]).toMatchObject({ label: "Arrived at hub", location: "Lahore", courier: "PostEx" });
  });

  it("normalizes Daewoo's hdTrackingDetail dateTime field", () => {
    const events = normalizeCourierEvents({
      BookingDetails: {
        hdTrackingDetail: [
          { barCode: "46464454", dateTime: "2026-12-05T12:30:00", status: "Arrived at destination" },
        ],
      },
    }, "Daewoo FastEx");

    expect(events[0]).toMatchObject({
      label: "Arrived at destination",
      timestamp: "2026-12-05T12:30:00",
      courier: "Daewoo FastEx",
    });
  });
});
