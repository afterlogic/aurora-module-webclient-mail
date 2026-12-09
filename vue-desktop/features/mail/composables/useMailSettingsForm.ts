import { computed, ref } from 'vue'

import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import { useSettingsTabLifecycle } from '@/features/settings/composables/useSettingsTabLifecycle'

import { LayoutMode, type LayoutModeValue } from '../config/layoutMode'
import {
  StarredMessagesSource,
  type StarredMessagesSourceValue,
} from '../config/starredMessagesSource'
import { useMailSettings } from './useMailSettings'
import { useUpdateMailSettingsMutation } from '../queries/updateMailSettings.mutation'
import { getAdaptedMailsPerPageList } from '../utils/mailsPerPage'
import { isAvailableRegisterMailto, registerMailto } from '../utils/registerMailto'
import { updateMailBootstrapSettings } from '../utils/updateMailBootstrapSettings'

const MAIL_SETTINGS_TAB_NAME = 'mail'

export function useMailSettingsForm() {
  const { settings: savedSettings } = useMailSettings()
  const updateSettingsMutation = useUpdateMailSettingsMutation()
  const { showReport } = useReportPanel()

  const mailsPerPage = ref(savedSettings.value.mailsPerPage)
  const starredMessagesSource = ref<StarredMessagesSourceValue>(
    savedSettings.value.starredMessagesSource,
  )
  const allowAutosaveInDrafts = ref(savedSettings.value.allowAutosaveInDrafts)
  const allowChangeInputDirection = ref(savedSettings.value.allowChangeInputDirection)
  const showMessagesCountInFolderList = ref(savedSettings.value.showMessagesCountInFolderList)
  const layoutMode = ref<LayoutModeValue>(savedSettings.value.layoutMode)

  const allowChangeLayout = computed(() => savedSettings.value.allowChangeLayout)
  const allowChangeStarredMessagesSource = computed(
    () => savedSettings.value.allowChangeStarredMessagesSource,
  )
  const allowShowMessagesCountInFolderList = computed(
    () => savedSettings.value.allowShowMessagesCountInFolderList,
  )
  const isRtl = computed(() => savedSettings.value.isRtl)
  const allowMailto = computed(
    () => savedSettings.value.allowAppRegisterMailto && isAvailableRegisterMailto(),
  )
  const mailsPerPageValues = computed(() =>
    getAdaptedMailsPerPageList(savedSettings.value.mailsPerPage),
  )
  const layoutModeValues = computed(() => [
    { text: t('MAILWEBCLIENT/LABEL_VERT_SPLIT_LAYOUT'), value: LayoutMode.Vertical },
    { text: t('MAILWEBCLIENT/LABEL_HORIZ_SPLIT_LAYOUT'), value: LayoutMode.Horizontal },
    { text: t('MAILWEBCLIENT/LABEL_SEPARATED_LAYOUT'), value: LayoutMode.Separated },
  ])
  const starredMessagesSourceValues = computed(() => [
    {
      text: t('MAILWEBCLIENT/LABEL_STARRED_MESSAGES_SOURCE_INBOX'),
      value: StarredMessagesSource.InboxOnly,
    },
    {
      text: t('MAILWEBCLIENT/LABEL_STARRED_MESSAGES_SOURCE_ALL_FOLDERS'),
      value: StarredMessagesSource.AllFolders,
    },
  ])
  const isSaving = computed(() => updateSettingsMutation.isPending.value)

  function revert(): void {
    const saved = savedSettings.value

    mailsPerPage.value = saved.mailsPerPage
    starredMessagesSource.value = saved.starredMessagesSource
    allowAutosaveInDrafts.value = saved.allowAutosaveInDrafts
    allowChangeInputDirection.value = saved.allowChangeInputDirection
    showMessagesCountInFolderList.value = saved.showMessagesCountInFolderList
    layoutMode.value = saved.layoutMode
  }

  function hasUnsavedChanges(): boolean {
    const saved = savedSettings.value

    return (
      mailsPerPage.value !== saved.mailsPerPage ||
      starredMessagesSource.value !== saved.starredMessagesSource ||
      allowAutosaveInDrafts.value !== saved.allowAutosaveInDrafts ||
      allowChangeInputDirection.value !== saved.allowChangeInputDirection ||
      showMessagesCountInFolderList.value !== saved.showMessagesCountInFolderList ||
      layoutMode.value !== saved.layoutMode
    )
  }

  function onShow(): void {
    revert()
  }

  async function save(): Promise<void> {
    if (!hasUnsavedChanges()) {
      return
    }

    const saved = savedSettings.value
    const parameters = {
      MailsPerPage: mailsPerPage.value,
      StarredMessagesSource: starredMessagesSource.value,
      AllowAutosaveInDrafts: allowAutosaveInDrafts.value,
      AllowChangeInputDirection: allowChangeInputDirection.value,
      ShowMessagesCountInFolderList: showMessagesCountInFolderList.value,
      LayoutMode: layoutMode.value,
      LayoutByDefault: saved.layoutByDefault,
    }

    try {
      await updateSettingsMutation.mutateAsync(parameters)

      updateMailBootstrapSettings({
        mailsPerPage: parameters.MailsPerPage,
        starredMessagesSource: parameters.StarredMessagesSource,
        allowAutosaveInDrafts: parameters.AllowAutosaveInDrafts,
        allowChangeInputDirection: parameters.AllowChangeInputDirection,
        showMessagesCountInFolderList: parameters.ShowMessagesCountInFolderList,
        layoutMode: parameters.LayoutMode,
        layoutByDefault: parameters.LayoutByDefault,
      })

      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  function onRegisterMailto(): void {
    registerMailto()
  }

  useSettingsTabLifecycle(MAIL_SETTINGS_TAB_NAME, {
    hasUnsavedChanges,
    revert,
    onShow,
  })

  return {
    mailsPerPage,
    starredMessagesSource,
    allowAutosaveInDrafts,
    allowChangeInputDirection,
    showMessagesCountInFolderList,
    layoutMode,
    allowChangeLayout,
    allowChangeStarredMessagesSource,
    allowShowMessagesCountInFolderList,
    isRtl,
    allowMailto,
    mailsPerPageValues,
    layoutModeValues,
    starredMessagesSourceValues,
    isSaving,
    save,
    onRegisterMailto,
  }
}
