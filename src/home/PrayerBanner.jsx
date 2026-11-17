import React, { useEffect, useMemo, useRef, useState } from "react";

const TIME_ZONE = "Africa/Lagos";
const ZOOM_URL = "https://us02web.zoom.us/j/7727715697?pwd=a0w2RzVSZFhmQWwxVVJmeTdZdW5Cdz09";

function parts(date) {
  const values = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).formatToParts(date).filter(({ type }) => type !== "literal").map(({ type, value }) => [type, Number(value)]));
  return { ...values, month: values.month - 1 };
}

function wallDate({ year, month, day, hour = 0, minute = 0, second = 0 }) {
  return Date.UTC(year, month, day, hour, minute, second);
}

function lastFriday(year, month) {
  const last = new Date(Date.UTC(year, month + 1, 0));
  return last.getUTCDate() - ((last.getUTCDay() + 2) % 7);
}

function schedule(now, testStart = 0) {
  if (testStart > 0) {
    const testEnd = testStart + 60 * 60 * 1000;
    if (now.getTime() >= testStart && now.getTime() < testEnd) return { state: "live", remaining: testEnd - now.getTime(), next: testStart };
    if (now.getTime() < testStart) return { state: "upcoming", remaining: testStart - now.getTime(), next: testStart };
    return { state: "upcoming", remaining: 24 * 60 * 60 * 1000 - (now.getTime() - testEnd), next: testStart + 24 * 60 * 60 * 1000 };
  }
  const current = parts(now);
  const today = wallDate(current);
  const monthStart = new Date(Date.UTC(current.year, current.month, 1));
  const breaks = [-1, 0].map((offset) => {
    const month = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + offset, 1));
    const glory = wallDate({ year: month.getUTCFullYear(), month: month.getUTCMonth(), day: lastFriday(month.getUTCFullYear(), month.getUTCMonth()) });
    return { start: glory + 24 * 60 * 60 * 1000, end: glory + 8 * 24 * 60 * 60 * 1000 };
  });
  const currentBreak = breaks.find(({ start, end }) => today >= start && today < end);
  const inBreak = Boolean(currentBreak);
  const sessionToday = wallDate({ ...current, hour: 21, minute: 0, second: 0 });
  const sessionEnd = sessionToday + 60 * 60 * 1000;
  if (inBreak) return { state: "break", remaining: currentBreak.end + 21 * 60 * 60 * 1000 - now.getTime(), next: currentBreak.end + 21 * 60 * 60 * 1000 };
  if (now.getTime() >= sessionToday && now.getTime() < sessionEnd) return { state: "live", remaining: sessionEnd - now.getTime(), next: sessionToday };
  if (now.getTime() < sessionToday) return { state: "upcoming", remaining: sessionToday - now.getTime(), next: sessionToday };
  const tomorrow = new Date(Date.UTC(current.year, current.month, current.day + 1));
  const nextParts = { year: tomorrow.getUTCFullYear(), month: tomorrow.getUTCMonth(), day: tomorrow.getUTCDate() };
  return { state: "upcoming", remaining: wallDate({ ...nextParts, hour: 21 }) - now.getTime(), next: wallDate({ ...nextParts, hour: 21 }) };
}

function countdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

export function PrayerBanner() {
  const [now, setNow] = useState(() => new Date());
  const notified = useRef(new Set());
  const previousState = useRef("upcoming");
  const testStart = useRef((() => {
    const query = globalThis.location?.hash?.split("?")[1] || "";
    const minutes = Number(new URLSearchParams(query).get("prayerTest"));
    return Number.isFinite(minutes) && minutes > 0 && minutes <= 60 ? Date.now() + minutes * 60 * 1000 : 0;
  })());
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(timer); }, []);
  const state = useMemo(() => schedule(now, testStart.current), [now]);
  const live = state.state === "live";
  const onBreak = state.state === "break";
  const earlyJoin = state.state === "upcoming" && state.remaining <= 5 * 60 * 1000;
  useEffect(() => {
    const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, dateStyle: "short" }).format(now);
    const reminders = [{ threshold: 3600, title: "Pray with us in 1 hour", body: "Tonight’s Zoom prayer begins at 9:00 PM." }, { threshold: 600, title: "Pray with us in 10 minutes", body: "Get ready to join the prayer room." }];
    if (state.state === "upcoming" && typeof Notification !== "undefined" && Notification.permission === "granted") {
      reminders.forEach(({ threshold, title, body }) => {
        if (state.remaining <= threshold * 1000 && !notified.current.has(`${dayKey}-${threshold}`)) {
          notified.current.add(`${dayKey}-${threshold}`); new Notification(title, { body, tag: `prayer-${threshold}` });
        }
      });
    }
    if (state.state === "live" && previousState.current !== "live" && typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("Pray with us is starting now", { body: "Tap to join the Zoom prayer room.", tag: "prayer-start" });
    }
    previousState.current = state.state;
  }, [now, state]);
  async function enableReminders() {
    if (typeof Notification !== "undefined" && Notification.permission === "default") await Notification.requestPermission();
  }
  return <section className={`prayer-banner prayer-banner-${state.state}`} aria-label="Pray with us">
    <div className="prayer-banner-icon" aria-hidden="true">✦</div>
    <div className="prayer-banner-copy">
      <span className="prayer-banner-kicker">PRAY WITH US · ZOOM</span>
      <h2>{live ? "We’re praying together now" : onBreak ? "Church break after Glory Night" : "Pray with us tonight"}</h2>
      <p>{live ? "Join the prayer room before 10:00 PM." : onBreak ? "Regular church activities resume after this week-long break." : "Next session"}</p>
    </div>
    {live || earlyJoin ? <div className="prayer-banner-next"><strong aria-live="polite">{live ? "Live now" : `Starts in ${countdown(state.remaining)}`}</strong><a className="btn gold prayer-banner-action" href={ZOOM_URL} target="_blank" rel="noreferrer">{live ? "Join Zoom" : "Join early"}</a></div> : <div className="prayer-banner-next"><strong aria-live="polite">{onBreak ? `Resumes in ${countdown(state.remaining)}` : countdown(state.remaining)}</strong>{!onBreak && typeof Notification !== "undefined" && Notification.permission !== "granted" && <button type="button" onClick={enableReminders}>Enable reminders</button>}</div>}
  </section>;
}
