import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import PhoneInput, { getCountryCallingCode, isPossiblePhoneNumber } from "react-phone-number-input";
import { AuthLayout } from "@/components/AuthLayout";
import { Icon } from "@/lib/icons";
import { api } from "@/auth/session";
import { googleProviderURL, googleReturnURL, rememberGoogleSignInReturn } from "@/auth/google";
import { SIGNUP_AGREEMENT_VERSION } from "../../js/signup-agreement.js";
import { LegalDialog } from "./LegalScreen";
import { SignupSocialLinks, socialLinkURL } from "./SignupSocialLinks";
import "./legal.css";

const PW_RULES = [
  { test: (pw) => pw.length >= 8, label: "At least 8 characters" },
  { test: (pw) => /[A-Z]/.test(pw), label: "One uppercase letter" },
  { test: (pw) => /[0-9]/.test(pw), label: "One number" },
];

const OCCUPATION_SUGGESTIONS = ["Student", "Teacher", "Healthcare worker", "Engineer", "Self-employed", "Unemployed", "Retired"];
const CUSTOM_OCCUPATION = "other";

function PhoneCountrySelect({ value, onChange, onFocus, onBlur, options, disabled }) {
  return (
    <select aria-label="Phone country or region" value={value ?? ""} disabled={disabled}
      onChange={(event) => onChange(event.target.value || undefined)} onFocus={onFocus} onBlur={onBlur}>
      {options.map(({ value: country, label }) => (
        <option key={country ?? "international"} value={country ?? ""}>
          {country ? `${label} (+${getCountryCallingCode(country)})` : "International"}
        </option>
      ))}
    </select>
  );
}

function strength(pw) {
  const score = PW_RULES.filter((r) => r.test(pw)).length;
  if (!pw) return { score: 0, label: "", color: "var(--muted)" };
  if (score === 1) return { score: 1, label: "Weak", color: "var(--rose)" };
  if (score === 2) return { score: 2, label: "Fair", color: "var(--gold)" };
  return { score: 3, label: "Strong", color: "var(--green)" };
}

function signupError(error) {
  const fields = error.fields ?? {};
  return fields.dateOfBirth || fields.phoneNumber || fields.occupation ||
    fields.genderAssignedAtBirth || fields.relationshipStatus || fields.socialLinks ||
    fields.signupAgreement || error.message;
}

export default function SignUpScreen() {
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    occupation: "",
    customOccupation: "",
    dateOfBirth: "",
    genderAssignedAtBirth: "",
    relationshipStatus: "",
    password: "",
    confirm: "",
  });
  const [showPw, setShowPw] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [showBirthday, setShowBirthday] = useState(false);
  const [socialLinks, setSocialLinks] = useState([{ id: 0, url: "", editing: true }]);
  const [openPolicy, setOpenPolicy] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const sw = strength(form.password);
  const enteredSocialLinks = socialLinks.map(({ url }) => url).filter((link) => link.trim());
  const signupDetails = {
    signupAgreement: SIGNUP_AGREEMENT_VERSION,
    dateOfBirth: form.dateOfBirth,
    phoneNumber: form.phoneNumber,
    occupation: form.occupation === CUSTOM_OCCUPATION ? form.customOccupation.trim() : form.occupation,
    genderAssignedAtBirth: form.genderAssignedAtBirth,
    relationshipStatus: form.relationshipStatus,
    showBirthday,
    socialLinks: enteredSocialLinks.map((link) => socialLinkURL(link)?.value),
  };

  function validateSignupDetails() {
    if (!agreed) return "Confirm your age and agreement before signing up.";
    if (!form.dateOfBirth) return "Enter your date of birth.";
    if (!isPossiblePhoneNumber(form.phoneNumber)) return "Choose a country and enter a complete phone number, or enter an international number with its country code.";
    if (!signupDetails.occupation) return "Enter your occupation.";
    if (!form.genderAssignedAtBirth) return "Select your gender assigned at birth.";
    if (!form.relationshipStatus) return "Select your relationship status.";
    if (signupDetails.socialLinks.some((link) => !link || link.length > 512))
      return "Enter a valid HTTPS address for each social link.";
    return null;
  }

  function validate() {
    const detailsError = validateSignupDetails();
    if (detailsError) return detailsError;
    if (!form.firstName.trim()) return "First name is required.";
    if (!form.lastName.trim()) return "Last name is required.";
    const e = form.email.trim();
    if (!e) return "Email is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      return "Enter a valid email address.";
    if (form.password.length < 8)
      return "Password must be at least 8 characters.";
    if (form.password !== form.confirm) return "Passwords do not match.";
    return null;
  }

  async function handleSubmit(ev) {
    ev.preventDefault();
    setError("");
    const msg = validate();
    if (msg) {
      setError(msg);
      return;
    }

    setLoading(true);
    try {
      await api.register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
        ...signupDetails,
      });
      navigate("/verify", {
        replace: true,
        state: { email: form.email.trim(), from },
      });
    } catch (error) {
      setError(signupError(error));
    } finally {
      setForm((f) => ({ ...f, password: "", confirm: "" }));
      setLoading(false);
    }
  }

  async function handleGoogleSignup() {
    const message = validateSignupDetails();
    if (message) {
      setError(message);
      return;
    }
    setError("");
    setLoading(true);
    try {
      const { data } = await api.beginGoogleSignup({ ...signupDetails, returnTo: googleReturnURL() });
      const destination = googleProviderURL(data.url);
      rememberGoogleSignInReturn(from);
      window.location.assign(destination);
    } catch (error) {
      setError(signupError(error));
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Join the church"
      subtitle="Create your City4Christ account"
    >
      <form aria-label="Create account" onSubmit={handleSubmit} noValidate autoComplete="on">
        {error && (
          <div className="auth-err" role="alert" aria-live="assertive">
            <Icon name="shield" />
            {error}
          </div>
        )}

        <div className="auth-row">
          <div className="auth-field">
            <label htmlFor="su-fn">First name</label>
            <input
              id="su-fn"
              type="text"
              name="given-name"
              autoComplete="given-name"
              value={form.firstName}
              onChange={set("firstName")}
              placeholder="Grace"
              maxLength={50}
              required
              disabled={loading}
            />
          </div>
          <div className="auth-field">
            <label htmlFor="su-ln">Last name</label>
            <input
              id="su-ln"
              type="text"
              name="family-name"
              autoComplete="family-name"
              value={form.lastName}
              onChange={set("lastName")}
              placeholder="James"
              maxLength={50}
              required
              disabled={loading}
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="su-dob">Date of birth</label>
          <input id="su-dob" type="date" name="bday" autoComplete="bday"
            value={form.dateOfBirth} onChange={set("dateOfBirth")}
            aria-describedby="su-dob-help" required disabled={loading} />
          <small id="su-dob-help" className="signup-detail-help">We use this to check that you’re at least 13 and save the full date privately on your account.</small>
        </div>
        <label className="profile-sharing">
          <input type="checkbox" checked={showBirthday} onChange={(event) => setShowBirthday(event.target.checked)} disabled={loading} />
          <span>Show my birthday on my directory profile <small>Signed-in members can see the day and month once you list your profile in My account.</small></span>
        </label>
        <div className="auth-field">
          <label htmlFor="su-occupation">Occupation</label>
          <select id="su-occupation" name="occupation" value={form.occupation}
            onChange={set("occupation")} required disabled={loading}>
            <option value="" disabled>Select your occupation</option>
            {OCCUPATION_SUGGESTIONS.map((occupation) => <option key={occupation} value={occupation}>{occupation}</option>)}
            <option value={CUSTOM_OCCUPATION}>Other</option>
          </select>
        </div>
        {form.occupation === CUSTOM_OCCUPATION && (
          <div className="auth-field">
            <label htmlFor="su-custom-occupation">Your occupation</label>
            <input id="su-custom-occupation" type="text" name="customOccupation"
              value={form.customOccupation} onChange={set("customOccupation")}
              placeholder="Enter your occupation" maxLength={100} required disabled={loading} />
          </div>
        )}
        <div className="auth-field">
          <label htmlFor="su-gender">Gender assigned at birth</label>
          <select id="su-gender" name="genderAssignedAtBirth" value={form.genderAssignedAtBirth}
            onChange={set("genderAssignedAtBirth")} required disabled={loading}>
            <option value="" disabled>Select an option</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </div>
        <div className="auth-field">
          <label htmlFor="su-phone">Phone number</label>
          <PhoneInput id="su-phone" className="signup-phone-input" name="tel" autoComplete="tel"
            countrySelectComponent={PhoneCountrySelect}
            value={form.phoneNumber || undefined}
            onChange={(phoneNumber) => setForm((current) => ({ ...current, phoneNumber: phoneNumber ?? "" }))}
            placeholder="Enter phone number" required disabled={loading} />
        </div>
        <div className="auth-field">
          <label htmlFor="su-relationship">Relationship status</label>
          <select id="su-relationship" name="relationshipStatus" value={form.relationshipStatus}
            onChange={set("relationshipStatus")} required disabled={loading}>
            <option value="" disabled>Select an option</option>
            <option value="single">Single</option>
            <option value="married">Married</option>
            <option value="in_a_relationship">In a relationship</option>
          </select>
        </div>
        <SignupSocialLinks rows={socialLinks} onChange={setSocialLinks} disabled={loading} />

        <div className="auth-field">
          <label htmlFor="su-email">Email</label>
          <input
            id="su-email"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            value={form.email}
            onChange={set("email")}
            placeholder="you@example.com"
            maxLength={254}
            required
            disabled={loading}
          />
        </div>

        <div className="auth-field">
          <label htmlFor="su-pw">Password</label>
          <div className="auth-pw-wrap">
            <input
              id="su-pw"
              type={showPw ? "text" : "password"}
              name="new-password"
              autoComplete="new-password"
              value={form.password}
              onChange={set("password")}
              placeholder="Create a strong password"
              maxLength={128}
              required
              disabled={loading}
              aria-describedby="pw-strength"
            />
            <button
              type="button"
              className="auth-eye"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? "Hide password" : "Show password"}
            >
              <Icon name={showPw ? "close" : "search"} />
            </button>
          </div>
          {form.password && (
            <div id="pw-strength" className="pw-strength" aria-live="polite">
              <div className="pw-bars">
                {[1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className="pw-bar"
                    style={{
                      background: sw.score >= i ? sw.color : "var(--surface-2)",
                    }}
                  />
                ))}
              </div>
              <span style={{ color: sw.color, fontSize: 12, fontWeight: 700 }}>
                {sw.label}
              </span>
            </div>
          )}
          <ul className="pw-rules" aria-label="Password requirements">
            {PW_RULES.map((r) => (
              <li key={r.label} className={r.test(form.password) ? "met" : ""}>
                <Icon name="check" />
                {r.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="auth-field">
          <label htmlFor="su-confirm">Confirm password</label>
          <input
            id="su-confirm"
            type={showPw ? "text" : "password"}
            name="confirm-password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={set("confirm")}
            placeholder="Re-enter password"
            maxLength={128}
            required
            disabled={loading}
          />
        </div>

        <div className="signup-agreement">
          <label>
            <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} required disabled={loading} />
            <span>I confirm I am at least 13 years old, agree to the Terms of Service, and have read the Privacy Policy.</span>
          </label>
          <p>
            <button type="button" aria-haspopup="dialog" onClick={() => setOpenPolicy("terms")}>Terms of Service</button>
            {" · "}
            <button type="button" aria-haspopup="dialog" onClick={() => setOpenPolicy("privacy")}>Privacy Policy</button>
          </p>
        </div>

        <button
          type="submit"
          className="btn gold block auth-submit"
          disabled={loading || !agreed}
        >
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>
      {openPolicy && <LegalDialog privacy={openPolicy === "privacy"} onDismiss={() => setOpenPolicy(null)} />}

      <button
        type="button"
        className="btn soft block"
        disabled={loading || !agreed}
        onClick={handleGoogleSignup}
      >
        Sign up with Google
      </button>

      <p className="auth-foot">
        Already have an account?{" "}
        <Link to="/login" state={{ from }} className="auth-link">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
