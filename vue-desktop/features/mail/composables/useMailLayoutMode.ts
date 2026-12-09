import { computed, onUnmounted, watch } from 'vue'

import { useSettingsStore } from '@/commons/store'

import { LayoutMode, parseLayoutMode, type LayoutModeValue } from '../config/layoutMode'

const HTML_LAYOUT_CLASSES = ['layout-vertical', 'layout-horiz-split', 'layout-separated'] as const

function layoutModeToHtmlClass(layoutMode: LayoutModeValue): string {
  switch (layoutMode) {
    case LayoutMode.Horizontal:
      return 'layout-horiz-split'
    case LayoutMode.Separated:
      return 'layout-separated'
    default:
      return 'layout-vertical'
  }
}

export function useMailLayoutMode() {
  const settingsStore = useSettingsStore()
  const get = settingsStore.get

  const layoutMode = computed((): LayoutModeValue => {
    const defaultLayout = parseLayoutMode(
      get('MailWebclient.LayoutByDefault'),
      LayoutMode.Vertical,
    )

    return parseLayoutMode(get('MailWebclient.LayoutMode'), defaultLayout)
  })

  const isVerticalLayout = computed(() => layoutMode.value === LayoutMode.Vertical)
  const isHorizontalLayout = computed(() => layoutMode.value === LayoutMode.Horizontal)
  const isSeparatedLayout = computed(() => layoutMode.value === LayoutMode.Separated)

  const stopLayoutClassWatch = watch(
    layoutMode,
    (mode) => {
      const html = document.documentElement

      html.classList.remove(...HTML_LAYOUT_CLASSES)
      html.classList.add(layoutModeToHtmlClass(mode))
    },
    { immediate: true },
  )

  onUnmounted(() => {
    stopLayoutClassWatch()
    document.documentElement.classList.remove(...HTML_LAYOUT_CLASSES)
  })

  return {
    layoutMode,
    isVerticalLayout,
    isHorizontalLayout,
    isSeparatedLayout,
  }
}
