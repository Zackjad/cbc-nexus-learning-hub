import { Account, AppwriteException, Client } from "appwrite";

// Public identifiers of the owner's Appwrite project (safe in browser code).
export const APPWRITE_ENDPOINT = "https://fra.cloud.appwrite.io/v1";
export const APPWRITE_PROJECT_ID = "6addcd370003b817c38e";

let account: Account | undefined;

/** Browser-side Appwrite account service, created on first use so nothing runs at module load. */
export function getAccount(): Account {
  if (!account) {
    account = new Account(
      new Client().setEndpoint(APPWRITE_ENDPOINT).setProject(APPWRITE_PROJECT_ID),
    );
  }
  return account;
}

const messages: Record<string, string> = {
  user_invalid_credentials: "That email or password is not correct.",
  user_already_exists: "An account with this email already exists. Try signing in instead.",
  user_blocked: "This account has been blocked. Please contact support.",
  user_password_mismatch: "The two passwords do not match.",
  password_recently_used: "Please choose a password you have not used recently.",
  password_personal_data: "Please choose a password that does not contain your name or email.",
  user_invalid_token: "This reset link is no longer valid. Please request a new one.",
  general_rate_limit_exceeded: "Too many attempts. Please wait a few minutes and try again.",
  general_unknown_origin:
    "Accounts are not switched on for this web address yet. Please try again later.",
};

/** Turns an Appwrite failure into a sentence a learner can act on. */
export function describeAuthError(error: unknown): string {
  if (error instanceof AppwriteException) {
    return messages[error.type] ?? "Something went wrong. Please try again.";
  }
  return "We could not reach the accounts service. Check your connection and try again.";
}
