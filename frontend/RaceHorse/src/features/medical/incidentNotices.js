// The follow-up handover is addressed to the primary vet, not the duty responder.
export async function filterDutyNotices(items, vetId, lookup) {
  const visible = []
  for (let start = 0; start < items.length; start += 5) {
    const batch = items.slice(start, start + 5)
    const allowed = await Promise.all(batch.map(async notice => {
      const match = /^\/vet\/incidents\/(\d+)$/.exec(notice.link)
      if (!match || notice.title === 'Bàn giao theo dõi sau khám sự cố') return true
      if (vetId == null) return false
      const incident = await lookup(match[1])
      if (incident?.handledById != null) return String(incident.handledById) === String(vetId)
      return incident?.dutyVetId != null && String(incident.dutyVetId) === String(vetId)
    }))
    visible.push(...batch.filter((_, index) => allowed[index]))
  }
  return visible
}
