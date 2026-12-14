import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { isSessionFresh } from "@/lib/session-age";

export default withAuth(
  function middleware() {
    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token && isSessionFresh(token.signedInAt),
    },
    pages: {
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: [
    // api/mailer, api/weekly, api/client-report and api/client-daily check their own secret header instead of a sign-in.
    "/((?!login|api/auth|api/mailer|api/weekly|api/client-report|api/client-daily|api/insights|_next/static|_next/image|favicon.ico).*)",
  ],
};
