import type { AccountOrder } from "../types/storefront";

type TimelineEvent = NonNullable<AccountOrder["timeline"]>[number];

function firstText(...values: unknown[]): string | undefined {
  const value = values.find((entry) => typeof entry === "string" && entry.trim());
  return typeof value === "string" ? value.trim() : undefined;
}

function eventFromRaw(raw: unknown): TimelineEvent | null {
  if (typeof raw === "string") return { label: raw, completed: true };
  if (!raw || typeof raw !== "object") return null;
  const event = raw as Record<string, any>;
  const status = firstText(event.status, event.state, event.code, event.status_code);
  const label = firstText(
    event.label,
    event.status_label,
    event.activity,
    event.event,
    event.title,
    event.description,
    event.message,
    status,
  );
  if (!label) return null;
  const details = firstText(event.details, event.remarks, event.reason, event.message, event.description);
  return {
    status,
    label,
    details: details === label ? undefined : details,
    timestamp: firstText(
      event.timestamp,
      event.datetime,
      event.date_time,
      event.event_time,
      event.scan_time,
      event.created_at,
      event.updated_at,
      event.date,
      event.time,
    ),
    completed: event.completed === undefined ? true : Boolean(event.completed),
    location: firstText(event.location, event.city, event.hub, event.branch, event.station),
    courier: firstText(event.courier, event.provider, event.carrier),
  };
}

function timelineArrays(raw: any): unknown[][] {
  const delivery = raw?.delivery || raw?.shipping || {};
  const tracking = raw?.tracking || raw?.courier_tracking || delivery?.tracking || {};
  return [
    raw?.timeline,
    raw?.tracking_timeline,
    raw?.courier_timeline,
    raw?.tracking_history,
    raw?.courier_events,
    raw?.history,
    raw?.events,
    raw?.scans,
    raw?.checkpoints,
    delivery?.timeline,
    delivery?.history,
    delivery?.events,
    delivery?.scans,
    delivery?.checkpoints,
    tracking?.timeline,
    tracking?.history,
    tracking?.events,
    tracking?.scans,
    tracking?.checkpoints,
    tracking?.data,
  ].filter(Array.isArray);
}

export function normalizeOrderTimeline(raw: any): TimelineEvent[] {
  const events = timelineArrays(raw)
    .flatMap((source) => source)
    .map(eventFromRaw)
    .filter((event): event is TimelineEvent => Boolean(event));
  const unique = new Map<string, TimelineEvent>();
  for (const event of events) {
    const key = [event.label, event.details, event.timestamp, event.location]
      .map((value) => String(value || "").toLocaleLowerCase())
      .join("|");
    if (!unique.has(key)) unique.set(key, event);
  }

  return [...unique.values()]
    .map((event, index) => ({ event, index, time: event.timestamp ? Date.parse(event.timestamp) : NaN }))
    .sort((left, right) =>
      Number.isFinite(left.time) && Number.isFinite(right.time)
        ? left.time - right.time
        : left.index - right.index,
    )
    .map(({ event }) => event);
}

export function courierTrackingUrl(courier: string | undefined): string | undefined {
  const normalized = String(courier || "").toLocaleLowerCase();
  if (normalized.includes("leopard")) return "https://pk.leopardscourier.com/tracking";
  if (normalized.includes("postex") || normalized.includes("post ex")) {
    return "https://merchant.postex.pk/track-order";
  }
  if (normalized.includes("daewoo") || normalized.includes("fastex") || normalized.includes("fast ex")) {
    return "https://fastex.daewoo.com.pk/index.html";
  }
  return undefined;
}

export function normalizeAccountOrder(raw: any): AccountOrder {
  const deliveryRaw = raw?.delivery || raw?.shipping || {};
  const courier = firstText(
    deliveryRaw.courier,
    deliveryRaw.provider,
    raw?.courier,
    raw?.carrier,
  );
  const trackingNumber = firstText(
    deliveryRaw.tracking_number,
    deliveryRaw.trackingNumber,
    deliveryRaw.consignment_number,
    raw?.tracking_number,
    raw?.trackingNumber,
    raw?.consignment_number,
    raw?.cn_number,
  );
  const normalizedDelivery =
    Object.keys(deliveryRaw).length || courier || trackingNumber
      ? {
          ...deliveryRaw,
          courier,
          tracking_number: trackingNumber,
        }
      : undefined;

  return {
    ...raw,
    id: raw.id ?? raw.order_id ?? raw.order_number,
    order_number: String(raw.order_number ?? raw.number ?? ""),
    total: Number(raw.total || 0),
    created_at: raw.created_at || raw.createdAt || raw.date,
    lines: raw.lines || raw.items || [],
    delivery: normalizedDelivery,
    timeline: normalizeOrderTimeline(raw),
    tracking_url: firstText(
      deliveryRaw.tracking_url,
      deliveryRaw.trackingUrl,
      raw.tracking_url,
      raw.trackingUrl,
    ) || courierTrackingUrl(courier),
  };
}
