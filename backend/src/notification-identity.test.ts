import crypto from "crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { notificationUserIdForMobile } from "./routes/notifications.js";

describe("notification mobile identity", () => {
  beforeEach(() => { process.env.ALCLEAN_NOTIFICATION_IDENTITY_SECRET = "test-secret"; });

  it("maps accepted Pakistani mobile formats to the same non-reversible identity", () => {
    const expected = crypto.createHmac("sha256", "test-secret").update("+923001234567").digest("hex");
    expect(notificationUserIdForMobile("03001234567")).toBe(expected);
    expect(notificationUserIdForMobile("923001234567")).toBe(expected);
    expect(notificationUserIdForMobile("+92 300 1234567")).toBe(expected);
    expect(expected).not.toContain("3001234567");
  });

  it("isolates Albizco identities without changing existing Alclean identities", () => {
    const alclean = notificationUserIdForMobile("03001234567", "alclean");
    const albizco = notificationUserIdForMobile("03001234567", "albizco");
    expect(albizco).toBe(
      crypto.createHmac("sha256", "test-secret").update("albizco:+923001234567").digest("hex"),
    );
    expect(albizco).not.toBe(alclean);
  });
});
