<script setup lang="ts">
import {
  computed,
  nextTick,
  onMounted,
  ref,
  watch,
} from 'vue'

import { useDropdownOutsideClose } from '@/commons/composables/useDropdownExpand'
import {
  getArrayRecipients,
  getEmailParts,
  isCorrectEmail,
} from '@/commons/utils/addressUtils'
import type { ContactSuggestionItem } from '@/commons/utils/contactSuggestions'
import {
  isGroupSuggestionItem,
  recipientFromSuggestion,
} from '@/commons/utils/contactSuggestions'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'

import { useComposeRecipientSuggestions } from '../composables/useComposeRecipientSuggestions'
import type { ComposeRecipient } from '../types/recipient'

const props = withDefaults(
  defineProps<{
    modelValue: ComposeRecipient[]
    inputId?: string
    tabindex?: number
    exceptEmails?: string[]
    disabled?: boolean
    suggestionsStorage?: string
    addContactGroups?: boolean
    addUserGroups?: boolean
  }>(),
  {
    inputId: '',
    tabindex: 2,
    exceptEmails: () => [],
    disabled: false,
    suggestionsStorage: 'all',
    addContactGroups: true,
    addUserGroups: undefined,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: ComposeRecipient[]]
}>()

const settingsStore = useSettingsStore()

const wrapperRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)
const fakeSpanRef = ref<HTMLSpanElement | null>(null)
const draftValue = ref('')
const editedRecipient = ref<ComposeRecipient | null>(null)
let draftBeforeEdit = ''
const editedIndex = computed(() => props.modelValue.findIndex(
  (recipient) => recipient.email === editedRecipient.value?.email,
))
const recipientRows = computed(() => {
  const rows = props.modelValue.map((recipient, index) => ({ recipient, index }))
  const inputRow = { recipient: null, index: -1 }
  const index = editedIndex.value
  return index < 0
    ? [...rows, inputRow]
    : [...rows.slice(0, index), inputRow, ...rows.slice(index + 1)]
})
const activeSuggestionIndex = ref(-1)
const selectedCapsuleIndex = ref(-1)
const pickingSuggestion = ref(false)
const dropdownStyle = ref<Record<string, string>>({})

const allowUserGroups = computed(() =>
  props.addUserGroups ?? settingsStore.mailModuleSettings.allowUserGroupsInComposeAutocomplete,
)

const {
  suggestions,
  isOpen: isSuggestionsOpen,
  scheduleSearch,
  openIfNeeded,
  close: closeSuggestions,
  forceSearch,
  removeSuggestion,
} = useComposeRecipientSuggestions({
  getSearchTerm: () => draftValue.value,
  getParameters: () => ({
    storage: props.suggestionsStorage,
    addContactGroups: props.addContactGroups,
    addUserGroups: allowUserGroups.value,
    addEmailsToGroups: true,
    withoutEmptyEmails: true,
    exceptEmails: props.exceptEmails,
    getExceptEmails: () => props.exceptEmails,
  }),
})

// Shared compose dropdown registry: click-outside + mutual exclusion with toolbar menus.
// Only closes the suggestion list — draft commit still happens on blur.
useDropdownOutsideClose({
  isOpen: isSuggestionsOpen,
  rootRef: wrapperRef,
  onClose: closeSuggestions,
})

const serializedValue = computed(() =>
  props.modelValue.map((recipient) => recipient.fullEmail).join(', '),
)

function recipientKey(recipient: ComposeRecipient): string {
  return recipient.email.toLowerCase()
}

function isRecipientValid(recipient: ComposeRecipient): boolean {
  return isCorrectEmail(recipient.email)
}

function hasRecipient(email: string): boolean {
  const normalizedEmail = email.toLowerCase()

  return props.modelValue.some(
    (recipient, index) =>
      index !== editedIndex.value && recipient.email.toLowerCase() === normalizedEmail,
  )
}

function emitRecipients(recipients: ComposeRecipient[]): void {
  emit('update:modelValue', recipients)
}

function updateDropdownPosition(): void {
  const wrapper = wrapperRef.value
  const input = inputRef.value

  if (!wrapper || !input) {
    return
  }

  const wrapperRect = wrapper.getBoundingClientRect()
  const inputRect = input.getBoundingClientRect()

  dropdownStyle.value = {
    top: `${inputRect.bottom - wrapperRect.top}px`,
  }
}

function resizeInput(): void {
  const input = inputRef.value
  const fakeSpan = fakeSpanRef.value

  if (!input || !fakeSpan) {
    return
  }

  const width = Math.max(25, fakeSpan.offsetWidth + 12)
  input.style.width = `${width}px`
}

function buildRecipientFromValue(value: string): ComposeRecipient | null {
  const trimmed = value.trim()

  if (trimmed === '') {
    return null
  }

  const recipient = getEmailParts(trimmed)
  const email = recipient.email || trimmed

  if (hasRecipient(email)) {
    return null
  }

  return {
    name: recipient.name,
    email,
    fullEmail: recipient.fullEmail || trimmed,
  }
}

function addRecipients(additions: ComposeRecipient[]): void {
  if (additions.length === 0) {
    return
  }

  const recipients = [...props.modelValue]
  const index = editedIndex.value
  recipients.splice(index < 0 ? recipients.length : index, index < 0 ? 0 : 1, ...additions)
  emitRecipients(recipients)
}

function addRecipientsFromText(value: string, allowInvalid = false): void {
  const additions: ComposeRecipient[] = []
  for (const recipient of getArrayRecipients(value, allowInvalid)) {
    const email = recipient.email || recipient.fullEmail.trim()
    if (!email || (!allowInvalid && !isCorrectEmail(email))) {
      continue
    }
    if (hasRecipient(email)
      || additions.some((entry) => entry.email.toLowerCase() === email.toLowerCase())) {
      continue
    }

    additions.push({
      name: recipient.name,
      email,
      fullEmail: recipient.fullEmail || email,
    })
  }
  addRecipients(additions)
}

function finishEdit(): void {
  draftValue.value = editedRecipient.value ? draftBeforeEdit : ''
  editedRecipient.value = null
  draftBeforeEdit = ''
  selectedCapsuleIndex.value = -1
}

function commitDraft(): void {
  const recipient = buildRecipientFromValue(draftValue.value)
  if (recipient && isRecipientValid(recipient)) {
    if (recipient.fullEmail !== editedRecipient.value?.fullEmail) {
      addRecipients([recipient])
    }
    finishEdit()
  } else if (editedRecipient.value) {
    finishEdit()
  }
}

function removeRecipient(index: number): void {
  emitRecipients(props.modelValue.filter((_, recipientIndex) => recipientIndex !== index))

  if (selectedCapsuleIndex.value === index) {
    selectedCapsuleIndex.value = -1
  } else if (selectedCapsuleIndex.value > index) {
    selectedCapsuleIndex.value -= 1
  }
}

function setInputRef(element: unknown): void {
  inputRef.value = element instanceof HTMLInputElement ? element : null
}

function focusInput(): void {
  inputRef.value?.focus()
}

function focus(): void {
  focusInput()
}

function selectCapsule(index: number): void {
  selectedCapsuleIndex.value = index
  focusInput()
}

function editRecipient(recipient: ComposeRecipient): void {
  if (props.disabled) {
    return
  }

  if (editedRecipient.value) {
    commitDraft()
  }
  draftBeforeEdit = draftValue.value
  editedRecipient.value = recipient
  draftValue.value = recipient.fullEmail
  selectedCapsuleIndex.value = -1
  activeSuggestionIndex.value = -1
  closeSuggestions()
  void nextTick(() => {
    focusInput()
    inputRef.value?.select()
  })
}

function onContainerClick(event: MouseEvent): void {
  if (props.disabled) {
    return
  }

  const target = event.target

  if (target instanceof HTMLAnchorElement) {
    return
  }

  if (target instanceof HTMLLIElement && target.classList.contains('address_capsule')) {
    return
  }

  selectedCapsuleIndex.value = -1
  focusInput()
}

function onInput(event: Event): void {
  const target = event.target

  if (target instanceof HTMLInputElement) {
    draftValue.value = target.value
  }

  selectedCapsuleIndex.value = -1
  resizeInput()
  activeSuggestionIndex.value = -1
  scheduleSearch()
}

function onInputFocus(): void {
  if (draftValue.value.trim() === '') {
    forceSearch()
  } else {
    openIfNeeded()
  }
}

function onInputBlur(): void {
  if (pickingSuggestion.value) {
    return
  }

  window.setTimeout(() => {
    if (pickingSuggestion.value || document.activeElement === inputRef.value) {
      return
    }

    closeSuggestions()
    commitDraft()
  }, 200)
}

function onSuggestionMouseDown(): void {
  pickingSuggestion.value = true
}

function onSuggestionMouseUp(): void {
  window.setTimeout(() => {
    pickingSuggestion.value = false
  }, 0)
}

function onInputKeydown(event: KeyboardEvent): void {
  if (props.disabled) {
    return
  }

  if (event.key === 'Escape' && editedRecipient.value) {
    event.preventDefault()
    event.stopPropagation()
    finishEdit()
    closeSuggestions()
    return
  }

  if (isSuggestionsOpen.value && suggestions.value.length > 0) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      activeSuggestionIndex.value = Math.min(
        activeSuggestionIndex.value + 1,
        suggestions.value.length - 1,
      )
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      activeSuggestionIndex.value = Math.max(activeSuggestionIndex.value - 1, 0)
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      closeSuggestions()
      return
    }

    if (event.key === 'Enter' && activeSuggestionIndex.value >= 0) {
      event.preventDefault()
      selectSuggestion(suggestions.value[activeSuggestionIndex.value])
      return
    }

    if (event.key === 'Tab' && activeSuggestionIndex.value >= 0) {
      event.preventDefault()
      selectSuggestion(suggestions.value[activeSuggestionIndex.value])
      return
    }

    if (event.key === 'Delete' && event.shiftKey && activeSuggestionIndex.value >= 0) {
      event.preventDefault()
      const suggestionToRemove = suggestions.value[activeSuggestionIndex.value]
      if (!suggestionToRemove) {
        return
      }
      const currentLength = suggestions.value.length
      removeSuggestion(suggestionToRemove.id)
      if (activeSuggestionIndex.value >= currentLength - 1) {
        activeSuggestionIndex.value = Math.max(-1, currentLength - 2)
      }
      return
    }
  }

  if (event.key === 'Enter' || event.key === ',' || event.key === ';') {
    event.preventDefault()
    commitDraft()
    closeSuggestions()
    return
  }

  if (event.key === 'Tab') {
    commitDraft()
    closeSuggestions()
    return
  }

  if (event.key === 'Backspace' && !editedRecipient.value && draftValue.value === '') {
    if (selectedCapsuleIndex.value >= 0) {
      event.preventDefault()
      removeRecipient(selectedCapsuleIndex.value)
      return
    }

    if (props.modelValue.length > 0) {
      event.preventDefault()
      removeRecipient(props.modelValue.length - 1)
    }
  }

  if (event.key === 'Delete' && draftValue.value === '' && selectedCapsuleIndex.value >= 0) {
    event.preventDefault()
    removeRecipient(selectedCapsuleIndex.value)
  }
}

function onPaste(event: ClipboardEvent): void {
  const pastedText = event.clipboardData?.getData('text') ?? ''

  if (!/[;,]/.test(pastedText) && !/\s/.test(pastedText.trim())) {
    return
  }

  event.preventDefault()
  const draft = draftValue.value
  const start = inputRef.value?.selectionStart ?? draft.length
  const end = inputRef.value?.selectionEnd ?? start
  addRecipientsFromText(draft.slice(0, start) + pastedText + draft.slice(end), true)
  finishEdit()
}

function selectSuggestion(item: ContactSuggestionItem | undefined): void {
  if (!item) {
    return
  }

  pickingSuggestion.value = false

  if (isGroupSuggestionItem(item)) {
    addRecipientsFromText(item.value, true)
  } else {
    const recipient = recipientFromSuggestion(item)

    if (!hasRecipient(recipient.email) && recipient.email !== '') {
      addRecipients([recipient])
    } else {
      const fallback = buildRecipientFromValue(item.value)
      if (fallback) {
        addRecipients([fallback])
      }
    }
  }

  finishEdit()
  activeSuggestionIndex.value = -1
  closeSuggestions()
  void nextTick(focusInput)
}

function getSuggestionItemClass(item: ContactSuggestionItem): Record<string, boolean> {
  return {
    'menu-item-group': Boolean(item.groupId),
    'menu-item-has-key': item.hasKey === true,
  }
}

function isSuggestionActive(index: number): boolean {
  return index === activeSuggestionIndex.value
}

function getSuggestionLabel(item: ContactSuggestionItem): string {
  return item.label || item.value
}

function getCapsuleClass(recipient: ComposeRecipient, index: number): Record<string, boolean> {
  return {
    found_contact: isRecipientValid(recipient),
    'inputosaurus-selected': selectedCapsuleIndex.value === index,
  }
}

watch(draftValue, () => {
  void nextTick(() => {
    resizeInput()
  })
})

watch(isSuggestionsOpen, (open) => {
  if (open) {
    void nextTick(() => {
      updateDropdownPosition()
    })
  }
})

watch(suggestions, () => {
  if (isSuggestionsOpen.value) {
    void nextTick(() => {
      updateDropdownPosition()
    })
  }
})

onMounted(() => {
  resizeInput()
})

defineExpose({
  focus,
  resizeInput,
  commitPending: commitDraft,
})
</script>

<template>
  <div ref="wrapperRef" class="input inputosaurus">
    <div v-if="disabled" class="disable_mask"></div>
    <div class="inputosaurus_scroll">
      <div class="scroll-inner">
        <ul class="inputosaurus-container" @click="onContainerClick">
          <template
            v-for="{ recipient, index } in recipientRows"
            :key="recipient ? recipientKey(recipient) : -1"
          >
            <li
              v-if="recipient"
              class="address_capsule"
              :class="getCapsuleClass(recipient, index)"
              @click.stop="selectCapsule(index)"
              @dblclick.stop.prevent="editRecipient(recipient)"
            >
              <a
                href="#"
                class="ficon"
                :title="t('COREWEBCLIENT/ACTION_DELETE_ADDRESS')"
                @click.stop.prevent="removeRecipient(index)"
                @dblclick.stop
              >&#x2716;</a>
              <span>{{ recipient.fullEmail }}</span>
              <span
                v-if="recipient.hasKey"
                class="address_capsule_key address_capsule_key_unset"
              ></span>
              <span
                v-if="recipient.hasKey && recipient.encryptMessage"
                class="address_capsule_key address_capsule_key_encrypt"
                :title="t('MAILWEBCLIENT/HINT_MESSAGE_ENCRYPT_WITH_KEY')"
              ></span>
              <span
                v-else-if="recipient.hasKey"
                class="address_capsule_key address_capsule_key_not_encrypt"
              ></span>
              <span
                v-if="recipient.hasKey && recipient.signMessage"
                class="address_capsule_key address_capsule_key_sign"
                :title="t('MAILWEBCLIENT/HINT_MESSAGE_SIGN_WITH_KEY')"
              ></span>
            </li>
            <li v-else class="inputosaurus-input inputosaurus-required">
              <input
                :ref="setInputRef"
                :data-compose-recipient-editing="editedRecipient ? '' : undefined"
                :value="draftValue"
                type="text"
                spellcheck="false"
                autocomplete="off"
                autocorrect="off"
                autocapitalize="off"
                :tabindex="tabindex"
                @input="onInput"
                @focus="onInputFocus"
                @blur="onInputBlur"
                @keydown="onInputKeydown"
                @paste="onPaste"
              />
            </li>
          </template>
          <li class="inputosaurus-input-hidden inputosaurus-required">
            <input
              :id="inputId || undefined"
              type="text"
              spellcheck="false"
              :tabindex="tabindex"
              :value="serializedValue"
              readonly
            />
          </li>
          <span ref="fakeSpanRef" class="inputosaurus-fake-span">{{ draftValue || ' ' }}</span>
        </ul>
      </div>
    </div>

    <ul
      v-if="isSuggestionsOpen && suggestions.length > 0"
      class="ui-autocomplete ui-menu ui-widget ui-widget-content ui-front compose_recipient_autocomplete"
      :style="dropdownStyle"
      @mousedown="onSuggestionMouseDown"
      @mouseup="onSuggestionMouseUp"
    >
      <li
        v-for="(item, index) in suggestions"
        :key="`${item.id}-${item.value}-${index}`"
        class="ui-menu-item"
        :class="getSuggestionItemClass(item)"
      >
        <a
          href="#"
          :class="{ 'ui-state-active': isSuggestionActive(index) }"
          @mousedown.prevent="selectSuggestion(item)"
        >
          <span v-if="item.isAllUsersGroup" class="all_users_group"></span>
          <span v-else-if="item.isUserGroup" class="user_group"></span>
          <span v-else-if="item.isContactGroup" class="contact_group"></span>
          <span class="menu-item-label">{{ getSuggestionLabel(item) }}</span>
          <span v-if="item.hasKey" class="key"></span>
        </a>
      </li>
    </ul>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeRecipientInput',
}
</script>
