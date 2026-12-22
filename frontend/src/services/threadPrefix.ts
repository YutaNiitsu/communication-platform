// The order is supplied by PostgreSQL, including replies outside the current page.
export function threadPrefix(unread: readonly string[], candidates: ReadonlySet<string>) {
  const ids: string[] = []
  for (const id of unread) {
    if (!candidates.has(id) || ids.length === 100) break
    ids.push(id)
  }
  return ids
}
