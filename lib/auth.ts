// Google sign-in is switched off for now (specs/features/password-login). To restore it, uncomment
// this import and the provider below, and the Google button in app/login/page.tsx.
// import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import type { NextAuthOptions } from "next-auth";
import { createAdminSignIn } from "@/lib/admin-login";
import { SESSION_MAX_SECONDS, isSessionFresh } from "@/lib/session-age";

const adminSignIn = createAdminSignIn();

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Admin",
      credentials: {
        username: { label: "User ID", type: "text" },
        password: { label: "Password", type: "password" },
      },
      authorize: (credentials, req) => adminSignIn(credentials ?? {}, req.headers ?? {}),
    }),
    // GoogleProvider({
    //   clientId:     process.env.GOOGLE_CLIENT_ID!,
    //   clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    // }),
  ],
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt", maxAge: SESSION_MAX_SECONDS },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return account?.provider === "credentials";
      const email = (profile?.email ?? "").toLowerCase();
      if (!email.endsWith("@credresolve.com")) {
        return "/login?error=unauthorized_domain";
      }
      return true;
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
