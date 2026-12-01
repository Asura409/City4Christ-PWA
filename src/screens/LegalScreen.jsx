import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { SIGNUP_AGREEMENT_VERSION } from "../../js/signup-agreement.js";
import "./legal.css";

const contact = <a href="mailto:info@city4christ.org">info@city4christ.org</a>;
const privacyTitle = "Privacy Policy";
const termsTitle = "Terms of Service";

function PrivacyPolicy() {
  return (
    <>
      <h2>Who we are</h2>
      <p>City4Christ runs this app to share church resources and help people connect. For questions about your information, contact {contact}.</p>
      <h2>What we collect and why</h2>
      <ul>
        <li>We use your name, email, account security details and sign-up confirmation to create and protect your account. If you choose Google sign-in, Google supplies your account identifier, email and name. We do not receive your Google password.</li>
        <li>We collect your phone number for church contact and keep your occupation, gender assigned at birth, and relationship status with your account as private registration details. Any social profile links you choose to add are also private. These details do not appear in the member directory.</li>
        <li>We use the information you choose to share, such as a profile photo, posts, messages, event RSVPs, prayer requests and pastoral bookings, to provide those features. Prayer and care requests may contain sensitive information, such as religious beliefs or health details. Share only what you are comfortable sharing and have permission to share.</li>
        <li>If you use the optional visitor form, we use the contact details you submit to follow up about your visit with your permission. The form explains how to withdraw that permission.</li>
        <li>We use necessary cookies and browser storage to keep you signed in, remember settings and support the app. We use limited service records to diagnose problems, protect accounts and moderate the community.</li>
      </ul>
      <h2>Who can see your information</h2>
      <p>Anyone can read church-wide posts, including your display name and any media you attach. Group posts are visible to people with access to that group. Messages are shared with the people in the conversation. Check the audience shown when posting a prayer request. Authorized staff may access information needed for pastoral care, visitor follow-up, safeguarding or resolving a report.</p>
      <p>Hosting, file storage, email and notification providers help us operate the app. If you choose to use an external service, such as Google, a video provider or our giving provider, that service also handles information under its own privacy policy.</p>
      <h2>How long we keep information</h2>
      <p>We keep account and service information while it is needed to provide the app. We may keep limited records longer when needed to resolve reports, protect people or meet legal obligations. Visitor contact details are kept for up to 90 days under the notice shown on that form.</p>
      <h2>Your choices and rights</h2>
      <p>You can edit your profile, change directory visibility or request account deletion from your account settings. Email {contact} to ask for access, correction or deletion, or to exercise other rights that apply to you. You can also raise a concern with the <a href="https://ico.org.uk/make-a-complaint/">UK Information Commissioner’s Office</a>.</p>
      <h2>Young people</h2>
      <p>Accounts are for people aged 13 or over. We use your date of birth to check the minimum age and keep the full date privately on your account. If you choose to share your birthday, signed-in members who can view your directory profile see only the day and month. You can turn birthday sharing off in your profile. If you think someone under 13 has created an account, contact {contact}.</p>
    </>
  );
}

function TermsOfService() {
  return (
    <>
      <h2>Using City4Christ</h2>
      <p>You must be at least 13 to create an account. Use accurate details, keep your account secure and tell us if you think someone else has used it. You can browse public parts of the app without an account.</p>
      <h2>Taking part in the community</h2>
      <p>Treat others with respect. Do not harass, threaten, impersonate or exploit anyone, share someone else’s private information without permission, send spam or post unlawful content. Use the in-app report controls where available or contact {contact} if something concerns you.</p>
      <h2>What you share</h2>
      <p>You keep ownership of what you post. By sharing it, you give City4Christ permission to store and display it to the audience you choose so the app can work. Church-wide posts are public. Share only material you have permission to use.</p>
      <h2>Moderation and account access</h2>
      <p>We may remove content or restrict accounts to protect people, enforce these terms or meet legal obligations. Contact {contact} if you think we made a mistake. You can request deletion through your account settings.</p>
      <h2>External services and help</h2>
      <p>External services, including online giving, video and Google sign-in, have their own terms. Pastoral resources are for church support. If you are in immediate danger, contact your local emergency services.</p>
      <h2>Changes and contact</h2>
      <p>We may update the app and these terms. We will identify the current version and tell you about important changes. Your rights under applicable law still apply. Email {contact} with questions.</p>
    </>
  );
}

export default function LegalScreen({ privacy = false }) {
  return (
    <main className="legal-page legal-document">
      <header>
        <Link to="/home">City4Christ Home</Link>
        <h1>{privacy ? privacyTitle : termsTitle}</h1>
        <p>Interim draft · {SIGNUP_AGREEMENT_VERSION}</p>
      </header>
      {privacy ? <PrivacyPolicy /> : <TermsOfService />}
      <footer>
        <Link to={privacy ? "/terms" : "/privacy"}>
          {privacy ? termsTitle : privacyTitle}
        </Link>
      </footer>
    </main>
  );
}

export function LegalDialog({ privacy, onDismiss }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    dialogRef.current.showModal();
  }, []);

  return (
    <dialog ref={dialogRef} className="legal-dialog" aria-labelledby="legal-dialog-title" onClose={onDismiss}>
      <header className="legal-dialog-header">
        <div>
          <h2 id="legal-dialog-title">{privacy ? privacyTitle : termsTitle}</h2>
          <p>Interim draft · {SIGNUP_AGREEMENT_VERSION}</p>
        </div>
        <button className="btn soft" type="button" onClick={() => dialogRef.current.close()}>
          Close
        </button>
      </header>
      <div className="legal-dialog-content legal-document" tabIndex={0}>
        {privacy ? <PrivacyPolicy /> : <TermsOfService />}
      </div>
    </dialog>
  );
}
