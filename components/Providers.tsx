"use client"

import { SessionProvider } from "next-auth/react"
import { ReactNode } from "react"
import { TeamMemberProvider } from "@/lib/TeamMemberContext"

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <TeamMemberProvider>
        {children}
      </TeamMemberProvider>
    </SessionProvider>
  )
}
