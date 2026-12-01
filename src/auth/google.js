const messages = {
  account_link_required:
    "Sign in with your password, then choose Link Google on your profile. Accounts are linked only with your confirmation.",
  identity_conflict:
    "This Google account is already linked to another account.",
  registration_closed: "New registrations are currently closed.",
  signup_agreement_required: "To create a new account with Google, go to Sign up and confirm your age and agreement first.",
  invalid_session:
    "Sign in again, then link Google from your profile within five minutes.",
  mfa_required: "Confirm your authenticator code before linking Google.",
  reauthentication_failed:
    "Google identity confirmation failed. Try again from your profile.",
  google_sign_in_failed:
    "Google sign-in could not be completed. Please try again.",
};
export function googleErrorMessage(code) {
  return Object.hasOwn(messages, code) ? messages[code] : messages.google_sign_in_failed;
}
export function googleReturnURL(intent = "login", origin = location.origin) {
  return new URL(
    intent === "link" ? "/account/auth.html" : "/oauth/auth.html",
    origin,
  ).href;
}

const GOOGLE_SIGN_IN_RETURN = "city4christ:google-sign-in-return";

export function rememberGoogleSignInReturn(from) {
  try {
    if (!from?.pathname) {
      sessionStorage.removeItem(GOOGLE_SIGN_IN_RETURN);
      return;
    }
    const { pathname, search, hash } = from;
    sessionStorage.setItem(GOOGLE_SIGN_IN_RETURN, JSON.stringify({ pathname, search, hash }));
  } catch {
    // Google sign-in can still return to Home when storage is unavailable.
  }
}

export function takeGoogleSignInReturn() {
  try {
    const stored = sessionStorage.getItem(GOOGLE_SIGN_IN_RETURN);
    sessionStorage.removeItem(GOOGLE_SIGN_IN_RETURN);
    const from = JSON.parse(stored);
    if (/^\/(?!\/)[^\\]*$/.test(from?.pathname ?? "")) return from;
  } catch {
    // Google sign-in can still return to Home when storage is unavailable.
  }
  return null;
}
export function googleProviderURL(raw) {
  const destination = new URL(raw);
  if (
    destination.protocol !== "https:" ||
    destination.hostname !== "accounts.google.com" ||
    destination.port ||
    destination.username ||
    destination.password
  ) {
    throw new Error(
      "Google returned an invalid destination. Please try again.",
    );
  }
  return destination.href;
}
export function googleCallbackRoute(path, search) {
  if (!["/oauth/auth.html", "/account/auth.html"].includes(path)) return null;
  const params = new URLSearchParams(search);
  const safe = new URLSearchParams({
    intent: path === "/account/auth.html" ? "link" : "login",
  });
  if (params.get("reauthentication") === "complete")
    safe.set("reauthentication", "complete");
  if (params.has("auth_error")) {
    const code = params.get("auth_error");
    safe.set(
      "auth_error",
      Object.hasOwn(messages, code) ? code : "google_sign_in_failed",
    );
  }
  return "/#/google-return?" + safe;
}
