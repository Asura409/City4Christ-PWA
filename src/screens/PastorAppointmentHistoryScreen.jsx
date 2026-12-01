import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshButton } from "@/components/RefreshButton";
import { dateLabel } from "@/pastoral/api";
import { ListState, usePastoralList } from "@/pastoral/usePastoralList";
import "./pastor-appointment-history.css";

export default function PastorAppointmentHistoryScreen() {
  const [revision, setRevision] = useState(0);
  const [selection, setSelection] = useState(null);
  const detailRef = useRef(null);
  const triggerRef = useRef(null);
  const state = usePastoralList("/api/v1/me/pastoral/bookings/history", revision);
  const selected = !state.error && state.items.find((booking) => booking.id === selection);

  useEffect(() => {
    if (selected) detailRef.current?.focus();
  }, [selected?.id]);

  function refresh() {
    setSelection(null);
    setRevision((current) => current + 1);
  }

  function closeNotes() {
    triggerRef.current?.focus();
    setSelection(null);
  }

  return (
    <section className="screen active pastor-history-screen" aria-labelledby="pastor-history-title">
      <header className="pastor-history-heading">
        <div>
          <Link to="/pastor-dashboard">← Pastor dashboard</Link>
          <h1 id="pastor-history-title">Past appointments</h1>
        </div>
        <RefreshButton className="btn soft" onClick={refresh} label="Refresh past appointments" disabled={state.busy} />
      </header>
      {!state.error && state.items.length > 0 && (
        <div className="pastor-history-grid">
          <div className="pastor-history-list" aria-label="Past appointment history">
            {state.items.map((booking) => (
              <button
                key={booking.id}
                type="button"
                className="pastor-history-record"
                aria-pressed={selection === booking.id}
                onClick={(event) => {
                  triggerRef.current = event.currentTarget;
                  setSelection(booking.id);
                }}
              >
                <strong>{booking.memberFirstName} {booking.memberLastName}</strong>
                <span>{dateLabel(booking.startsAt, booking.timeZone)}</span>
                <small>{booking.status.replaceAll("_", " ")}</small>
              </button>
            ))}
          </div>
          {selected ? (
            <section className="pastor-history-notes" aria-labelledby="pastor-history-notes-title" ref={detailRef} tabIndex={-1}>
              <header>
                <div>
                  <h2 id="pastor-history-notes-title">{selected.memberFirstName} {selected.memberLastName}</h2>
                  <p>{dateLabel(selected.startsAt, selected.timeZone)}</p>
                </div>
                <button className="btn soft" type="button" onClick={closeNotes}>Close notes</button>
              </header>
              <article>
                <h3>Member’s note</h3>
                <p>{selected.memberNote || "No member note."}</p>
              </article>
              <article>
                <h3>Private pastoral note</h3>
                <small>Only you can see this note.</small>
                <p>{selected.pastorNote || "No private note saved."}</p>
              </article>
            </section>
          ) : (
            <p className="pastor-history-notes">Choose an appointment to view its notes.</p>
          )}
        </div>
      )}
      {!state.busy && !state.error && state.items.length === 0 && <p>No past appointments yet.</p>}
      <ListState state={state} />
    </section>
  );
}
