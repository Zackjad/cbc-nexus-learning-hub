import { isAuthError } from "@supabase/supabase-js";

/** Thrown when someone registers with an email that already has an account. */
export class AccountExistsError extends Error {}

const messages: Record<string, string> = {
  invalid_credentials: "That email or password is not correct.",
  email_not_confirmed:
    "Please confirm your email first. Open the link we sent you, then sign in.",
  user_already_exists: "An account with this email already exists. Try signing in instead.",
  email_exists: "An account with this email already exists. Try signing in instead.",
  user_banned: "This account has been blocked. Please contact support.",
  weak_password: "Please choose a stronger password.",
  same_password: "Please choose a password different from your current one.",
  otp_expired: "This link is no longer valid. Please request a new one.",
  over_email_send_rate_limit: "Too many emails requested. Please wait a few minutes and try again.",
  over_request_rate_limit: "Too many attempts. Please wait a few minutes and try again.",
};

/** Turns an accounts failure into a sentence a learner can act on. */
export function describeAuthError(error: unknown): string {
  if (error instanceof AccountExistsError) return messages["user_already_exists"] ?? "";
  if (isAuthError(error)) {
    if (error.name === "AuthRetryableFetchError") {
      return "We could not reach the accounts service. Check your connection and try again.";
    }
    return (error.code && messages[error.code]) || "Something went wrong. Please try again.";
  }
  return "Something went wrong. Please try again.";
}
