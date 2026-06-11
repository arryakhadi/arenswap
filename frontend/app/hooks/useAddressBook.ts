'use client'

import { useCallback, useEffect, useState } from 'react'
import { isAddress } from 'viem'

const STORAGE_KEY = 'arenswap_address_book_v1'
const MAX_ENTRIES = 25

export interface AddressBookEntry {
  id: string
  label: string
  address: `0x${string}`
  createdAt: number
  updatedAt: number
  lastUsedAt: number | null
  useCount: number
  favorite: boolean
}

function loadAddressBook(): AddressBookEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((entry) => entry && typeof entry === 'object')
      .map((entry) => ({
        id: String(entry.id ?? `${entry.address}-${entry.createdAt ?? Date.now()}`),
        label: String(entry.label ?? '').slice(0, 48),
        address: String(entry.address ?? '') as `0x${string}`,
        createdAt: Number(entry.createdAt ?? Date.now()),
        updatedAt: Number(entry.updatedAt ?? entry.createdAt ?? Date.now()),
        lastUsedAt: typeof entry.lastUsedAt === 'number' ? entry.lastUsedAt : null,
        useCount: Number(entry.useCount ?? 0),
        favorite: Boolean(entry.favorite),
      }))
      .filter((entry) => isAddress(entry.address))
      .slice(0, MAX_ENTRIES)
  } catch {
    return []
  }
}

function saveAddressBook(entries: AddressBookEntry[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)))
  } catch {
    // localStorage may be unavailable.
  }
}

export function useAddressBook() {
  const [entries, setEntries] = useState<AddressBookEntry[]>([])

  useEffect(() => {
    queueMicrotask(() => setEntries(loadAddressBook()))
  }, [])

  const addOrUpdate = useCallback((label: string, address: string) => {
    if (!isAddress(address)) return false
    const normalized = address as `0x${string}`
    const now = Date.now()
    setEntries((prev) => {
      const existing = prev.find((entry) => entry.address.toLowerCase() === normalized.toLowerCase())
      const next = existing
        ? prev.map((entry) => entry.id === existing.id ? { ...entry, label: label.trim() || entry.label, updatedAt: now } : entry)
        : [
            {
              id: `${now}-${normalized.slice(2, 8)}`,
              label: label.trim() || `${normalized.slice(0, 6)}...${normalized.slice(-4)}`,
              address: normalized,
              createdAt: now,
              updatedAt: now,
              lastUsedAt: null,
              useCount: 0,
              favorite: false,
            },
            ...prev,
          ]
      saveAddressBook(next)
      return next.slice(0, MAX_ENTRIES)
    })
    return true
  }, [])

  const addRecentRecipient = useCallback((address: string, label?: string) => {
    if (!isAddress(address)) return false
    const normalized = address as `0x${string}`
    const now = Date.now()
    setEntries((prev) => {
      const existing = prev.find((entry) => entry.address.toLowerCase() === normalized.toLowerCase())
      const next = existing
        ? prev.map((entry) => entry.id === existing.id
          ? {
              ...entry,
              label: label?.trim() || entry.label,
              updatedAt: now,
              lastUsedAt: now,
              useCount: entry.useCount + 1,
            }
          : entry)
        : [
            {
              id: `${now}-${normalized.slice(2, 8)}`,
              label: label?.trim() || `${normalized.slice(0, 6)}...${normalized.slice(-4)}`,
              address: normalized,
              createdAt: now,
              updatedAt: now,
              lastUsedAt: now,
              useCount: 1,
              favorite: false,
            },
            ...prev,
          ]
      const sorted = next.sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1
        return (b.lastUsedAt ?? b.updatedAt) - (a.lastUsedAt ?? a.updatedAt)
      })
      saveAddressBook(sorted)
      return sorted.slice(0, MAX_ENTRIES)
    })
    return true
  }, [])

  const toggleFavorite = useCallback((id: string) => {
    setEntries((prev) => {
      const now = Date.now()
      const next = prev.map((entry) => entry.id === id ? { ...entry, favorite: !entry.favorite, updatedAt: now } : entry)
      saveAddressBook(next)
      return next
    })
  }, [])

  const remove = useCallback((id: string) => {
    setEntries((prev) => {
      const next = prev.filter((entry) => entry.id !== id)
      saveAddressBook(next)
      return next
    })
  }, [])

  return { entries, addOrUpdate, addRecentRecipient, toggleFavorite, remove }
}
