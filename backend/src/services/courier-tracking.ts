import fetch from "node-fetch";

export interface CourierTimelineEvent {
  label: string;
  status?: string;
  details?: string;
  timestamp?: string;
  location?: string;
  courier: string;
  completed: true;
}

interface CachedTimeline {
  expiresAt: number;
  events: CourierTimelineEvent[];
}

const CACHE_MS = 5 * 60 * 1000;
const cache = new Map<string, CachedTimeline>();

function text(...values: unknown[]): string | undefined {
  const value = values.find((entry) => typeof entry === "string" && entry.trim());
  return typeof value === "string" ? value.trim() : undefined;
}

function providerName(courier: string): "leopards" | "postex" | "daewoo" | null {
  const normalized = courier.toLocaleLowerCase();
  if (normalized.includes("leopard")) return "leopards";
  if (normalized.includes("postex") || normalized.includes("post ex")) return "postex";
  if (normalized.includes("daewoo") || normalized.includes("fastex") || normalized.includes("fast ex")) return "daewoo";
  return null;
}

function eventArrays(payload: unknown): unknown[][] {
  const found: unknown[][] = [];
  const visited = new Set<object>();
  const eventKey = /tracking.?detail|timeline|history|events?|scans?|checkpoints?|transactions?.?status|status.?history/i;

  const walk = (value: unknown, depth: number): void => {
    if (!value || typeof value !== "object" || depth > 7 || visited.has(value as object)) return;
    visited.add(value as object);
    if (Array.isArray(value)) {
      value.forEach((entry) => walk(entry, depth + 1));
      return;
    }
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (Array.isArray(child) && eventKey.test(key)) found.push(child);
      walk(child, depth + 1);
    }
  };

  walk(payload, 0);
  return found;
}

export function normalizeCourierEvents(payload: unknown, courier: string): CourierTimelineEvent[] {
  const events = eventArrays(payload)
    .flatMap((entries) => entries)
    .map((raw): CourierTimelineEvent | null => {
      if (!raw || typeof raw !== "object") return null;
      const event = raw as Record<string, unknown>;
      const status = text(
        event.Status,
        event.status,
        event.statusName,
        event.status_name,
        event.state,
        event.code,
      );
      const label = text(
        event.label,
        event.activity,
        event.Activity,
        event.event,
        event.title,
        event.description,
        event.message,
        status,
      );
      if (!label) return null;
      const reason = text(event.Reason, event.reason, event.remarks, event.details, event.message);
      const receiver = text(event.Reciever_Name, event.receiver_name, event.receiverName);
      return {
        label,
        status,
        details: [reason, receiver ? `Received by ${receiver}` : undefined].filter(Boolean).join(" · ") || undefined,
        timestamp: text(
          event.Activity_datetime,
          event.activity_datetime,
          event.dateTime,
          event.timestamp,
          event.datetime,
          event.date_time,
          event.event_time,
          event.scan_time,
          event.created_at,
          event.updated_at,
          event.date,
        ),
        location: text(event.location, event.city, event.hub, event.branch, event.station),
        courier,
        completed: true,
      };
    })
    .filter((event): event is CourierTimelineEvent => Boolean(event));

  const unique = new Map<string, CourierTimelineEvent>();
  for (const event of events) {
    const key = [event.label, event.timestamp, event.location].map((value) => String(value || "").toLocaleLowerCase()).join("|");
    if (!unique.has(key)) unique.set(key, event);
  }
  return [...unique.values()].slice(0, 100);
}

async function requestJson(url: string, init: Parameters<typeof fetch>[1]): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.ok) throw new Error(`Courier tracking returned ${response.status}`);
    return response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchProviderTimeline(
  provider: "leopards" | "postex" | "daewoo",
  courier: string,
  trackingNumber: string,
): Promise<CourierTimelineEvent[]> {
  let payload: unknown;
  if (provider === "leopards") {
    const url = process.env.LEOPARD_TRACKING_URL?.trim();
    const apiKey = process.env.LEOPARD_TRACKING_API_KEY?.trim();
    const password = process.env.LEOPARD_TRACKING_API_PASSWORD?.trim();
    if (!url || !apiKey || !password) return [];
    payload = await requestJson(url, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey, api_password: password, track_numbers: trackingNumber }),
    });
  } else if (provider === "postex") {
    const template = process.env.POSTEX_TRACKING_URL?.trim();
    const token = process.env.POSTEX_API_TOKEN?.trim();
    if (!template || !token) return [];
    const url = template.replace(/\{trackingNumber\}|%7BtrackingNumber%7D/gi, encodeURIComponent(trackingNumber));
    payload = await requestJson(url, {
      method: "GET",
      headers: { Accept: "application/json", token },
    });
  } else {
    const configuredUrl = process.env.DAEWOO_TRACKING_URL?.trim();
    const apiKey = process.env.DAEWOO_API_KEY?.trim();
    const publicUrl = "https://careconnectapi.daewoo.net.pk:4432/api/Tracking/GetTrackingDetailsFastExByCN";
    const candidates = [configuredUrl, publicUrl]
      .filter((url, index, urls): url is string => Boolean(url) && urls.indexOf(url) === index);
    if (!candidates.length) return [];

    let lastError: unknown;
    for (const candidate of candidates) {
      const isPublicTracker = /GetTrackingDetailsFastExByCN/i.test(candidate);
      const isTemplate = /\{trackingNumber\}|%7BtrackingNumber%7D/i.test(candidate);
      const templatedUrl = candidate.replace(/\{trackingNumber\}|%7BtrackingNumber%7D/gi, encodeURIComponent(trackingNumber));
      const requestUrl = isPublicTracker
        ? `${templatedUrl}${templatedUrl.includes("?") ? "&" : "?"}ConsignmentId=${encodeURIComponent(trackingNumber)}`
        : templatedUrl;
      try {
        payload = await requestJson(requestUrl, isPublicTracker || isTemplate
          ? {
              method: "GET",
              headers: {
                Accept: "application/json",
                ...(apiKey ? { Authorization: `Bearer ${apiKey}`, "x-api-key": apiKey } : {}),
              },
            }
          : {
              method: "POST",
              headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
                ...(apiKey ? { Authorization: `Bearer ${apiKey}`, "x-api-key": apiKey } : {}),
              },
              body: JSON.stringify({ trackingNumber, trackingNo: trackingNumber, consignmentNo: trackingNumber }),
            });
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (payload === undefined && lastError) throw lastError;
  }

  return normalizeCourierEvents(payload, courier);
}

export async function getCourierTimeline(courier: string, trackingNumber: string): Promise<CourierTimelineEvent[]> {
  const provider = providerName(courier);
  if (!provider || !trackingNumber.trim()) return [];
  const key = `${provider}:${trackingNumber.trim().toLocaleLowerCase()}`;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.events;
  try {
    const events = await fetchProviderTimeline(provider, courier, trackingNumber.trim());
    cache.set(key, { expiresAt: Date.now() + CACHE_MS, events });
    return events;
  } catch (error) {
    console.warn(`[Courier Tracking] ${provider} lookup failed:`, error instanceof Error ? error.message : error);
    return [];
  }
}

function orderDelivery(order: any): { courier?: string; trackingNumber?: string } {
  const delivery = order?.delivery || order?.shipping || {};
  return {
    courier: text(delivery.courier, delivery.provider, delivery.name, order?.courier, order?.carrier),
    trackingNumber: text(
      delivery.tracking_number,
      delivery.trackingNumber,
      delivery.consignment_number,
      order?.tracking_number,
      order?.trackingNumber,
      order?.consignment_number,
      order?.cn_number,
    ),
  };
}

async function enrichOrder(order: any): Promise<any> {
  if (!order || typeof order !== "object") return order;
  const { courier, trackingNumber } = orderDelivery(order);
  if (!courier || !trackingNumber) return order;
  const events = await getCourierTimeline(courier, trackingNumber);
  return events.length ? { ...order, courier_timeline: events } : order;
}

export async function enrichTrackingPayload(payload: unknown): Promise<unknown> {
  if (!payload || typeof payload !== "object") return payload;
  const body = payload as Record<string, any>;
  if (Array.isArray(body.orders)) {
    return { ...body, orders: await Promise.all(body.orders.map(enrichOrder)) };
  }
  if (body.order && typeof body.order === "object") {
    return { ...body, order: await enrichOrder(body.order) };
  }
  if (body.order_number || body.number) return enrichOrder(body);
  return payload;
}
