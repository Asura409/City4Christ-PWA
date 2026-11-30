import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Link, parsePath, useLocation } from "react-router-dom";
import { GuestCommunityPrompt } from "@/home/GuestCommunityPrompt";
import { useSession } from "./session";

const GuestPromptContext = createContext(null);

export function GuestPromptProvider({ children }) {
  const [from, setFrom] = useState(null);
  const { profile, loading } = useSession();
  const { key } = useLocation();
  useEffect(() => setFrom(null), [key, profile?.id]);
  const close = () => setFrom(null);
  return (
    <GuestPromptContext.Provider value={setFrom}>
      {children}
      {from && !profile && !loading && (
        <GuestCommunityPrompt from={from} onDismiss={close} />
      )}
    </GuestPromptContext.Provider>
  );
}

export function useAccountAccess() {
  const showPrompt = useContext(GuestPromptContext);
  const { profile } = useSession();
  const location = useLocation();

  return useCallback((destination = location) => {
    if (profile) return true;
    showPrompt(typeof destination === "string" ? parsePath(destination) : destination);
    return false;
  }, [location, profile, showPrompt]);
}

export function AccountLink({ to, onClick, ...props }) {
  const requireAccount = useAccountAccess();

  function handleClick(event) {
    onClick?.(event);
    if (
      event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      (props.target && props.target !== "_self")
    ) return;
    if (!requireAccount(to)) event.preventDefault();
  }

  return <Link {...props} to={to} onClick={handleClick} />;
}
