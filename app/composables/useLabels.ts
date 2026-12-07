import type { Label, Note } from '#shared/types/notes'
import type { ClientRealtimeEvent } from './useEventSource'

// See noteUrl in useNotesList for why this is typed as a plain string
const labelUrl = (id: string): string => `/api/labels/${id}`

const labelEventKeys = (event: ClientRealtimeEvent): string[] => {
  if (event.data.resource !== 'labels') return []
  const labelId = 'label' in event.data ? event.data.label.id : 'labelId' in event.data ? event.data.labelId : undefined
  return labelId ? [`${event.type}:${labelId}`, event.type] : [event.type]
}

/** Pass `realtime: true` once (in the layout) to keep labels in sync with other devices. */
export const useLabels = (options: { realtime?: boolean } = {}) => {
  // useState ensures SSR state is serialized in the Nuxt payload and
  // transferred to the client, preventing hydration mismatches.
  const labels = useState<Label[]>('labels', () => [])
  const notes = useState<Note[]>('notes')
  const apiFetch = useNuxtApp().$api

  /** Rewrite the labels on already-loaded notes so the UI updates immediately. */
  const patchLoadedNoteLabels = (patch: (noteLabels: Label[]) => Label[]) => {
    if (!notes.value) return
    notes.value = notes.value.map((note) => ({ ...note, labels: patch(note.labels) }))
  }

  const fetchLabels = async () => {
    labels.value = await apiFetch<Label[]>('/api/labels')
  }

  const { runLocal: runLocalLabelMutation } = useRealtimeResource({
    localEventsKey: 'local-label-events',
    eventKeys: labelEventKeys,
    onEvent: options.realtime
      ? (event) => {
          if (event.data.resource !== 'labels' && event.type !== 'reconnected') return
          fetchLabels().catch((error) => console.warn('[realtime] Failed to refresh labels:', error))
        }
      : undefined,
  })

  /** Resolves to the new label, or undefined on failure (an error snackbar is shown). */
  const createLabel = async (name: string) => {
    const label = await withErrorSnackbar('Failed to Create Label', () =>
      runLocalLabelMutation('label.created', () =>
        apiFetch<Label>('/api/labels', { method: 'POST', body: { name } })
      )
    )
    if (label) labels.value.push(label)
    return label
  }

  /** Resolves to the renamed label, or undefined on failure (an error snackbar is shown). */
  const renameLabel = async (id: string, name: string) => {
    const label = await withErrorSnackbar('Failed to Rename Label', () =>
      runLocalLabelMutation(`label.updated:${id}`, () =>
        apiFetch<Label>(labelUrl(id), { method: 'PUT', body: { name } })
      )
    )
    if (!label) return undefined
    const idx = labels.value.findIndex((l) => l.id === id)
    if (idx !== -1) labels.value[idx] = label
    patchLoadedNoteLabels((noteLabels) => noteLabels.map((l) => (l.id === id ? { ...l, name: label.name } : l)))
    return label
  }

  const deleteLabel = async (id: string) => {
    const ok = await tryAction('Failed to Delete Label', () =>
      runLocalLabelMutation(`label.deleted:${id}`, () => apiFetch(labelUrl(id), { method: 'DELETE' }))
    )
    if (!ok) return false
    labels.value = labels.value.filter((l) => l.id !== id)
    patchLoadedNoteLabels((noteLabels) => noteLabels.filter((l) => l.id !== id))
    return true
  }

  const reorderLabels = async (ordered: Label[]) => {
    const previous = labels.value
    labels.value = ordered
    const ok = await tryAction('Failed to Reorder Labels', () =>
      runLocalLabelMutation('label.reordered', () =>
        apiFetch('/api/labels/reorder', {
          method: 'PUT',
          body: { order: ordered.map((l, i) => ({ id: l.id, position: i })) },
        })
      )
    )
    if (!ok) labels.value = previous
    return ok
  }

  return {
    labels: readonly(labels),
    fetchLabels,
    createLabel,
    renameLabel,
    deleteLabel,
    reorderLabels,
  }
}
