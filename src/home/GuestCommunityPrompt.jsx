import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/lib/icons";
import "./guest-community-prompt.css";

export function GuestCommunityPrompt({ from, onDismiss }) {
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  useEffect(() => {
    dialogRef.current.showModal();
    titleRef.current.focus();
  }, []);

  const continueBrowsing = () => dialogRef.current.close();

  return (
    <dialog
      ref={dialogRef}
      className="guest-community-prompt"
      onClose={onDismiss}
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
        <Link className="guest-community-action" to="/login" state={{ from }} onClick={onDismiss}>
          Log in
        </Link>
        <Link className="guest-community-action guest-community-signup" to="/signup" state={{ from }} onClick={onDismiss}>
          Sign up
        </Link>
      </div>
      <button className="guest-community-browse" type="button" onClick={continueBrowsing}>
        Continue browsing
      </button>
    </dialog>
  );
}
