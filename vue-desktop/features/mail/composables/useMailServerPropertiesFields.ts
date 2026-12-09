import { ref, watch } from 'vue'

export function useMailServerPropertiesFields(defaultPort: number, defaultSslPort: number) {
  const server = ref('')
  const port = ref(defaultPort)
  const useSsl = ref(false)

  watch(useSsl, (ssl) => {
    const currentPort = port.value

    if (ssl) {
      if (currentPort === defaultPort) {
        port.value = defaultSslPort
      }
    } else if (currentPort === defaultSslPort) {
      port.value = defaultPort
    }
  })

  function reset(): void {
    server.value = ''
    useSsl.value = false
    port.value = defaultPort
  }

  return {
    server,
    port,
    useSsl,
    reset,
  }
}
