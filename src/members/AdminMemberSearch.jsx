import { UK_TIME_ZONE } from "../../js/time.js";
import React, { useEffect, useId, useRef, useState } from "react";
import { api } from "@/auth/session";
import { Avatar } from "@/components/Avatar";
import { hasCapability } from "../../js/access.js";
import { useConfirmedAction } from "@/auth/identityConfirmation";
import { TimedMessage } from "@/components/TimedMessage";
import { changeChurchRole, getAccountModeration, getAdminMember, getAdminMemberAccessAudit, getChurchRoles, moderateAccount, searchAdminMembers } from "./adminApi";
import { MemberProfileDialog } from "./MemberProfileDialog";
import "./admin-members.css";

const PRIVILEGED_ROLE_OPTIONS = [
  ["staff", "Staff"],
  ["assistant_pastor", "Assistant pastor"],
  ["finance_officer", "Finance officer"],
  ["super_administrator", "Super administrator"],
];
const OPERATIONAL_ROLE_OPTIONS = [["content_editor", "Content editor"]];

function readableRole(role) {
  return String(role || "").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function memberRoleLabels(member, roleByMember) {
  const roles = roleByMember[member.id] || (Array.isArray(member.roles) ? member.roles : (member.role ? [member.role] : []));
  return [...new Set(roles.map((role) => typeof role === "string" ? role : role.role).filter(Boolean).map(readableRole))];
}

function AdminDialog({ title, eyebrow, description, onClose, children }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const dialog = dialogRef.current;
    const focusable = () => dialog?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])') || [];
    const first = focusable()[0];
    document.body.style.overflow = "hidden";
    (first || dialog)?.focus();

    function handleKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }

    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  return (
    <div className="admin-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeRef.current(); }}>
      <section ref={dialogRef} className="admin-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <header className="admin-dialog-header">
          <div>
            {eyebrow && <p className="admin-dialog-eyebrow">{eyebrow}</p>}
            <h2 id={titleId}>{title}</h2>
            {description && <p className="admin-dialog-description">{description}</p>}
          </div>
          <button type="button" className="admin-dialog-close" aria-label="Close dialog" onClick={() => closeRef.current()}>×</button>
        </header>
        <div className="admin-dialog-body">{children}</div>
      </section>
    </div>
  );
}

export function AdminMemberSearch() {
  const runConfirmed = useConfirmedAction();
  const [allowed, setAllowed] = useState(null);
  const [auditAllowed, setAuditAllowed] = useState(false);
  const [roleManageAllowed, setRoleManageAllowed] = useState(false);
  const [privilegedRoleAllowed, setPrivilegedRoleAllowed] = useState(false);
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState([]);
  const [cursor, setCursor] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [panel, setPanel] = useState(null);
  const [memberProfileId, setMemberProfileId] = useState("");
  const [roleByMember, setRoleByMember] = useState({});
  const [detailBusy, setDetailBusy] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [auditEvents, setAuditEvents] = useState([]);
  const [auditCursor, setAuditCursor] = useState("");
  const [auditBusy, setAuditBusy] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [roles, setRoles] = useState([]);
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleError, setRoleError] = useState("");
  const [roleNotice, setRoleNotice] = useState("");
  const [roleToAssign, setRoleToAssign] = useState("staff");
  const [roleReason, setRoleReason] = useState("");
  const [moderationAllowed, setModerationAllowed] = useState(false);
  const [moderation, setModeration] = useState(null);
  const [moderationAction, setModerationAction] = useState("suspend");
  const [moderationUntil, setModerationUntil] = useState("");
  const [moderationReason, setModerationReason] = useState("");
  const [moderationBusy, setModerationBusy] = useState(false);
  const [moderationError, setModerationError] = useState("");
  const [moderationNotice, setModerationNotice] = useState("");

  useEffect(() => {
    let active = true;
    api.request("/api/v1/me/access")
      .then(({ data }) => {
        if (active) {
          setAllowed(hasCapability(data, "members.records.read"));
          setAuditAllowed(hasCapability(data, "members.records.audit.read"));
          const privileged = hasCapability(data, "roles.privileged.manage");
          setPrivilegedRoleAllowed(privileged);
          setRoleManageAllowed(privileged || hasCapability(data, "roles.operational.manage") || hasCapability(data, "roles.manage"));
          setModerationAllowed(hasCapability(data, "accounts.moderate"));
        }
      })
      .catch((e) => { if (active) { setAllowed(false); setError(e.message); } });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (allowed !== true) {
      setMembers([]);
      setCursor("");
      setSelected(null);
      setError("");
      setBusy(false);
      return undefined;
    }
    if (trimmed.length > 0 && trimmed.length < 3) {
      setMembers([]);
      setCursor("");
      setSelected(null);
      setError("");
      setBusy(false);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setBusy(true); setError(""); setMembers([]); setCursor(""); setSelected(null); setDetailError("");
      try {
        const page = await searchAdminMembers(trimmed, { signal: controller.signal });
        setMembers(page.members); setCursor(page.nextCursor);
      } catch (e) {
        if (e.name !== "AbortError") setError(e.message);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [allowed, query]);

  async function more() {
    setBusy(true); setError("");
    try {
      const page = await searchAdminMembers(query, { cursor });
      setMembers((current) => [...current, ...page.members]); setCursor(page.nextCursor);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function showDetails(id, initialPanel = "details") {
    setDetailBusy(true); setDetailError(""); setSelected(null); setPanel(null);
    setAuditEvents([]); setAuditCursor(""); setAuditError("");
    setRoles([]); setRoleError(""); setRoleNotice(""); setRoleReason("");
    setModeration(null); setModerationError(""); setModerationNotice(""); setModerationReason(""); setModerationAction("suspend");
    try {
      const detail = await getAdminMember(id);
      setSelected(detail);
      if (moderationAllowed) setModeration(await getAccountModeration(id));
      if (roleManageAllowed) {
        const currentRoles = await getChurchRoles(id);
        setRoles(currentRoles);
        setRoleByMember((current) => ({ ...current, [id]: currentRoles }));
      }
      setPanel(initialPanel);
    }
    catch (e) { setDetailError(e.message); }
    finally { setDetailBusy(false); }
  }

  function closeDetails() {
    setPanel(null);
    setSelected(null);
    setDetailError("");
  }

  async function updateModeration(event) {
    event.preventDefault();
    if (!selected || !moderationReason.trim()) return;
    setModerationBusy(true); setModerationError(""); setModerationNotice("");
    try {
      const body = { action: moderationAction, reason: moderationReason.trim() };
      if (moderationAction === "suspend") body.suspendedUntil = new Date(moderationUntil).toISOString();
      const next = await runConfirmed(() => moderateAccount(selected.id, body));
      setModeration(next); setModerationReason(""); setModerationNotice(moderationAction === "ban" ? "Account permanently banned." : moderationAction === "restore" ? "Account restored." : "Account suspended.");
    } catch (e) { setModerationError(e.message); }
    finally { setModerationBusy(false); }
  }

  async function updateRole(event, revoke = false) {
    event.preventDefault();
    if (!selected || !roleReason.trim()) return;
    setRoleBusy(true); setRoleError(""); setRoleNotice("");
    try {
      const currentRoles = await runConfirmed(async () => {
        await changeChurchRole(selected.id, { role: roleToAssign, reason: roleReason.trim(), revoke });
        return getChurchRoles(selected.id);
      });
      setRoles(currentRoles);
      setRoleByMember((current) => ({ ...current, [selected.id]: currentRoles }));
      setRoleReason("");
      setRoleNotice(revoke ? "Role revoked." : "Role assigned.");
    } catch (e) {
      setRoleError(e.message);
    }
    finally { setRoleBusy(false); }
  }

  async function revokeRole(role, scope = "") {
    if (!selected || !roleReason.trim()) {
      setRoleError("Enter a reason before revoking a role.");
      return;
    }
    setRoleBusy(true); setRoleError(""); setRoleNotice("");
    try {
      const currentRoles = await runConfirmed(async () => {
        await changeChurchRole(selected.id, { role, scope, reason: roleReason.trim(), revoke: true });
        return getChurchRoles(selected.id);
      });
      setRoles(currentRoles);
      setRoleByMember((current) => ({ ...current, [selected.id]: currentRoles }));
      setRoleReason("");
      setRoleNotice("Role revoked.");
    } catch (e) {
      setRoleError(e.message);
    }
    finally { setRoleBusy(false); }
  }

  async function showAudit(id, cursor = "") {
    setAuditBusy(true); setAuditError("");
    if (!cursor) setAuditEvents([]);
    try {
      const page = await getAdminMemberAccessAudit(id, { cursor });
      setAuditEvents((current) => cursor ? [...current, ...page.events] : page.events);
      setAuditCursor(page.nextCursor);
    } catch (e) { setAuditError(e.message); }
    finally { setAuditBusy(false); }
  }

  return (
    <section className="screen active admin-members" aria-label="Member administration">
      <h1>Member lookup</h1>
      <p>All verified members are listed below, including restricted accounts. Use search to filter the roster, or load the next page.</p>
      {allowed === null && <p role="status">Checking member lookup access…</p>}
      {allowed === false && <p role="alert">{error || "You do not have permission to search member records."}</p>}
      {allowed && <>
        <form className="admin-members-search" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor="member-search">Search by name or email</label>
          <div className="admin-members-search-row">
            <input id="member-search" type="search" minLength={3} maxLength={100} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Start typing a name or email…" autoComplete="off" />
          </div>
          <small className="admin-members-search-hint">All members load automatically. Type at least 3 characters to filter the roster.</small>
        </form>
        {error && <p role="alert">{error}</p>}
        {busy && <p role="status">Searching members…</p>}
        {!busy && !error && members.length === 0 && <p>{query ? "No matching members were found." : "No verified members were found."}</p>}
        <div className="admin-member-table-wrap">
          <table className="admin-member-table">
            <caption className="sr-only">Member role administration</caption>
            <thead><tr><th scope="col">Member</th><th scope="col">Role</th><th scope="col" className="admin-member-actions-heading">Actions</th></tr></thead>
            <tbody>{members.map((member) => {
              const rolesForMember = memberRoleLabels(member, roleByMember);
              return <tr key={member.id}>
                <td>
                  <div className="admin-member-identity">
                    <Avatar name={`${member.firstName} ${member.lastName}`} src={member.avatar?.url || member.avatarUrl} size={44} />
                    <div><strong>{member.firstName} {member.lastName}</strong><small>{member.joinedAt ? `Joined ${new Date(member.joinedAt).toLocaleDateString("en-GB", { timeZone: UK_TIME_ZONE })}` : "Church member"}</small></div>
                  </div>
                </td>
                <td><div className="admin-member-role-list">{rolesForMember.length ? rolesForMember.map((role) => <span className="admin-member-role" key={role}>{role}</span>) : <span className="admin-member-role member">Member</span>}</div></td>
                <td><div className="admin-member-actions"><button type="button" className="btn soft" disabled={detailBusy} onClick={() => showDetails(member.id)}>View member details</button>{roleManageAllowed && <button type="button" className="btn gold" disabled={detailBusy} onClick={() => showDetails(member.id, "roles")}>Assign role</button>}</div></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        {detailBusy && <p role="status">Loading member details…</p>}
        {detailError && <p role="alert">{detailError}</p>}
        {selected && panel === "details" && <AdminDialog
          title={`${selected.firstName} ${selected.lastName}`}
          eyebrow="Member details"
          description="Member contact details and administrative actions."
          onClose={closeDetails}
        >
          <section className="admin-member-detail" role="region" aria-label="Member details">
            <dl className="admin-member-detail-list">
              <div><dt>Email</dt><dd>{selected.email}</dd></div>
              <div><dt>Joined</dt><dd>{new Date(selected.joinedAt).toLocaleDateString("en-GB", { timeZone: UK_TIME_ZONE })}</dd></div>
              {moderation && <div><dt>Account status</dt><dd>{moderation.bannedAt ? "Permanently banned" : moderation.suspendedUntil ? `Suspended until ${new Date(moderation.suspendedUntil).toLocaleString("en-GB")}` : "Active"}</dd></div>}
            </dl>
            <p className="admin-member-detail-note">Members manage their own names from My account.</p>
            <div className="admin-dialog-actions">
              {moderationAllowed && <button type="button" className="btn gold" onClick={() => setPanel("moderation")}>Manage account access</button>}
              {roleManageAllowed && <button type="button" className="btn soft" onClick={() => setPanel("roles")}>Manage church roles</button>}
              <button type="button" className="btn soft" onClick={() => { const id = selected.id; closeDetails(); setMemberProfileId(id); }}>View member profile</button>
              {auditAllowed && <button type="button" className="btn soft" onClick={() => { setPanel("audit"); void showAudit(selected.id); }}>Review member record history</button>}
            </div>
          </section>
        </AdminDialog>}

        {selected && panel === "moderation" && <AdminDialog
          title="Account access"
          eyebrow={selected.firstName + " " + selected.lastName}
          description="Suspend, ban, or restore this member's access."
          onClose={closeDetails}
        >
          <section className="admin-member-roles" aria-label="Account access controls">
            <p>{moderation?.bannedAt ? "Permanently banned" : moderation?.suspendedUntil ? `Suspended until ${new Date(moderation.suspendedUntil).toLocaleString("en-GB")}` : "Active"}</p>
            <form onSubmit={updateModeration}>
              <label htmlFor="account-moderation-action">Action<select id="account-moderation-action" value={moderationAction} onChange={(e) => setModerationAction(e.target.value)}><option value="suspend">Suspend temporarily</option><option value="ban">Permanently ban</option><option value="restore">Restore access</option></select></label>
              {moderationAction === "suspend" && <label htmlFor="account-moderation-until">Suspended until<input id="account-moderation-until" type="datetime-local" required value={moderationUntil} onChange={(e) => setModerationUntil(e.target.value)} /></label>}
              <label htmlFor="account-moderation-reason">Reason<input id="account-moderation-reason" required maxLength={500} value={moderationReason} onChange={(e) => setModerationReason(e.target.value)} placeholder="Why is this action needed?" /></label>
              <TimedMessage message={moderationNotice} /><TimedMessage tone="error" message={moderationError} />
              <small>Applying a restriction immediately signs the account out of all devices.</small>
              <div className="admin-dialog-actions">
                <button type="button" className="btn soft admin-dialog-back" onClick={() => setPanel("details")}>Back</button>
                <button className="btn gold" disabled={moderationBusy || !moderationReason.trim() || (moderationAction === "suspend" && !moderationUntil)}>{moderationBusy ? "Saving…" : "Apply access change"}</button>
              </div>
            </form>
          </section>
        </AdminDialog>}

        {selected && panel === "roles" && <AdminDialog
          title="Church roles"
          eyebrow={selected.firstName + " " + selected.lastName}
          description="Assign or revoke a church responsibility."
          onClose={closeDetails}
        >
          <section className="admin-member-roles" aria-label="Assign church role">
            {roles.length > 0 ? <ul>{roles.map((assignment) => <li key={`${assignment.role}:${assignment.scope}`}><span>{assignment.role.replaceAll("_", " ")}{assignment.scope ? ` · ${assignment.scope}` : ""}</span><button className="btn soft" type="button" disabled={roleBusy || !roleReason.trim()} onClick={() => void revokeRole(assignment.role, assignment.scope)}>Revoke</button></li>)}</ul> : <p>No elevated roles assigned.</p>}
            <form onSubmit={(event) => updateRole(event)}>
              <label htmlFor="admin-member-role">Role<select id="admin-member-role" value={roleToAssign} onChange={(event) => setRoleToAssign(event.target.value)}>{(privilegedRoleAllowed ? [...PRIVILEGED_ROLE_OPTIONS, ...OPERATIONAL_ROLE_OPTIONS] : OPERATIONAL_ROLE_OPTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label htmlFor="admin-member-role-reason">Reason<input id="admin-member-role-reason" required maxLength={500} value={roleReason} onChange={(event) => setRoleReason(event.target.value)} placeholder="Why is this role needed?" /></label>
              <TimedMessage message={roleNotice} />
              <TimedMessage tone="error" message={roleError} />
              <small>Protected roles also require the selected member to have verified MFA. You will be asked to confirm when you save.</small>
              <div className="admin-dialog-actions">
                <button type="button" className="btn soft admin-dialog-back" onClick={() => setPanel("details")}>Back</button>
                <button className="btn gold" disabled={roleBusy || !roleReason.trim()}>{roleBusy ? "Saving…" : "Assign role"}</button>
              </div>
            </form>
          </section>
        </AdminDialog>}

        {selected && panel === "audit" && <AdminDialog
          title="Member record history"
          eyebrow={selected.firstName + " " + selected.lastName}
          description="Review who accessed this member's sensitive record and why."
          onClose={closeDetails}
        >
          <section aria-label="Member email access history">
            {auditBusy && <p role="status">Loading access history…</p>}
            {auditError && <p role="alert">{auditError}</p>}
            {!auditBusy && !auditError && auditEvents.length === 0 && <p>No record access history was found.</p>}
            {auditEvents.length > 0 && <div className="admin-audit-table-wrap">
              <table className="admin-audit-table">
                <caption className="sr-only">Member record access history</caption>
                <thead><tr><th scope="col">Action</th><th scope="col">Staff account</th><th scope="col">Fields accessed</th><th scope="col">Reason</th><th scope="col">Date</th></tr></thead>
                <tbody>{auditEvents.map((event) => <tr key={event.id}>
                  <td><span className="admin-audit-action">{event.action.replaceAll("_", " ")}</span></td>
                  <td><code>{event.actorId}</code></td>
                  <td><div className="admin-audit-fields">{event.sensitiveFields.map((field) => <span key={field}>{field}</span>)}</div></td>
                  <td>{event.reason || "—"}</td>
                  <td><time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString("en-GB", { timeZone: UK_TIME_ZONE })}</time></td>
                </tr>)}</tbody>
              </table>
            </div>}
            <div className="admin-dialog-actions">
              <button type="button" className="btn soft admin-dialog-back" onClick={() => setPanel("details")}>Back</button>
              {auditCursor && <button className="btn soft" disabled={auditBusy} onClick={() => showAudit(selected.id, auditCursor)}>Load more access history</button>}
            </div>
          </section>
        </AdminDialog>}
        {cursor && <button className="btn soft" disabled={busy} onClick={more}>Load more members</button>}
        {memberProfileId && <MemberProfileDialog memberId={memberProfileId} onClose={() => setMemberProfileId("")} />}
      </>}
    </section>
  );
}
