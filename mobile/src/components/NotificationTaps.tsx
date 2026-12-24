import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { router, type Href } from "expo-router";
import { startPush } from "@/lib/push";

const ADMIN = /^\/admin(\/[\w-]{1,60}){0,3}$/;
// Seuls ces écrans peuvent être ouverts par une notification
const ALLOWED = /^\/(sos|(messages|cours)\/[\w-]{1,60})$/;

/** Active les notifications dès la connexion ; en toucher une ouvre le bon écran. */
export default function NotificationTaps({ token }: { token: string }) {
  useEffect(() => {
    startPush(token).catch(() => {});
  }, [token]);

  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const path = response.notification.request.content.data?.path;
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
    if (typeof path === "string" && ALLOWED.test(path)) router.navigate(path as Href);
    else if (typeof path === "string" && ADMIN.test(path)) router.navigate({ pathname: "/admin", params: { vers: path } });
  }, [response]);
  return null;
}
