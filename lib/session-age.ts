// Used by middleware too, so no Node-only imports here.
export const SESSION_MAX_SECONDS = 8 * 60 * 60;

// next-auth renews its cookie on use, so the 8 hours are counted from sign-in instead.
export function isSessionFresh(signedInAt: unknown, now = Date.now()): boolean {
  return typeof signedInAt === "number" && now - signedInAt < SESSION_MAX_SECONDS * 1000;
}
