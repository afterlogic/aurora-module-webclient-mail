<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'

import { useComposeSendSave } from '../composables/useComposeSendSave'
import {
  COMPOSE_EDITOR_HOTKEYS,
  formatComposeHotkeyLabel,
  getComposeSaveHotkeyLabel,
  getComposeSendHotkeyLabel,
} from '../utils/composeHotkeyLabel'

interface ComposeHotkeyHint {
  value: string
  action: string
  visible: boolean
}

const settingsStore = useSettingsStore()
const { draftFolderIsAvailable } = useComposeSendSave()

const panelBottomRef = ref<HTMLElement | null>(null)
const moreHintsRef = ref<HTMLElement | null>(null)
const rowHotkeyRefs = ref<HTMLElement[]>([])
const isMoreExpanded = ref(false)
const showMoreHints = ref(false)
const overflowIndices = ref<Set<number>>(new Set())

let resizeObserver: ResizeObserver | null = null
let documentClickListener: ((event: MouseEvent) => void) | null = null

const hotkeys = computed<ComposeHotkeyHint[]>(() => {
  const items: ComposeHotkeyHint[] = []
  const sendHotkey = getComposeSendHotkeyLabel(
    settingsStore.composeToolbarSettings.allowQuickSendOnCompose,
  )

  if (sendHotkey !== '') {
    items.push({
      value: sendHotkey,
      action: t('MAILWEBCLIENT/LABEL_SEND_HOTKEY'),
      visible: true,
    })
  }

  items.push({
    value: getComposeSaveHotkeyLabel(),
    action: t('MAILWEBCLIENT/LABEL_SAVE_HOTKEY'),
    visible: draftFolderIsAvailable.value,
  })

  for (const editorHotkey of COMPOSE_EDITOR_HOTKEYS) {
    items.push({
      value: formatComposeHotkeyLabel(editorHotkey.key),
      action: t(editorHotkey.labelKey),
      visible: true,
    })
  }

  return items
})

function setRowHotkeyRef(element: unknown, index: number): void {
  if (!(element instanceof HTMLElement)) {
    return
  }

  rowHotkeyRefs.value[index] = element
}

function isHotkeyInRow(index: number): boolean {
  const hotkey = hotkeys.value[index]

  if (!hotkey?.visible) {
    return false
  }

  return !overflowIndices.value.has(index)
}

function isHotkeyInDropdown(index: number): boolean {
  const hotkey = hotkeys.value[index]

  if (!hotkey?.visible) {
    return false
  }

  return overflowIndices.value.has(index)
}

function detachDocumentClickListener(): void {
  if (documentClickListener) {
    document.removeEventListener('click', documentClickListener)
    documentClickListener = null
  }
}

function setMoreExpanded(value: boolean): void {
  isMoreExpanded.value = value

  if (!value) {
    detachDocumentClickListener()
    return
  }

  window.setTimeout(() => {
    documentClickListener = (event: MouseEvent) => {
      const root = moreHintsRef.value

      if (root && !root.contains(event.target as Node)) {
        setMoreExpanded(false)
      }
    }

    document.addEventListener('click', documentClickListener)
  }, 0)
}

function toggleMoreExpanded(): void {
  setMoreExpanded(!isMoreExpanded.value)
}

function measureElementWidth(element: HTMLElement): number {
  const previousDisplay = element.style.display
  element.style.display = 'inline-block'
  const width = element.offsetWidth
  element.style.display = previousDisplay

  return width
}

function updateOverflowLayout(): void {
  const panel = panelBottomRef.value
  const moreHints = moreHintsRef.value

  if (!panel || !moreHints) {
    return
  }

  const elementWidth = panel.clientWidth
  const newOverflow = new Set<number>()
  let usedWidth = moreHints.offsetWidth
  let allFit = true

  rowHotkeyRefs.value.forEach((rowHotkey, index) => {
    const hotkey = hotkeys.value[index]

    if (!hotkey?.visible || !rowHotkey) {
      return
    }

    const itemWidth = measureElementWidth(rowHotkey)

    if (allFit && usedWidth + itemWidth < elementWidth) {
      usedWidth += itemWidth
      return
    }

    allFit = false
    newOverflow.add(index)
  })

  overflowIndices.value = newOverflow
  showMoreHints.value = !allFit

  if (!showMoreHints.value) {
    setMoreExpanded(false)
  }
}

async function scheduleOverflowLayout(): Promise<void> {
  overflowIndices.value = new Set()
  showMoreHints.value = true
  await nextTick()
  updateOverflowLayout()
}

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      void scheduleOverflowLayout()
    })

    if (panelBottomRef.value) {
      resizeObserver.observe(panelBottomRef.value)
    }
  }

  void scheduleOverflowLayout()
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  detachDocumentClickListener()
})

watch(hotkeys, () => {
  void scheduleOverflowLayout()
})
</script>

<template>
  <div ref="panelBottomRef" class="panel_bottom">
    <span class="text hint">
      <span
        v-for="(hotkey, index) in hotkeys"
        :key="`${hotkey.value}-${index}`"
        :ref="(element) => setRowHotkeyRef(element, index)"
        v-show="isHotkeyInRow(index)"
        class="hotkey"
      >
        <span class="hotkey_value">{{ hotkey.value }}</span>
        <span class="hotkey_action">{{ hotkey.action }}</span>
      </span>
    </span>
    <span
      ref="moreHintsRef"
      v-tooltip="'MAILWEBCLIENT/ACTION_SHOW_MORE_ACTIONS'"
      class="more_hints"
      :class="{ expand: isMoreExpanded }"
      :style="{ display: showMoreHints ? 'inline-block' : 'none' }"
      @click.stop="toggleMoreExpanded"
    >
      <span class="icon"></span>
      <span class="dropdown">
        <span class="dropdown_helper">
          <span class="dropdown_content">
            <span
              v-for="(hotkey, index) in hotkeys"
              :key="`dropdown-${hotkey.value}-${index}`"
              v-show="isHotkeyInDropdown(index)"
              class="item"
            >
              <span class="hotkey_value">{{ hotkey.value }}</span>
              <span class="hotkey_action">{{ hotkey.action }}</span>
            </span>
          </span>
          <span class="dropdown_arrow bottom_arrow">
            <span></span>
          </span>
        </span>
      </span>
    </span>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeHotkeysHints',
}
</script>
