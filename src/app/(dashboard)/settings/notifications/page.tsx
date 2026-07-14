import { listNotifications } from "@/lib/actions/notifications";
import { NotificationsClient } from "./notifications-client";

export default async function NotificationsPage() {
  const notifications = await listNotifications(50);
  return <NotificationsClient initialNotifications={notifications} />;
}
