import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { SmtpAuthType } from '../config/smtpAuthTypes'
import { useGetMailServersQuery } from '../queries/getMailServers.query'
import type { MailServer } from '../types/mailAccountSettings'

export interface ServerPairServerOption {
  Name: string
  Id: number
}

interface EditableServerSnapshot {
  IncomingServer: string
  IncomingPort: number
  IncomingUseSsl: boolean
  OutgoingServer: string
  OutgoingPort: number
  OutgoingUseSsl: boolean
  OutgoingUseAuth: boolean
  Name: string
  ServerId: number
}

function createManualServerOption(): ServerPairServerOption {
  return {
    Name: t('MAILWEBCLIENT/LABEL_CONFIGURE_SERVER_MANUALLY'),
    Id: 0,
  }
}

function isUseUserCredentials(smtpAuthType: string): boolean {
  return smtpAuthType === SmtpAuthType.UseUserCredentials || smtpAuthType === 'UseUserCredentials'
}

function createEmptySnapshot(): EditableServerSnapshot {
  return {
    IncomingServer: '',
    IncomingPort: 143,
    IncomingUseSsl: false,
    OutgoingServer: '',
    OutgoingPort: 25,
    OutgoingUseSsl: false,
    OutgoingUseAuth: true,
    Name: '',
    ServerId: 0,
  }
}

export function useServerPairPropertiesForm(
  getInitialServer: MaybeRefOrGetter<MailServer | null | undefined>,
  options: { pairId?: string; loadServers?: boolean } = {},
) {
  const pairId = options.pairId ?? 'server_pair'
  const loadServers = options.loadServers ?? true
  const serversQuery = useGetMailServersQuery(loadServers)

  const selectedServerId = ref(0)
  const incomingServer = ref('')
  const incomingPort = ref(143)
  const incomingUseSsl = ref(false)
  const outgoingServer = ref('')
  const outgoingPort = ref(25)
  const outgoingUseSsl = ref(false)
  const outgoingUseAuth = ref(true)
  const savedState = ref('')
  const lastEditableServer = ref<EditableServerSnapshot>(createEmptySnapshot())
  const isApplyingSelection = ref(false)

  const servers = computed(() => serversQuery.data.value ?? [])

  const serverOptions = computed((): ServerPairServerOption[] => {
    const optionsList = servers.value.map((server) => ({
      Name: server.Name || server.IncomingServer,
      Id: server.EntityId,
    }))

    return [createManualServerOption(), ...optionsList]
  })

  const isKnownServerId = computed(() => {
    const serverId = selectedServerId.value

    if (serverId === 0) {
      return false
    }

    return servers.value.some((server) => server.EntityId === serverId)
  })

  // Matches legacy: fields are editable only in "Configure manually" mode for regular users.
  const areServerFieldsEnabled = computed(() => !isKnownServerId.value)

  function snapshotFromCurrentFields(serverId = 0): EditableServerSnapshot {
    return {
      IncomingServer: incomingServer.value,
      IncomingPort: incomingPort.value,
      IncomingUseSsl: incomingUseSsl.value,
      OutgoingServer: outgoingServer.value,
      OutgoingPort: outgoingPort.value,
      OutgoingUseSsl: outgoingUseSsl.value,
      OutgoingUseAuth: outgoingUseAuth.value,
      Name: incomingServer.value,
      ServerId: serverId,
    }
  }

  function snapshotFromMailServer(server: MailServer): EditableServerSnapshot {
    return {
      IncomingServer: server.IncomingServer,
      IncomingPort: server.IncomingPort,
      IncomingUseSsl: server.IncomingUseSsl,
      OutgoingServer: server.OutgoingServer,
      OutgoingPort: server.OutgoingPort,
      OutgoingUseSsl: server.OutgoingUseSsl,
      OutgoingUseAuth: isUseUserCredentials(server.SmtpAuthType),
      Name: server.Name || server.IncomingServer,
      ServerId: server.EntityId || server.ServerId || 0,
    }
  }

  function applySnapshot(snapshot: EditableServerSnapshot): void {
    incomingServer.value = snapshot.IncomingServer
    incomingPort.value = snapshot.IncomingPort
    incomingUseSsl.value = snapshot.IncomingUseSsl
    outgoingServer.value = snapshot.OutgoingServer
    outgoingPort.value = snapshot.OutgoingPort
    outgoingUseSsl.value = snapshot.OutgoingUseSsl
    outgoingUseAuth.value = snapshot.OutgoingUseAuth
  }

  function applyPresetServer(server: MailServer): void {
    incomingServer.value = server.IncomingServer
    incomingPort.value = server.IncomingPort
    incomingUseSsl.value = server.IncomingUseSsl
    outgoingServer.value = server.OutgoingServer
    outgoingPort.value = server.OutgoingPort
    outgoingUseSsl.value = server.OutgoingUseSsl
    outgoingUseAuth.value = isUseUserCredentials(server.SmtpAuthType)
  }

  function applyServer(server: MailServer): void {
    const serverId = server.EntityId || server.ServerId || 0

    lastEditableServer.value = snapshotFromMailServer(server)
    isApplyingSelection.value = true

    // Account-owned servers are not returned by GetServers. Once the list is loaded,
    // fall back to "Configure manually" (Id: 0) while keeping the account server values.
    // Before the list is fetched, keep the EntityId and let the servers watcher normalize.
    if (serversQuery.isFetched.value) {
      const isInList = servers.value.some((entry) => entry.EntityId === serverId)

      selectedServerId.value = isInList ? serverId : 0
    } else {
      selectedServerId.value = serverId
    }

    applySnapshot(lastEditableServer.value)
    captureSavedState()
    isApplyingSelection.value = false
  }

  function resetManualDefaults(): void {
    lastEditableServer.value = createEmptySnapshot()
    applySnapshot(lastEditableServer.value)
  }

  watch(selectedServerId, (serverId, previousServerId) => {
    if (isApplyingSelection.value) {
      return
    }

    if (serverId === 0) {
      applySnapshot(lastEditableServer.value)
      captureSavedState()
      return
    }

    const preset = servers.value.find((server) => server.EntityId === serverId)

    if (preset) {
      const wasManualMode =
        previousServerId === 0 ||
        !servers.value.some((server) => server.EntityId === previousServerId)

      if (wasManualMode) {
        lastEditableServer.value = snapshotFromCurrentFields(lastEditableServer.value.ServerId)
      }

      applyPresetServer(preset)
      captureSavedState()
    }
  })

  watch(
    servers,
    (serverList) => {
      const serverId = selectedServerId.value

      if (serverId === 0) {
        return
      }

      const isInList = serverList.some((server) => server.EntityId === serverId)

      if (!isInList) {
        isApplyingSelection.value = true
        selectedServerId.value = 0
        applySnapshot(lastEditableServer.value)
        captureSavedState()
        isApplyingSelection.value = false
      }
    },
  )

  watch(
    () => toValue(getInitialServer),
    (server) => {
      if (server) {
        applyServer(server)
      } else {
        resetManualDefaults()
        isApplyingSelection.value = true
        selectedServerId.value = 0
        captureSavedState()
        isApplyingSelection.value = false
      }
    },
    { immediate: true },
  )

  function captureSavedState(): void {
    savedState.value = getCurrentState()
  }

  function getCurrentState(): string {
    return [
      selectedServerId.value,
      incomingServer.value,
      incomingPort.value,
      incomingUseSsl.value,
      outgoingServer.value,
      outgoingPort.value,
      outgoingUseSsl.value,
      outgoingUseAuth.value,
    ].join(':')
  }

  function hasUnsavedChanges(): boolean {
    return getCurrentState() !== savedState.value
  }

  function getSmtpAuthType(): string {
    return outgoingUseAuth.value
      ? SmtpAuthType.UseUserCredentials
      : SmtpAuthType.NoAuthentication
  }

  function getParametersForSave(): Record<string, unknown> {
    const initialServer = toValue(getInitialServer)
    let serverId = selectedServerId.value

    if (
      serverId === 0 &&
      initialServer &&
      !servers.value.some((server) => server.EntityId === initialServer.EntityId)
    ) {
      serverId = initialServer.ServerId || initialServer.EntityId
    }

    if (serverId === 0 && lastEditableServer.value.ServerId > 0) {
      serverId = lastEditableServer.value.ServerId
    }

    return {
      ServerId: serverId,
      Name: incomingServer.value,
      IncomingServer: incomingServer.value.trim(),
      IncomingPort: incomingPort.value,
      IncomingUseSsl: incomingUseSsl.value,
      OutgoingServer: outgoingServer.value.trim(),
      OutgoingPort: outgoingPort.value,
      OutgoingUseSsl: outgoingUseSsl.value,
      SmtpAuthType: getSmtpAuthType(),
      SmtpLogin: '',
      SmtpPassword: '',
    }
  }

  function validateBeforeSave(): boolean {
    return (
      incomingServer.value.trim() !== '' &&
      outgoingServer.value.trim() !== '' &&
      incomingPort.value > 0 &&
      outgoingPort.value > 0
    )
  }

  function revert(): void {
    const initialServer = toValue(getInitialServer)

    if (initialServer) {
      applyServer(initialServer)
    } else {
      resetManualDefaults()
      isApplyingSelection.value = true
      selectedServerId.value = 0
      captureSavedState()
      isApplyingSelection.value = false
    }
  }

  return {
    pairId,
    selectedServerId,
    serverOptions,
    incomingServer,
    incomingPort,
    incomingUseSsl,
    outgoingServer,
    outgoingPort,
    outgoingUseSsl,
    outgoingUseAuth,
    areServerFieldsEnabled,
    serversQuery,
    populate: revert,
    revert,
    hasUnsavedChanges,
    getParametersForSave,
    validateBeforeSave,
    captureSavedState,
  }
}
