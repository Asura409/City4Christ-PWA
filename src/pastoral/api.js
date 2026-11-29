import { api } from "@/auth/session";
import { UK_TIME_ZONE } from "../../js/time.js";
export const requestAppointment = (slotId, memberNote = "") =>
  api.request("/api/v1/pastor-bookings", {
    method: "POST",
    body: { slotId, ...(memberNote.trim() ? { memberNote } : {}) },
  });
export const cancelAppointment = (id) =>
  api.request("/api/v1/pastor-bookings/" + encodeURIComponent(id), {
    method: "DELETE",
  });
export const decideAppointment = (id, status, version) =>
  api.request("/api/v1/me/pastoral/bookings/" + encodeURIComponent(id), {
    method: "PATCH",
    body: { status, version },
  });
export const updatePastorNote = (id, pastorNote, version) =>
  api.request("/api/v1/me/pastoral/bookings/" + encodeURIComponent(id) + "/note", {
    method: "PATCH",
    body: { pastorNote, version },
  });
export const createSlot = (body) =>
  api.request("/api/v1/me/pastoral/availability", { method: "POST", body });
export const withdrawSlot = (id) =>
  api.request("/api/v1/me/pastoral/availability/" + encodeURIComponent(id), {
    method: "DELETE",
  });
export const getAvailabilityRules = () =>
  api.request("/api/v1/me/pastoral/availability/rules");
export const saveAvailability = (body) =>
  api.request("/api/v1/me/pastoral/availability/rules", { method: "POST", body });
export const previewDateOverride = (localDate) =>
  api.request("/api/v1/me/pastoral/availability/overrides/preview", {
    method: "POST",
    body: { localDate },
  });
export const saveDateOverride = (body) =>
  api.request("/api/v1/me/pastoral/availability/overrides", {
    method: "POST",
    body,
  });
export const updateServiceDuration = (serviceDurationMinutes) =>
  api.request("/api/v1/me/pastoral/profile", {
    method: "PATCH",
    body: { serviceDurationMinutes },
  });
export const appointPastor = (body) =>
  api.request("/api/v1/admin/pastors", { method: "POST", body });
export function nextMonthRange() {
  const from = new Date();
  return new URLSearchParams({
    from: from.toISOString(),
    to: new Date(from.getTime() + 30 * 86400000).toISOString(),
  }).toString();
}
export function dateLabel(value, timeZone) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timeZone || UK_TIME_ZONE,
  }).format(new Date(value));
}
