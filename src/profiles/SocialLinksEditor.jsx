import React, { useId, useRef } from "react";
import { Icon } from "@/lib/icons";

const MAX_LINKS = 5;
const PLATFORM_DOMAINS = [
  ["Instagram", ["instagram.com"]],
  ["Facebook", ["facebook.com", "fb.com", "fb.me"]],
  ["TikTok", ["tiktok.com"]],
  ["LinkedIn", ["linkedin.com"]],
  ["YouTube", ["youtube.com", "youtu.be"]],
  ["X", ["x.com", "twitter.com"]],
  ["Threads", ["threads.com", "threads.net"]],
  ["Snapchat", ["snapchat.com"]],
  ["WhatsApp", ["whatsapp.com", "wa.me"]],
  ["Telegram", ["telegram.me", "t.me"]],
  ["Discord", ["discord.com", "discord.gg"]],
  ["GitHub", ["github.com"]],
];

export function socialLinkURL(value) {
  const text = value.trim();
  if (!text || /[\s\\\u0000-\u001f\u007f]/u.test(text)) return null;
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(candidate);
    if (!/^https:\/\/[^/?#]/i.test(candidate) || !url.hostname.includes(".") || url.username || url.password) return null;
    return { value: candidate, hostname: url.hostname.replace(/\.$/, "") };
  } catch {
    return null;
  }
}

export function socialLinkValues(rows) {
  return rows.map(({ url }) => url).filter((url) => url.trim()).map((url) => socialLinkURL(url)?.value);
}

function detectPlatform(value) {
  const link = socialLinkURL(value);
  if (!link) return "";
  const platform = PLATFORM_DOMAINS.find(([, domains]) =>
    domains.some((domain) => link.hostname === domain || link.hostname.endsWith(`.${domain}`)),
  );
  return platform?.[0] || "Website";
}

export function SocialLinksEditor({ rows, onChange, disabled }) {
  const nextId = useRef(rows.length);
  const fieldId = useId();
  const focusRow = useRef(null);
  const addButton = useRef(null);

  function addLink() {
    const id = nextId.current++;
    focusRow.current = id;
    onChange([...rows, { id, url: "", editing: true }]);
  }

  function removeLink(index) {
    focusRow.current = (rows[index + 1] || rows[index - 1])?.id;
    onChange(rows.filter((_, rowIndex) => rowIndex !== index));
    if (focusRow.current === undefined) addButton.current?.focus();
  }

  function updateLink(id, fields) {
    onChange(rows.map((row) => row.id === id ? { ...row, ...fields } : row));
  }

  function setEditing(id, editing) {
    focusRow.current = id;
    updateLink(id, { editing });
  }

  function attachFocus(id, element) {
    if (element && focusRow.current === id) {
      focusRow.current = null;
      element.focus();
    }
  }

  return (
    <fieldset className="signup-social-links" disabled={disabled} aria-labelledby={fieldId + "-title"} aria-describedby={fieldId + "-help"}>
      <legend>
        <span className="signup-social-heading">
          <span id={fieldId + "-title"}>Social links <span className="signup-detail-help">(optional)</span></span>
          <button type="button" className="btn soft signup-social-action" aria-label="Add a link" title="Add a link" ref={addButton} onClick={addLink} disabled={rows.length >= MAX_LINKS}><Icon name="plus" /></button>
        </span>
      </legend>
      <p id={fieldId + "-help"} className="signup-detail-help">Add up to five links to your social profiles.</p>
      {rows.map(({ id, url, editing }, index) => {
        const address = socialLinkURL(url);
        const canSave = Boolean(address && address.value.length <= 512);
        return (
          <div className="auth-field signup-social-link" key={id}>
            <div className="signup-social-link-row">
              {editing ? <input
                ref={(element) => attachFocus(id, element)}
                type="text"
                inputMode="url"
                aria-label={`Social link ${index + 1}`}
                placeholder="e.g. instagram.com/yourname"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                maxLength={512}
                value={url}
                onChange={(event) => updateLink(id, { url: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  if (canSave) setEditing(id, false);
                }}
              /> : <span className="signup-social-address" title={url}>{url}</span>}
              {editing ? (
                <button type="button" className="btn soft signup-social-action" aria-label={`Save social link ${index + 1}`} title="Save link" disabled={!canSave} onClick={() => setEditing(id, false)}><Icon name="check" className="signup-social-tick" /></button>
              ) : (
                <button type="button" className="btn soft signup-social-action" ref={(element) => attachFocus(id, element)} aria-label={`Edit social link ${index + 1}`} title="Edit link" onClick={() => setEditing(id, true)}><Icon name="pencil" /></button>
              )}
              <button type="button" className="btn soft signup-social-action" aria-label={`Remove social link ${index + 1}`} title="Remove link" onClick={() => removeLink(index)}><Icon name="trash" className="signup-social-trash" /></button>
            </div>
            <span className="signup-social-platform" role="status">{detectPlatform(url)}</span>
          </div>
        );
      })}
    </fieldset>
  );
}
