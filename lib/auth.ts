import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import type { NextAuthOptions } from "next-auth";
import { createAdminSignIn } from "@/lib/admin-login";
import { COMPANY_DOMAIN, allowSignIn } from "@/lib/google-signin";
import { SESSION_MAX_SECONDS, isSessionFresh } from "@/lib/session-age";

const adminSignIn = createAdminSignIn();

export const authOptions: NextAuthOptions = {
  providers: [
    // Company sign-in with Google; the admin password below is the backup (specs/features/google-signin-restore).
    GoogleProvider({
      clientId:     process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      // Always show the account chooser, so a refused account can be swapped. hd is only a hint to Google.
      authorization: { params: { prompt: "select_account", hd: COMPANY_DOMAIN } },
    }),
    CredentialsProvider({
      name: "Admin",
      credentials: {
        username: { label: "User ID", type: "text" },
        password: { label: "Password", type: "password" },
      },
      authorize: (credentials, req) => adminSignIn(credentials ?? {}, req.headers ?? {}),
    }),
  ],
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt", maxAge: SESSION_MAX_SECONDS },
  callbacks: {
    async signIn({ account, profile }) {
      return allowSignIn({ account, profile });
    },
    async jwt({ token, user }) {
      if (user) token.signedInAt = Date.now();
      // Throwing makes next-auth clear the cookie.
      else if (!isSessionFresh(token.signedInAt)) throw new Error("Session expired");
      return token;
    },
    async session({ session, token }) {
      if (session.user) session.user.email = token.email as string;
      return session;
    },
  },
};
