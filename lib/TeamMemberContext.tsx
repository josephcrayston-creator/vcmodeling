"use client"

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react"

export interface TeamMember {
  id: string
  name: string
  email: string
  initials: string
}

interface TeamMemberContextType {
  currentUser: TeamMember | null
  members: TeamMember[]
  switchUser: (member: TeamMember) => void
  loading: boolean
}

const TeamMemberContext = createContext<TeamMemberContextType>({
  currentUser: null,
  members: [],
  switchUser: () => {},
  loading: true,
})

export function TeamMemberProvider({ children }: { children: ReactNode }) {
  const [members, setMembers] = useState<TeamMember[]>([])
  const [currentUser, setCurrentUser] = useState<TeamMember | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/team-members")
      .then((r) => r.json())
      .then((data: TeamMember[]) => {
        setMembers(data)
        const savedId = localStorage.getItem("currentTeamMemberId")
        const saved = data.find((m) => m.id === savedId)
        setCurrentUser(saved || data[0] || null)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const switchUser = useCallback((member: TeamMember) => {
    setCurrentUser(member)
    localStorage.setItem("currentTeamMemberId", member.id)
  }, [])

  return (
    <TeamMemberContext.Provider value={{ currentUser, members, switchUser, loading }}>
      {children}
    </TeamMemberContext.Provider>
  )
}

export function useTeamMember() {
  return useContext(TeamMemberContext)
}
