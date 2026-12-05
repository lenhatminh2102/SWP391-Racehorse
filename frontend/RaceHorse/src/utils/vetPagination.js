export function paginateVet(list, requestedPage, pageSize = 6) {
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize))
  const page = Math.min(totalPages, Math.max(1, Math.floor(Number(requestedPage) || 1)))
  return { items: list.slice((page - 1) * pageSize, page * pageSize), page, totalPages }
}
