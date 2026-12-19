// The query of GET /abe/paginate, which still speaks the DataTables protocol:
// columns are sorted by index (1 path, 2 template, 3 date) and the search is
// a list of words that must all match the path, the template or the name.
// No import and no TypeScript-only syntax: the unit tests load this file
// with Node's type stripping.

export const SORTABLE = {link: 1, template: 2, date: 3} as const

export type SortKey = keyof typeof SORTABLE

export interface PageQuery {
  page: number
  pageSize: number
  sort: SortKey
  desc: boolean
  search: string
}

export function paginateQuery(query: PageQuery): string {
  const params = new URLSearchParams({
    start: String(query.page * query.pageSize),
    length: String(query.pageSize),
    'order[0][column]': String(SORTABLE[query.sort] ?? SORTABLE.date),
    'order[0][dir]': query.desc ? 'desc' : 'asc',
    'search[value]': query.search.trim(),
  })
  return params.toString()
}

export function pageCount(filtered: number, pageSize: number): number {
  return Math.max(1, Math.ceil(filtered / pageSize))
}

// a page index that still exists once the list got shorter
export function clampPage(page: number, filtered: number, pageSize: number) {
  return Math.min(Math.max(0, page), pageCount(filtered, pageSize) - 1)
}
