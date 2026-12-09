import { computed, onBeforeUnmount, ref, watch } from 'vue'

import { queryClient } from '@/api-client'
import {
  MIN_CONTACT_SUGGEST_LENGTH,
  useGetContactSuggestionsQuery,
} from '@/commons/queries/getContactSuggestions.query'
import type { ContactSuggestionsParameters } from '@/commons/utils/contactSuggestions'

const SUGGEST_DEBOUNCE_MS = 250

export function useComposeRecipientSuggestions(options: {
  getSearchTerm: () => string
  getParameters: () => ContactSuggestionsParameters
}) {
  const debouncedSearchTerm = ref('')
  const isOpen = ref(false)
  const removedSuggestionIds = ref<Set<string>>(new Set())
  let debounceTimer: ReturnType<typeof setTimeout> | null = null

  const parameters = computed(() => options.getParameters())
  const isQueryEnabled = ref(false)
  const forceEmptySearch = ref(false)

  const { query, suggestions } = useGetContactSuggestionsQuery(
    debouncedSearchTerm,
    parameters,
    isQueryEnabled,
    forceEmptySearch,
  )

  const isLoading = computed(() => query.isFetching.value)

  const visibleSuggestions = computed(() =>
    suggestions.value.filter((item) => !removedSuggestionIds.value.has(item.id)),
  )

  function close(): void {
    isOpen.value = false
    isQueryEnabled.value = false
    debouncedSearchTerm.value = ''
    forceEmptySearch.value = false
  }

  function scheduleSearch(): void {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
    }

    const term = options.getSearchTerm()

    if (term.trim().length < MIN_CONTACT_SUGGEST_LENGTH) {
      close()
      return
    }

    removedSuggestionIds.value = new Set()

    debounceTimer = setTimeout(() => {
      debouncedSearchTerm.value = term.trim()
      isQueryEnabled.value = true
    }, SUGGEST_DEBOUNCE_MS)
  }

  function openIfNeeded(): void {
    const term = options.getSearchTerm().trim()

    if (term.length >= MIN_CONTACT_SUGGEST_LENGTH && visibleSuggestions.value.length > 0) {
      isOpen.value = true
      return
    }

    scheduleSearch()
  }

  function forceSearch(): void {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
    }

    removedSuggestionIds.value = new Set()
    forceEmptySearch.value = true

    const term = options.getSearchTerm().trim()

    debounceTimer = setTimeout(() => {
      debouncedSearchTerm.value = term
      isQueryEnabled.value = true
    }, SUGGEST_DEBOUNCE_MS)
  }

  function removeSuggestion(id: string): void {
    const next = new Set(removedSuggestionIds.value)
    next.add(id)
    removedSuggestionIds.value = next
    void queryClient.invalidateQueries({ queryKey: ['Contacts', 'GetContactSuggestions'] })
  }

  watch(visibleSuggestions, (items) => {
    if (!isQueryEnabled.value) {
      return
    }

    if (forceEmptySearch.value) {
      isOpen.value = items.length > 0
      return
    }

    if (debouncedSearchTerm.value.length < MIN_CONTACT_SUGGEST_LENGTH) {
      return
    }

    isOpen.value = items.length > 0
  })

  watch(
    () => query.isError.value,
    (hasError) => {
      if (hasError && isQueryEnabled.value) {
        close()
      }
    },
  )

  onBeforeUnmount(() => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
    }
  })

  return {
    suggestions: visibleSuggestions,
    isLoading,
    isOpen,
    scheduleSearch,
    openIfNeeded,
    close,
    forceSearch,
    removeSuggestion,
  }
}
