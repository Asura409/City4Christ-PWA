import React, { useEffect, useMemo, useState } from "react";
import { TimedMessage } from "@/components/TimedMessage";
import {
  dateLabel,
  getAvailabilityRules,
  nextMonthRange,
  previewDateOverride,
  saveAvailability,
  saveDateOverride,
  updateServiceDuration,
  withdrawSlot,
} from "./api";
import { usePastoralList, ListState } from "./usePastoralList";
import { UK_TIME_ZONE } from "../../js/time.js";

const WEEKDAYS = [
  [1, "Mon"],
  [2, "Tue"],
  [3, "Wed"],
  [4, "Thu"],
  [5, "Fri"],
  [6, "Sat"],
  [0, "Sun"],
];

function todayKey(timeZone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function shiftDate(key, days) {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function weekdayOf(key) {
  return new Date(`${key}T12:00:00Z`).getUTCDay();
}

function weekDates(today) {
  const weekday = weekdayOf(today);
  const monday = shiftDate(today, -(weekday === 0 ? 6 : weekday - 1));
  return Array.from({ length: 7 }, (_, index) => shiftDate(monday, index))
    .filter((date) => date >= today);
}

function windowLabel(window) {
  return `${window.start} – ${window.end}`;
}

export function AvailabilityEditor({ revision, onChange, listed = true, pastor }) {
  const timeZone = pastor?.timeZone || UK_TIME_ZONE;
  const today = todayKey(timeZone);
  const range = useMemo(nextMonthRange, []);
  const state = usePastoralList("/api/v1/me/pastoral/availability?" + range, revision);
  const [mode, setMode] = useState("today");
  const [weekdays, setWeekdays] = useState([1, 2, 3, 4, 5]);
  const [dates, setDates] = useState([]);
  const [dateDraft, setDateDraft] = useState(today);
  const [weeklyFrom, setWeeklyFrom] = useState(today);
  const [windows, setWindows] = useState([{ start: "09:00", end: "12:00" }]);
  const [duration, setDuration] = useState(pastor?.serviceDurationMinutes || 45);
  const [rules, setRules] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [overrideDate, setOverrideDate] = useState(today);
  const [overrideClosed, setOverrideClosed] = useState(false);
  const [overrideStart, setOverrideStart] = useState("09:00");
  const [overrideEnd, setOverrideEnd] = useState("12:00");
  const [overrideReason, setOverrideReason] = useState("");
  const [overridePreview, setOverridePreview] = useState(null);
  const [overrideBusy, setOverrideBusy] = useState(false);
  const [overrideMessage, setOverrideMessage] = useState("");
  const [overrideError, setOverrideError] = useState("");

  useEffect(() => {
    let active = true;
    getAvailabilityRules()
      .then(({ data }) => { if (active) setRules(data); })
      .catch(() => { if (active) setRules(null); });
    return () => { active = false; };
  }, [revision]);

  const previewDates = useMemo(() => {
    if (mode === "today") return [today];
    if (mode === "week") return weekDates(today);
    if (mode === "dates") return [...dates].sort();
    return [];
  }, [mode, dates, today]);

  const previewText = useMemo(() => {
    if (mode === "weekly") {
      const names = WEEKDAYS.filter(([value]) => weekdays.includes(value)).map(([, label]) => label);
      return `Every ${names.join(", ")} from ${weeklyFrom} · ${windows.map(windowLabel).join(", ")}`;
    }
    if (!previewDates.length) return "Choose at least one date.";
    return previewDates
      .map((date) => `${date === today ? "Today" : date} · ${windows.map(windowLabel).join(", ")}`)
      .join("\n");
  }, [mode, weekdays, windows, previewDates, today, weeklyFrom]);

  function changeWindow(index, field, value) {
    setWindows((current) => current.map((window, i) => i === index ? { ...window, [field]: value } : window));
  }

  function addWindow() {
    setWindows((current) => [...current, { start: "13:00", end: "16:00" }]);
  }

  function removeWindow(index) {
    setWindows((current) => current.length === 1 ? current : current.filter((_, i) => i !== index));
  }

  function toggleWeekday(value) {
    setWeekdays((current) => current.includes(value)
      ? current.filter((day) => day !== value)
      : [...current, value].sort());
  }

  function addDate() {
    if (!dateDraft || dateDraft < today || dates.includes(dateDraft)) return;
    setDates((current) => [...current, dateDraft]);
  }

  async function saveDuration(event) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      await updateServiceDuration(Number(duration));
      setMessage(`Appointment duration set to ${duration} minutes.`);
      onChange();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function saveAvailabilityForm(event) {
    event.preventDefault();
    if (!listed) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const body = { windows };
      if (mode === "weekly") {
        if (!weekdays.length) throw new Error("Choose at least one weekday.");
        body.mode = "weekly";
        body.weekdays = weekdays;
        body.effectiveFrom = weeklyFrom;
      } else {
        if (!previewDates.length) throw new Error("Choose at least one date.");
        body.mode = "dated";
        body.dates = previewDates;
      }
      await saveAvailability(body);
      setMessage("Availability published.");
      setRules((await getAvailabilityRules()).data);
      onChange();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function remove(id) {
    setBusy(true); setError("");
    try {
      await withdrawSlot(id);
      onChange();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function previewOverride() {
    setOverrideBusy(true); setOverrideError(""); setOverrideMessage("");
    try {
      const { data } = await previewDateOverride(overrideDate);
      setOverridePreview(data);
    } catch (e) { setOverrideError(e.message); }
    finally { setOverrideBusy(false); }
  }

  async function applyOverride() {
    if (!overridePreview || overridePreview.localDate !== overrideDate) return;
    setOverrideBusy(true); setOverrideError(""); setOverrideMessage("");
    try {
      const body = {
        localDate: overrideDate,
        closed: overrideClosed,
        reason: overrideReason.trim(),
      };
      if (!overrideClosed) body.windows = [{ start: overrideStart, end: overrideEnd }];
      const { data } = await saveDateOverride(body);
      setOverrideMessage(
        data.affectedBookings
          ? `Override saved. ${data.affectedBookings} appointment${data.affectedBookings === 1 ? "" : "s"} marked reschedule required.`
          : "Override saved.",
      );
      setOverridePreview(null);
      setRules((await getAvailabilityRules()).data);
      onChange();
    } catch (e) { setOverrideError(e.message); }
    finally { setOverrideBusy(false); }
  }

  return (
    <section className="auth-card pastoral-availability" aria-label="Manage my availability">
      <div className="pastoral-availability-grid">
        <div className="pastoral-availability-form">
          <p className="pastoral-eyebrow">PUBLISH</p>
          <h2>Add availability</h2>
          <p className="pastoral-availability-intro">
            Choose hourly openings in {timeZone}. Appointments reserve the full hour even though the service ends after {duration} minutes.
          </p>
          <TimedMessage message={message} />
          <TimedMessage tone="error" message={error} />
          {!listed && <p className="pastoral-warning">Your profile is not listed. Existing appointments remain available, but new availability cannot be published.</p>}

          <form onSubmit={saveDuration} className="pastoral-duration-form" aria-label="Appointment duration">
            <label htmlFor="pastoral-duration">Service duration</label>
            <div className="pastoral-duration-row">
              <select id="pastoral-duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                <option value={45}>45 minutes</option>
                <option value={50}>50 minutes</option>
              </select>
              <button className="btn soft" disabled={busy || !listed} type="submit">Save duration</button>
            </div>
          </form>

          <div className="pastoral-seg pastoral-mode-seg" role="tablist" aria-label="Availability range">
            {[["today", "Today"], ["week", "This week"], ["dates", "Choose dates"], ["weekly", "Every week"]].map(([value, label]) => (
              <button key={value} type="button" role="tab" aria-selected={mode === value} className={mode === value ? "is-active" : ""} onClick={() => setMode(value)}>{label}</button>
            ))}
          </div>

          {mode === "dates" && (
            <div className="pastoral-date-builder">
              <div className="pastoral-field-row">
                <div className="auth-field">
                  <label htmlFor="availability-date">Date</label>
                  <input id="availability-date" type="date" min={today} value={dateDraft} onChange={(e) => setDateDraft(e.target.value)} />
                </div>
                <button className="btn soft" type="button" onClick={addDate}>Add date</button>
              </div>
              {dates.length > 0 && <div className="pastoral-date-list">{dates.map((date) => <button key={date} type="button" onClick={() => setDates((current) => current.filter((value) => value !== date))}>{date} ×</button>)}</div>}
            </div>
          )}

          {mode === "weekly" && (
            <div className="pastoral-weekday-builder">
              <div className="auth-field">
                <label htmlFor="weekly-from">Repeats from</label>
                <input id="weekly-from" type="date" min={today} value={weeklyFrom} onChange={(e) => setWeeklyFrom(e.target.value)} />
              </div>
              <div className="pastoral-quick-row">
                <button className="btn soft" type="button" onClick={() => setWeekdays([1, 2, 3, 4, 5])}>Mon–Fri</button>
                <button className="btn soft" type="button" onClick={() => setWeekdays([1, 2, 3, 4])}>Mon–Thu</button>
              </div>
              <div className="pastoral-weekdays" role="group" aria-label="Weekdays">
                {WEEKDAYS.map(([value, label]) => <label key={value}><input type="checkbox" checked={weekdays.includes(value)} onChange={() => toggleWeekday(value)} />{label}</label>)}
              </div>
            </div>
          )}

          <div className="pastoral-window-list">
            {windows.map((window, index) => (
              <div className="pastoral-window-row" key={index}>
                <label>From<input type="time" value={window.start} onChange={(e) => changeWindow(index, "start", e.target.value)} /></label>
                <label>To<input type="time" value={window.end} onChange={(e) => changeWindow(index, "end", e.target.value)} /></label>
                <button className="btn soft" type="button" onClick={() => removeWindow(index)} disabled={windows.length === 1}>Remove</button>
              </div>
            ))}
            <button className="btn soft" type="button" onClick={addWindow}>Add time window</button>
          </div>

          <div className="pastoral-preview" aria-label="Availability preview">
            <p className="pastoral-eyebrow">PREVIEW</p>
            <p>{previewText}</p>
            {mode !== "weekly" && previewDates.includes(today) && <small>Today’s past start times will not be offered.</small>}
          </div>

          <button className="btn gold" type="button" disabled={busy || !listed} onClick={saveAvailabilityForm}>
            {busy ? "Saving…" : "Publish availability"}
          </button>
        </div>

        <div className="pastoral-availability-slots">
          <div className="pastoral-slots-head">
            <div><p className="pastoral-eyebrow">LIVE SCHEDULE</p><h3>Generated hourly slots</h3></div>
            <span className="pastoral-count">{state.items.length}</span>
          </div>
          {rules && (
            <p className="pastor-muted">
              {(rules.weekly || []).length} weekly rule{(rules.weekly || []).length === 1 ? "" : "s"} ·{" "}
              {(rules.dates || []).length} dated window{(rules.dates || []).length === 1 ? "" : "s"} ·{" "}
              {(rules.overrides || []).length} override{(rules.overrides || []).length === 1 ? "" : "s"}
            </p>
          )}
          {!state.busy && !state.error && !state.items.length && <p className="pastor-muted">No slots generated in the next 30 days.</p>}
          {state.items.map((slot) => (
            <div className="pastoral-slot-row" key={slot.id}>
              <div className="pastoral-slot-copy">
                <strong>{dateLabel(slot.startsAt, slot.timeZone)} – {dateLabel(slot.endsAt, slot.timeZone)}</strong>
                <span>{slot.timeZone || timeZone}</span>
              </div>
              <span className={`pastoral-status ${slot.available ? "is-available" : "is-held"}`}>{slot.available ? "Available" : "Held"}</span>
              <button className="btn soft" type="button" disabled={busy || !slot.available} onClick={() => remove(slot.id)}>Withdraw slot</button>
            </div>
          ))}
          <ListState state={state} />
        </div>
      </div>

      <section className="pastoral-override" aria-label="Override a date">
        <div>
          <p className="pastoral-eyebrow">SINGLE DATE</p>
          <h3>Override this date</h3>
          <p>An override replaces that day’s normal hours. Upcoming active bookings on the date are marked reschedule required, even if their old time falls inside the new hours.</p>
        </div>
        <div className="pastoral-override-form">
          <div className="pastoral-field-row">
            <div className="auth-field">
              <label htmlFor="override-date">Date</label>
              <input id="override-date" type="date" value={overrideDate} onChange={(e) => { setOverrideDate(e.target.value); setOverridePreview(null); }} />
            </div>
            <label className="pastoral-checkbox"><input type="checkbox" checked={overrideClosed} onChange={(e) => { setOverrideClosed(e.target.checked); setOverridePreview(null); }} /> Close the entire date</label>
          </div>
          {!overrideClosed && (
            <div className="pastoral-field-row">
              <div className="auth-field"><label htmlFor="override-start">Replacement from</label><input id="override-start" type="time" value={overrideStart} onChange={(e) => setOverrideStart(e.target.value)} /></div>
              <div className="auth-field"><label htmlFor="override-end">Replacement to</label><input id="override-end" type="time" value={overrideEnd} onChange={(e) => setOverrideEnd(e.target.value)} /></div>
            </div>
          )}
          <div className="auth-field">
            <label htmlFor="override-reason">Reason (optional)</label>
            <input id="override-reason" maxLength={500} value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Why is this date changing?" />
          </div>
          <div className="pastoral-override-actions">
            <button className="btn soft" type="button" disabled={overrideBusy} onClick={previewOverride}>Preview affected bookings</button>
            {overridePreview && overridePreview.localDate === overrideDate && (
              <button className="btn gold" type="button" disabled={overrideBusy} onClick={applyOverride}>
                {overrideBusy ? "Saving…" : `Confirm override (${overridePreview.affectedBookings} affected)`}
              </button>
            )}
          </div>
          {overridePreview && overridePreview.localDate === overrideDate && (
            <p className="pastoral-warning">
              {overridePreview.affectedBookings
                ? `${overridePreview.affectedBookings} upcoming booking${overridePreview.affectedBookings === 1 ? "" : "s"} will be marked “Reschedule required” and notified.`
                : "No upcoming bookings will be affected."}
            </p>
          )}
          <TimedMessage message={overrideMessage} />
          <TimedMessage tone="error" message={overrideError} />
        </div>
      </section>
    </section>
  );
}
