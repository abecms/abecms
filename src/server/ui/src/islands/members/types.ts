export interface Member {
  id: number | string
  username: string
  name: string
  email: string
  role: string
  actif: 0 | 1
}

export interface MembersProps {
  users: Member[]
  roles: string[]
  currentUserId: number | string | null
  can: {add: boolean; update: boolean; remove: boolean; activate: boolean}
}
