import React, { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { Icon } from "@/lib/icons";
import "./guest-community-prompt.css";

const SEEN_KEY = "city4christ:guest-community-prompt-seen";
let shownThisLoad = false;

export function GuestCommunityPrompt() {
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    if (shownThisLoad) return;
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
    } catch {
      // Browsers that restrict storage still remember the prompt for this app load.
    }

    dialogRef.current.showModal();
    titleRef.current.focus();
    shownThisLoad = true;
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      // In-memory state covers navigation while storage is unavailable.
    }
  }, []);

  const continueBrowsing = () => dialogRef.current.close();

  return (
    <dialog
      ref={dialogRef}
      className="guest-community-prompt"
      aria-labelledby="guest-community-title"
      aria-describedby="guest-community-description"
    >
      <button
        className="guest-community-close"
        type="button"
        aria-label="Close prompt"
        onClick={continueBrowsing}
      >
        <Icon name="close" />
      </button>
      <img className="guest-community-logo" src="/assets/images/logo.jpeg" alt="" />
      <h2 id="guest-community-title" ref={titleRef} tabIndex={-1}>Want to see more?</h2>
      <p id="guest-community-description">
        Become part of our community. Say Amen, join the conversation, and message other members.
      </p>
      <div className="guest-community-actions">
        <Link className="guest-community-action" to="/login" state={{ from: location }}>
          Log in
        </Link>
        <Link className="guest-community-action guest-community-signup" to="/signup" state={{ from: location }}>
          Sign up
        </Link>
      </div>
      <button className="guest-community-browse" type="button" onClick={continueBrowsing}>
        Continue browsing
      </button>
    </dialog>
  );
}
