import { token } from "../utils/useStorage";
import request from "../utils/request";
import type { Notification } from "../utils/types";

export async function fetchNotificationPageRequest(pageNumber: number, pageSize: number, unreadOnly = false) {
  const [err, data] = await request<Notification[]>("/notification/page", "GET", {
    token: token.value,
    body: { number: pageNumber, size: pageSize, unreadOnly },
  });
  return err ? null : data;
}

export async function fetchUnreadCountRequest() {
  const [err, data] = await request<number>("/notification/unread-count", "GET", {
    token: token.value,
  });
  return err ? null : data;
}

export async function markNotificationReadRequest(id: number) {
  const [err, _] = await request<void>(`/notification/${id}/read`, "PATCH", {
    token: token.value,
  });
  return err;
}

export async function markAllNotificationsReadRequest() {
  const [err, _] = await request<void>("/notification/read-all", "PATCH", {
    token: token.value,
  });
  return err;
}