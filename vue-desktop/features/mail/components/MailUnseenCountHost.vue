<script setup lang="ts">
import { useMailUnseenCount } from '../composables/useMailUnseenCount'

// App-level subscriber: keeps INBOX/unified counts queries warm outside Mail screen
// (legacy Cache.newMessagesCount). Must run in a component so useQuery has Vue context.
useMailUnseenCount()
</script>

<template />
