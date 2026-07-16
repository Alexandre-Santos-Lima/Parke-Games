import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  baseURL: process.env.BETTER_AUTH_URL!,
  secret: process.env.BETTER_AUTH_SECRET!,
  trustedOrigins: [process.env.BETTER_AUTH_URL!],
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    // Internal tool: no email verification flow.
    requireEmailVerification: false,
    // There is no public sign-up. Every account gets role "admin", so an open
    // /sign-up/email endpoint would hand the panel to anyone. The first admin
    // comes from ADMIN_EMAIL/ADMIN_PASSWORD (lib/auth/bootstrap.ts); the rest
    // are created in Admin → Usuários.
    disableSignUp: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh daily
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  plugins: [
    // Students sign in as "user": they only reach their own games. Only
    // "admin" (the teacher) gets the user-management endpoints and every game.
    admin({ defaultRole: "user", adminRoles: ["admin"] }),
    nextCookies(), // MUST be last
  ],
});

export type Session = typeof auth.$Infer.Session;
