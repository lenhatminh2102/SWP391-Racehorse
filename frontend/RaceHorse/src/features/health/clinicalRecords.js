import { useState } from 'react'

export const recordPageSize = 6

export function orderByDate(records) {
  return records.toSorted((first, second) => second.date.localeCompare(first.date))
}

function replaceRecord(records, record) {
  return records.some((item) => item.id === record.id)
    ? records.map((item) => item.id === record.id ? record : item)
    : [record, ...records]
}

export function getRecordPage(records, record, horseId) {
  const matching = replaceRecord(records, record).filter((item) => !horseId || item.horseId === horseId)
  const index = orderByDate(matching).findIndex((item) => item.id === record.id)
  return Math.floor(index / recordPageSize) + 1
}

export function useHorseFilter(horses, fallback) {
  const [horseId, setHorseId] = useState(() => {
    const requestedHorse = new URLSearchParams(window.location.search).get('horse')
    return horses.some((horse) => horse.id === requestedHorse) ? requestedHorse : fallback
  })

  function changeHorse(nextHorseId) {
    const url = new URL(window.location.href)
    if (nextHorseId) url.searchParams.set('horse', nextHorseId)
    else url.searchParams.delete('horse')
    window.history.replaceState(window.history.state, '', url)
    setHorseId(nextHorseId)
  }

  return [horseId, changeHorse]
}

export function saveRecord(update, collection, record, original) {
  let changed = false
  const saved = update((current) => {
    const records = current[collection]
    if (original?.id) {
      const latest = records.find((item) => item.id === record.id)
      if (!latest || latest.date !== original.date || latest.followUpDate !== original.followUpDate) return current
    }
    changed = true
    return {
      ...current,
      [collection]: replaceRecord(records, record),
    }
  })
  return saved && changed
}
