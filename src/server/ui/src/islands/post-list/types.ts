export interface WorkflowStep {
  date?: string
  link?: string
}

export interface Post {
  abe_meta: {link: string; template: string; status: string}
  name?: string
  date?: string
  publish?: WorkflowStep
  [step: string]: unknown
}

export interface Page {
  recordsTotal: number
  recordsFiltered: number
  data: Post[]
}

export interface SavedSearch {
  title: string
  search: string
}

export interface PostListProps {
  // the workflow steps, from config.users.workflow (draft ... publish)
  workflow: string[] | null
  userId: string | number | null
  savedSearches: SavedSearch[] | null
}
