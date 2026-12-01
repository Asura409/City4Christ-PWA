import React, { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { TimedMessage } from "@/components/TimedMessage";
import { getMemberProfile } from "./directoryApi";
import "./member-profile.css";

function postDate(value) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

const birthdayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

export function MemberProfileDialog({ memberId, onClose }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const panelRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setProfile(null);
    getMemberProfile(memberId, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setProfile(data);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message || "Could not load this profile.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [memberId]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const panel = panelRef.current;
    const focusable = () => panel?.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])') || [];
    document.body.style.overflow = "hidden";
    (focusable()[0] || panel)?.focus();

    function onKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  return (
    <div className="member-profile-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={panelRef} className="member-profile-dialog" role="dialog" aria-modal="true" aria-labelledby="member-profile-title" tabIndex={-1}>
        <header className="member-profile-head">
          {profile ? (
            <>
              <Avatar name={`${profile.firstName} ${profile.lastName}`} src={profile.avatar?.url} size={72} />
              <div>
                <p className="group-eyebrow">CITY4CHRIST MEMBER</p>
                <h2 id="member-profile-title">{profile.firstName} {profile.lastName}</h2>
                <p>{profile.joinedAt ? `Member since ${new Date(profile.joinedAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}` : "City4Christ member"}</p>
              </div>
            </>
          ) : <h2 id="member-profile-title">Member profile</h2>}
          <button type="button" className="member-profile-close" aria-label="Close member profile" onClick={onClose}>×</button>
        </header>
        <div className="member-profile-body">
          {loading && <p role="status">Loading profile…</p>}
          <TimedMessage tone="error" message={error} />
          {profile && <>
            {profile.birthday && (
              <p>Birthday <time dateTime={`--${profile.birthday}`}>{birthdayFormat.format(new Date(`2000-${profile.birthday}T00:00:00Z`))}</time></p>
            )}
            <section className="member-profile-bio" aria-label="About this member">
              <p className="group-eyebrow">ABOUT</p>
              <p>{profile.bio?.trim() || "This member has not added a bio yet."}</p>
            </section>
            <section className="member-profile-posts" aria-label="Recent posts">
              <div className="member-profile-section-head"><p className="group-eyebrow">RECENT POSTS</p><span>{profile.posts?.length || 0}</span></div>
              {profile.posts?.length ? profile.posts.map((post) => (
                <article className="member-profile-post" key={post.id}>
                  <time dateTime={post.createdAt}>{postDate(post.createdAt)}</time>
                  <p>{post.body}</p>
                  <small>{post.amenCount || 0} amen{(post.amenCount || 0) === 1 ? "" : "s"} · {post.commentCount || 0} comment{(post.commentCount || 0) === 1 ? "" : "s"}</small>
                </article>
              )) : <p className="member-profile-empty">No church-wide posts yet.</p>}
            </section>
          </>}
        </div>
      </section>
    </div>
  );
}
