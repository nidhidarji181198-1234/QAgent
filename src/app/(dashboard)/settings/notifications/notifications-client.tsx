"use client";

import * as React from "react";
import { toast } from "sonner";
import { Bell, CheckCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { markAllAsRead } from "@/lib/actions/notifications";

interface NotificationRow {
  id: string;
  message: string;
  read: boolean;
  createdAt: Date;
}

// Fixed locale + options so server-rendered HTML matches client hydration regardless of the
// server process's or browser's default locale (avoids a hydration mismatch).
function formatDateTime(date: Date | string) {
  return new Date(date).toLocaleString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NotificationsClient({ initialNotifications }: { initialNotifications: NotificationRow[] }) {
  const [notifications, setNotifications] = React.useState(initialNotifications);
  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleMarkAllRead() {
    await markAllAsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    toast.success("All notifications marked as read.");
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            In-app notifications fire when AI generation finishes across any module.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button size="sm" variant="outline" className="gap-1.5" onClick={handleMarkAllRead}>
            <CheckCheck className="size-4" />
            Mark all read
          </Button>
        )}
      </div>

      <Card className="border-dashed">
        <CardContent className="p-5 text-sm text-muted-foreground">
          Email notifications aren&apos;t available yet — no email sending is configured in
          this deployment. Everything happens in-app via the bell icon in the top bar.
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2">
        {notifications.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <Bell className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Nothing yet — generate a requirement, test case, or bug and it&apos;ll show up
                here.
              </p>
            </CardContent>
          </Card>
        ) : (
          notifications.map((n) => (
            <Card key={n.id}>
              <CardContent className="flex items-center justify-between p-4">
                <span className="flex items-center gap-2 text-sm">
                  {!n.read && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}
                  {n.message}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatDateTime(n.createdAt)}
                </span>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
