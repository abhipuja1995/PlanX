// Who may sign in (specs/features/google-signin-restore). This runs on the server; it is the access check.
export const COMPANY_DOMAIN = "credresolve.com";
const DENIED = "/login?error=unauthorized_domain";

type Attempt = { account?: { provider?: string } | null; profile?: object | null };

export function allowSignIn({ account, profile }: Attempt): boolean | string {
  // The password provider has already checked the ID and password.
  if (account?.provider !== "google") return account?.provider === "credentials";

  const { email, email_verified, hd } = (profile ?? {}) as { email?: unknown; email_verified?: unknown; hd?: unknown };
  const suffix = `@${COMPANY_DOMAIN}`;
  const lower = (value: unknown) => (typeof value === "string" ? value.toLowerCase() : "");
  const address = lower(email);
  const companyAddress = email_verified === true && address.length > suffix.length && address.endsWith(suffix);
  // A personal Google account can be made with a company address and kept after access to it is lost.
  // Only Google's `hd` claim shows the company still manages the account.
  return companyAddress && lower(hd) === COMPANY_DOMAIN ? true : DENIED;
}
