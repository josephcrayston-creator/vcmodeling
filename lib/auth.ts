import { type AuthOptions, type Session } from "next-auth"
import { type JWT } from "next-auth/jwt"
import GoogleProvider from "next-auth/providers/google"

export const authOptions: AuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      authorization: {
        params: {
          scope:
            "openid email profile https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.readonly",
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account }: { token: JWT; account?: Record<string, unknown> | null }) {
      if (account) {
        token.accessToken = account.access_token as string
        token.refreshToken = account.refresh_token as string
        token.accessTokenExpires = (account.expires_at as number) * 1000
        return token
      }

      // Return token if it hasn't expired yet
      if (typeof token.accessTokenExpires === "number" && Date.now() < token.accessTokenExpires) {
        return token
      }

      // Access token has expired, try to refresh it
      if (token.refreshToken) {
        try {
          const response = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              client_id: process.env.GOOGLE_CLIENT_ID || "",
              client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
              grant_type: "refresh_token",
              refresh_token: token.refreshToken as string,
            }),
          })

          const refreshed = await response.json()

          if (!response.ok) throw refreshed

          token.accessToken = refreshed.access_token
          token.accessTokenExpires = Date.now() + refreshed.expires_in * 1000
          // Google may return a new refresh token
          if (refreshed.refresh_token) {
            token.refreshToken = refreshed.refresh_token
          }
        } catch (error) {
          console.error("Failed to refresh access token:", error)
          token.error = "RefreshAccessTokenError"
        }
      }

      return token
    },
    async session({ session, token }: { session: Session; token: JWT }) {
      session.accessToken = token.accessToken
      return session
    },
  },
}
