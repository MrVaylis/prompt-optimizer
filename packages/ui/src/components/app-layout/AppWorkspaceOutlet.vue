<template>
    <RouterView v-slot="{ Component, route }">
        <component
            :is="Component"
            :key="route.fullPath"
            :ref="(instance: unknown) => setWorkspaceRef(instance, route.name)"
        />
    </RouterView>
</template>

<script setup lang="ts">
import { RouterView } from "vue-router";

defineProps<{
    setWorkspaceRef: (instance: unknown, routeName: string | symbol | null | undefined) => void;
}>();
</script>
