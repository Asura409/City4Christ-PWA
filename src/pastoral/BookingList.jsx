import React, { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { TimedMessage } from "@/components/TimedMessage";
import { Link } from "react-router-dom";
import { cancelAppointment, decideAppointment, dateLabel, updatePastorNote } from "./api";
import { usePastoralList, ListState } from "./usePastoralList";

function PastorNoteEditor({ booking, onSaved }) {
  const [note, setNote] = useState(booking.pastorNote || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setNote(booking.pastorNote || "");
  }, [booking.id, booking.pastorNote]);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await updatePastorNote(booking.id, note, booking.version);
      setMessage("Private note saved.");
      onSaved();
    } catch (cause) {
      setError(cause.message || "Could not save the private note.");
      if (cause.status === 409) onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="pastoral-private-note" onSubmit={save}>
      <label htmlFor={`pastor-note-${booking.id}`}>Private pastoral note</label>
      <textarea
        id={`pastor-note-${booking.id}`}
        maxLength={2000}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Notes for your own follow-up. Members cannot see this."
        disabled={busy}
      />
      <small>{note.length}/2000 · Only you can see this note.</small>
      <TimedMessage message={message} />
      <TimedMessage tone="error" message={error} />
      <button className="btn soft" type="submit" disabled={busy}>{busy ? "Saving…" : "Save private note"}</button>
    </form>
  );
}

export function BookingList({ assigned = false, revision, onChange }) {
  const state = usePastoralList(
    assigned ? "/api/v1/me/pastoral/bookings" : "/api/v1/me/pastor-bookings",
    revision,
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const now = Date.now();
  const visibleItems = state.items.filter((booking) => new Date(booking.endsAt || booking.startsAt).getTime() > now);

  async function change(booking, status) {
    setBusy(true);
    setError("");
    try {
      if (assigned) await decideAppointment(booking.id, status, booking.version);
      else await cancelAppointment(booking.id);
      onChange();
    } catch (e) {
      const started = new Date(booking.startsAt).getTime() <= Date.now();
      if (e.code === "appointment_conflict") {
        setError(
          started
            ? assigned
              ? "This appointment has already started; it can no longer be approved or declined."
              : "This appointment has already started; it can no longer be cancelled."
            : "This appointment changed. Reloaded the latest status; review it before retrying.",
        );
        onChange();
      } else {
        setError(e.message);
        if (e.status === 401 || e.status === 403) onChange();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="pastoral-bookings" aria-label={assigned ? "Assigned appointments" : "My appointments"}>
      <div className="pastor-directory-head">
        <div>
          <p className="pastoral-eyebrow">{assigned ? "ASSIGNED TO YOU" : "YOUR REQUESTS"}</p>
          <h2>{assigned ? "Assigned appointments" : "My appointments"}</h2>
        </div>
        <span className="pastoral-count">{visibleItems.length}</span>
      </div>
      <TimedMessage tone="error" message={error} />
      {!state.busy && !state.error && !visibleItems.length && (
        <p className="pastor-muted">No upcoming appointments.</p>
      )}
      {visibleItems.map((booking) => {
        const first = assigned ? booking.memberFirstName : booking.pastorFirstName;
        const last = assigned ? booking.memberLastName : booking.pastorLastName;
        const started = new Date(booking.startsAt).getTime() <= Date.now();
        const actionable = ["pending", "approved"].includes(booking.status) && !started;
        return (
          <article className="pastoral-appt" key={booking.id}>
            <div className="pastoral-appt-top">
              <Avatar name={`${first} ${last}`} src={assigned ? booking.memberAvatar?.url : booking.pastorAvatar?.url} size={36} />
              <div className="pastoral-appt-copy">
                <strong>{first} {last}</strong>
                <span>Pastoral appointment</span>
              </div>
              <span className={`pastoral-status is-${booking.status}`}>{booking.status}</span>
            </div>
            <div className="pastoral-appt-date">
              <span aria-hidden="true">▣</span>
              <span>{dateLabel(booking.startsAt, booking.timeZone)} – {dateLabel(booking.serviceEndsAt || booking.endsAt, booking.timeZone)}</span>
            </div>
            {booking.memberNote && (
              <div className="pastoral-appt-note">
                <strong>{assigned ? "Member’s note" : "Your note"}</strong>
                <p>{booking.memberNote}</p>
              </div>
            )}
            {assigned && <PastorNoteEditor booking={booking} onSaved={onChange} />}
            {booking.status === "reschedule_required" && (
              <div className="pastoral-appt-actions">
                <Link className="btn gold" to={`/pastors/${booking.pastorId}`}>Choose a new time</Link>
              </div>
            )}
            <div className="pastoral-appt-actions">
              {assigned && booking.status === "pending" && !started && (
                <>
                  <button className="btn soft" type="button" disabled={busy} onClick={() => change(booking, "declined")}>Decline</button>
                  <button className="btn gold" type="button" disabled={busy} onClick={() => change(booking, "approved")}>Approve</button>
                </>
              )}
              {!assigned && actionable && (
                <button className="btn soft" type="button" disabled={busy} onClick={() => change(booking, "cancelled")}>Cancel appointment</button>
              )}
              {started && ["pending", "approved"].includes(booking.status) && (
                <span className="pastoral-appt-closed">Started · changes closed</span>
              )}
            </div>
          </article>
        );
      })}
      <ListState state={state} />
    </section>
  );
}
