import { UK_TIME_ZONE } from "../../js/time.js";
import React, { useEffect, useRef, useState } from "react";
import { TimedMessage } from "@/components/TimedMessage";
import { useSearchParams } from "react-router-dom";
import { api } from "@/auth/session";
import { useSession } from "@/auth/session";
import { AccountLink } from "@/auth/guestPrompt";
import { safeImageUrl, safeUrl, youtubeEmbedUrl } from "@/lib/sanitize";
import { hasCapability } from "../../js/access.js";
import { deleteSermonNote, getSermonNote, getSermonProgress, listPublishedSermonSeries, saveSermonNote, saveSermonProgress } from "@/sermons/api";

function formatPlaybackTime(seconds) {
  const value = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(value / 60);
  return `${minutes}:${String(value % 60).padStart(2, "0")}`;
}

function attachmentTypeLabel(items = []) {
  const types = new Set();
  for (const item of items) {
    if (item.contentType?.startsWith("audio/")) types.add("Audio");
    else if (item.contentType?.startsWith("video/")) types.add("Video");
    // Images are displayed in the sermon detail, but do not need a card label.
  }
  return [...types].join(" · ");
}

function AttachmentList({ items = [], resumeAt = 0, onPlaybackPosition = () => {} }) {
  const mediaRefs = useRef(new Map());
  useEffect(() => {
    for (const media of mediaRefs.current.values()) {
      if (resumeAt > 0 && media.readyState >= 1 && resumeAt < media.duration && Math.abs(media.currentTime - resumeAt) > 1) media.currentTime = resumeAt;
    }
  }, [resumeAt]);
  return <div className="sermon-attachments">{items.map((item) => {
    const url = safeUrl(item.url);
    if (url === "#") return null;
    if (item.contentType?.startsWith("image/")) return <img key={item.id} src={url} alt="Sermon attachment" loading="lazy" />;
    if (item.contentType?.startsWith("audio/")) return <audio key={item.id} ref={(element) => { if (element) mediaRefs.current.set(item.id, element); else mediaRefs.current.delete(item.id); }} src={url} controls preload="metadata" aria-label="Sermon audio" onLoadedMetadata={(event) => { if (resumeAt > 0 && resumeAt < event.currentTarget.duration) event.currentTarget.currentTime = resumeAt; }} onTimeUpdate={(event) => onPlaybackPosition(event.currentTarget.currentTime)} onPause={(event) => onPlaybackPosition(event.currentTarget.currentTime, true)} />;
    if (item.contentType?.startsWith("video/")) return <video key={item.id} ref={(element) => { if (element) mediaRefs.current.set(item.id, element); else mediaRefs.current.delete(item.id); }} src={url} controls playsInline preload="metadata" aria-label="Sermon video" onLoadedMetadata={(event) => { if (resumeAt > 0 && resumeAt < event.currentTarget.duration) event.currentTarget.currentTime = resumeAt; }} onTimeUpdate={(event) => onPlaybackPosition(event.currentTarget.currentTime)} onPause={(event) => onPlaybackPosition(event.currentTarget.currentTime, true)} />;
    return null;
  })}</div>;
}
export default function WordScreen() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const { profile } = useSession();
  const [query, setQuery] = useState(initialQuery),
    [seriesFilter, setSeriesFilter] = useState(""),
    [seriesOptions, setSeriesOptions] = useState([]),
    [seriesError, setSeriesError] = useState(""),
    [items, setItems] = useState([]),
    [cursor, setCursor] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [selected, setSelected] = useState(null),
    [memberProgress, setMemberProgress] = useState(0),
    [memberNote, setMemberNote] = useState(""),
    [noteExists, setNoteExists] = useState(false),
    [memberBusy, setMemberBusy] = useState(false),
    [memberError, setMemberError] = useState(""),
    [memberStatus, setMemberStatus] = useState(""),
    [canManageSermons, setCanManageSermons] = useState(false);
  const lastProgressWrite = useRef({ seconds: 0, at: 0 });
  async function load(next = "", searchQuery = query) {
    setBusy(true);
    setError("");
    try {
      const qs = new URLSearchParams({ limit: "20", query: searchQuery });
      if (seriesFilter) qs.set("series", seriesFilter);
      if (next) qs.set("cursor", next);
      const result = await api.request("/api/v1/sermons?" + qs, {
        public: true,
      });
      setItems((old) => (next ? [...old, ...result.data] : result.data));
      setCursor(result.meta?.nextCursor || "");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    setQuery(initialQuery);
    setSelected(null);
    void load("", initialQuery);
  }, [initialQuery]);
  useEffect(() => {
    let live = true;
    api.request("/api/v1/me/access")
      .then(({ data }) => { if (live) setCanManageSermons(hasCapability(data, "sermons.manage")); })
      .catch(() => { if (live) setCanManageSermons(false); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    let live = true;
    listPublishedSermonSeries()
      .then((result) => { if (live) setSeriesOptions(Array.isArray(result) ? result : []); })
      .catch((e) => { if (live) setSeriesError(e.message || "Published series are unavailable."); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    let live = true;
    if (!selected || !profile) {
      setMemberProgress(0);
      setMemberNote("");
      setNoteExists(false);
      setMemberError("");
      return () => { live = false; };
    }
    setMemberBusy(true);
    setMemberProgress(0);
    setMemberNote("");
    setNoteExists(false);
    setMemberError("");
    setMemberStatus("");
    Promise.all([getSermonProgress(selected.id), getSermonNote(selected.id)])
      .then(([progress, note]) => {
        if (!live) return;
        const position = progress?.positionSeconds || 0;
        setMemberProgress(position);
        lastProgressWrite.current = { seconds: position, at: Date.now() };
        setMemberNote(note?.body || "");
        setNoteExists(Boolean(note));
      })
      .catch((e) => { if (live) setMemberError(e.message || "Could not load your sermon notes and progress."); })
      .finally(() => { if (live) setMemberBusy(false); });
    return () => { live = false; };
  }, [selected?.id, profile?.id]);
  async function open(id) {
    setBusy(true);
    setError("");
    try {
      setSelected(
        (
          await api.request("/api/v1/sermons/" + encodeURIComponent(id), {
            public: true,
          })
        ).data,
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function updatePlaybackPosition(seconds, force = false) {
    if (!profile || !selected || !Number.isFinite(seconds)) return;
    const position = Math.max(0, Math.floor(seconds));
    setMemberProgress(position);
    const previous = lastProgressWrite.current;
    if (!force && (Math.abs(position - previous.seconds) < 10 || Date.now() - previous.at < 5000)) return;
    lastProgressWrite.current = { seconds: position, at: Date.now() };
    try {
      await saveSermonProgress(selected.id, position);
      setMemberStatus("Playback progress saved.");
      setMemberError("");
    } catch (e) {
      setMemberError(e.message || "Could not save playback progress.");
    }
  }
  async function saveNote(event) {
    event.preventDefault();
    if (!selected || !memberNote.trim()) return;
    setMemberBusy(true); setMemberError(""); setMemberStatus("");
    try {
      await saveSermonNote(selected.id, memberNote);
      setNoteExists(true); setMemberStatus("Note saved.");
    } catch (e) { setMemberError(e.message || "Could not save your note."); }
    finally { setMemberBusy(false); }
  }
  async function removeNote() {
    if (!selected) return;
    setMemberBusy(true); setMemberError(""); setMemberStatus("");
    try {
      await deleteSermonNote(selected.id);
      setMemberNote(""); setNoteExists(false); setMemberStatus("Note deleted.");
    } catch (e) { setMemberError(e.message || "Could not delete your note."); }
    finally { setMemberBusy(false); }
  }
  return (
    <section className="screen active word-screen" aria-label="Sermons and media">
      <header className="word-heading">
        <p className="group-eyebrow">GROW IN THE WORD</p>
        <h1>Word Hub</h1>
        <p className="word-intro">Teaching and encouragement for your everyday walk.</p>
        <nav className="word-shortcuts" aria-label="Word resources">
          <AccountLink to="/devotionals"><span>Read devotionals</span><span aria-hidden="true">↗</span></AccountLink>
          <a href="#/bible"><span>Open Bible</span><span aria-hidden="true">↗</span></a>
        </nav>
        <div className="word-utility-links"><AccountLink to="/pastors">Book a pastor <span aria-hidden="true">→</span></AccountLink>
        {canManageSermons && <a href="#/admin/sermons">Sermon publishing <span aria-hidden="true">→</span></a>}</div>
      </header>
      {error && <p role="alert">{error}</p>}
      {selected ? (
        <article className="card sermon sermon-detail">
          <button className="btn soft" onClick={() => setSelected(null)}>
            Back to sermons
          </button>
          <h2>{selected.title}</h2>
          <SermonDate value={selected.preachedAt} />
          {safeImageUrl(selected.imageUrl) && <img className="sermon-image sermon-detail-image" src={safeImageUrl(selected.imageUrl)} alt={selected.title} loading="lazy" referrerPolicy="no-referrer" />}
          <p>{selected.summary}</p>
          <p>{selected.speaker}</p>
          {profile && <section className="sermon-member-tools" aria-label="Your sermon progress and notes">
            <h3>Your sermon notes</h3>
            <TimedMessage tone="error" message={memberError} />
            <TimedMessage message={memberStatus} />
            {memberProgress > 0 && <p>Resume at {formatPlaybackTime(memberProgress)}</p>}
            <form onSubmit={saveNote}>
              <label htmlFor="private-sermon-notes">Private sermon notes</label>
              <textarea id="private-sermon-notes" aria-label="Private sermon notes" maxLength={10000} value={memberNote} onChange={(event) => setMemberNote(event.target.value)} />
              <div className="sermon-member-actions">
                <button className="btn soft" type="submit" disabled={memberBusy || !memberNote.trim()}>{memberBusy ? "Saving…" : "Save note"}</button>
                {noteExists && <button className="btn soft" type="button" disabled={memberBusy} onClick={() => void removeNote()}>Delete note</button>}
              </div>
            </form>
          </section>}
          {youtubeEmbedUrl(selected.videoUrl) && <div className="sermon-video"><iframe title={`${selected.title} video`} src={youtubeEmbedUrl(selected.videoUrl)} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>}
          {selected.videoUrl && safeUrl(selected.videoUrl) !== "#" && (
            <a
              className="btn gold"
              href={safeUrl(selected.videoUrl)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Watch sermon
            </a>
          )}
          <AttachmentList items={selected.attachments} resumeAt={memberProgress} onPlaybackPosition={(seconds, force) => void updatePlaybackPosition(seconds, force)} />
        </article>
      ) : (
        <>
          <form
            className="sermon-search word-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              void load();
            }}
          >
            <div className="word-query-field"><label htmlFor="sermon-query">Search sermons</label>
            <input
              id="sermon-query"
              type="search"
              placeholder="Title, speaker, or topic"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            /></div>
            <button className="btn gold word-search-submit" aria-label="Search sermons" disabled={busy}>Search</button>
            <div className="word-series-field"><label htmlFor="sermon-series">Sermon series</label>
            <select id="sermon-series" value={seriesFilter} onChange={(event) => setSeriesFilter(event.target.value)}>
              <option value="">All series</option>
              {seriesOptions.map((series) => <option key={series.name} value={series.name}>{series.name} ({series.sermonCount})</option>)}
            </select></div>
          </form>
          {seriesError && <p role="alert">{seriesError}</p>}
          {!busy && !items.length && <p>No published sermons yet.</p>}
          {items.map((s) => (
            <article key={s.id} className="card sermon sermon-library-card">
              <div className="sermon-card-media">
                {safeImageUrl(s.imageUrl) ? <img className="sermon-image" src={safeImageUrl(s.imageUrl)} alt={s.title} loading="lazy" referrerPolicy="no-referrer" /> : <div className="sermon-card-fallback">WORD</div>}
                <span className="sermon-card-type">SERMON</span>
              </div>
              <div className="sermon-card-body">
                <div className="sermon-card-meta"><span>{s.speaker || "City4Christ teaching team"}</span>{attachmentTypeLabel(s.attachments) && <span>{attachmentTypeLabel(s.attachments)}</span>}</div>
                <h2>{s.title}</h2>
                <SermonDate value={s.preachedAt} />
                <p>{s.summary || "A message to help you grow in faith and walk with Christ."}</p>
                <div className="sermon-card-footer"><span>{s.attachments?.length || 0} media {s.attachments?.length === 1 ? "item" : "items"}</span><button className="btn gold" disabled={busy} onClick={() => open(s.id)}>Open sermon <span aria-hidden="true">→</span></button></div>
              </div>
            </article>
          ))}
          {cursor && (
            <button
              className="btn soft"
              disabled={busy}
              onClick={() => load(cursor)}
            >
              Load more sermons
            </button>
          )}
        </>
      )}
      {busy && <p role="status">Loading sermons…</p>}
    </section>
  );
}

function SermonDate({ value }) {
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  return <time className="sermon-date" dateTime={value}>Preached {new Intl.DateTimeFormat("en-GB", { timeZone: UK_TIME_ZONE, dateStyle: "long" }).format(new Date(value))}</time>;
}
