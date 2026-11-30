import fs from "fs";
import path from "path";
import cron from "node-cron";
import fetch from "node-fetch";
import { notificationUserIdForMobile, sendNotificationToUser } from "../routes/notifications.js";

interface Assignment {
  order_id?: string;
  phone?: string;
  courier?: string;
  tracking_number?: string;
  status?: string;
  updated_at?: string;
}

interface TrackingNotificationState { [orderId: string]: { fingerprint: string; notifiedAt: string } }
const DATA_DIR = path.join(process.cwd(), "data");
const STATE_FILE = path.join(DATA_DIR, "tracking-notification-state.json");
const DEFAULT_CRON_SCHEDULE = "0 12,17 * * *";
const DEFAULT_TIME_ZONE = "Asia/Karachi";
let checkInProgress = false;

function loadState(): TrackingNotificationState {
  try { return fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) : {}; }
  catch { return {}; }
}

function saveState(state: TrackingNotificationState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temporaryFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(state, null, 2));
  fs.renameSync(temporaryFile, STATE_FILE);
}

async function fetchAssignments(): Promise<Assignment[]> {
  const url = process.env.TRACKING_ASSIGNMENTS_URL || "https://app.albizco.com/end_points/get_tracking.php?company_type=Alclean";
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Tracking assignments returned ${response.status}`);
  const payload: any = await response.json();
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

export async function runTrackingNotificationCheck(): Promise<void> {
  if (checkInProgress) return;
  checkInProgress = true;
  const state = loadState();
  try {
    const assignments = await fetchAssignments();
    for (const assignment of assignments) {
      const orderNumber = String(assignment.order_id || "").replace(/^#/, "");
      const userId = notificationUserIdForMobile(assignment.phone || "");
      if (!orderNumber || !userId || !assignment.tracking_number) continue;
      const fingerprint = [assignment.courier, assignment.tracking_number, assignment.status, assignment.updated_at].join("|");
      if (state[orderNumber]?.fingerprint === fingerprint) continue;
      const result = await sendNotificationToUser({
        userId,
        title: `Tracking update for ${orderNumber}`,
        body: assignment.status || `${assignment.courier || "Courier"} tracking ${assignment.tracking_number} is now available.`,
        type: "order_update",
        data: { orderNumber, trackingNumber: assignment.tracking_number, status: assignment.status || "with_courier", deepLink: "/tracking" },
      });
      if (result.success > 0) {
        state[orderNumber] = { fingerprint, notifiedAt: new Date().toISOString() };
        saveState(state);
      }
    }
  } catch (error) { console.error("[Tracking Notifications] Check failed:", error); }
  finally { checkInProgress = false; }
}

export function startTrackingNotificationScheduler(): void {
  if (process.env.TRACKING_NOTIFICATIONS_ENABLED === "false") return;
  const configured = process.env.TRACKING_NOTIFICATION_CRON || DEFAULT_CRON_SCHEDULE;
  const schedule = cron.validate(configured) ? configured : DEFAULT_CRON_SCHEDULE;
  const timezone = process.env.TRACKING_NOTIFICATION_TIME_ZONE || DEFAULT_TIME_ZONE;
  cron.schedule(schedule, () => void runTrackingNotificationCheck(), { timezone });
  console.log(`[Tracking Notifications] Scheduled with cron "${schedule}" in ${timezone}`);
}
