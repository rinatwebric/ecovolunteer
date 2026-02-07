import { getApiUrl } from "./query-client";
import { fetch } from "expo/fetch";

const base = () => getApiUrl();

async function handleRes(res: Response) {
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(data.message || "Request failed");
  }
  return res.json();
}

export const api = {
  getEvents: (params?: { search?: string; filter?: string }) => {
    const url = new URL("api/events", base());
    if (params?.search) url.searchParams.set("search", params.search);
    if (params?.filter) url.searchParams.set("filter", params.filter);
    return fetch(url.toString(), { credentials: "include" }).then(handleRes);
  },

  getEvent: (id: string) =>
    fetch(`${base()}api/events/${id}`, { credentials: "include" }).then(handleRes),

  getEventTasks: (eventId: string) =>
    fetch(`${base()}api/events/${eventId}/tasks`, { credentials: "include" }).then(handleRes),

  getParticipants: (eventId: string) =>
    fetch(`${base()}api/events/${eventId}/participants`, { credentials: "include" }).then(handleRes),

  getMyParticipation: (eventId: string) =>
    fetch(`${base()}api/events/${eventId}/my-participation`, { credentials: "include" }).then(handleRes),

  joinEvent: (eventId: string) =>
    fetch(`${base()}api/events/${eventId}/join`, {
      method: "POST",
      credentials: "include",
    }).then(handleRes),

  leaveEvent: (eventId: string) =>
    fetch(`${base()}api/events/${eventId}/leave`, {
      method: "POST",
      credentials: "include",
    }).then(handleRes),

  submitReport: (formData: FormData) =>
    fetch(`${base()}api/reports`, {
      method: "POST",
      credentials: "include",
      body: formData,
    }).then(handleRes),

  getMyReports: () =>
    fetch(`${base()}api/reports/my`, { credentials: "include" }).then(handleRes),

  getLeaderboard: (period: string) =>
    fetch(`${base()}api/leaderboard?period=${period}`, { credentials: "include" }).then(handleRes),

  updateProfile: (data: { name?: string; city?: string }) =>
    fetch(`${base()}api/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(data),
    }).then(handleRes),

  uploadAvatar: (formData: FormData) =>
    fetch(`${base()}api/profile/avatar`, {
      method: "POST",
      credentials: "include",
      body: formData,
    }).then(handleRes),

  adminCreateEvent: (data: any) =>
    fetch(`${base()}api/admin/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(data),
    }).then(handleRes),

  adminUpdateEvent: (id: string, data: any) =>
    fetch(`${base()}api/admin/events/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(data),
    }).then(handleRes),

  adminDeleteEvent: (id: string) =>
    fetch(`${base()}api/admin/events/${id}`, {
      method: "DELETE",
      credentials: "include",
    }).then(handleRes),

  adminCreateTask: (data: any) =>
    fetch(`${base()}api/admin/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(data),
    }).then(handleRes),

  adminUpdateTask: (id: string, data: any) =>
    fetch(`${base()}api/admin/tasks/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(data),
    }).then(handleRes),

  adminDeleteTask: (id: string) =>
    fetch(`${base()}api/admin/tasks/${id}`, {
      method: "DELETE",
      credentials: "include",
    }).then(handleRes),

  adminGetReports: (status?: string) => {
    const url = new URL("api/admin/reports", base());
    if (status) url.searchParams.set("status", status);
    return fetch(url.toString(), { credentials: "include" }).then(handleRes);
  },

  adminModerateReport: (id: string, approve: boolean, reason?: string) =>
    fetch(`${base()}api/admin/reports/${id}/moderate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ approve, reason }),
    }).then(handleRes),
};
