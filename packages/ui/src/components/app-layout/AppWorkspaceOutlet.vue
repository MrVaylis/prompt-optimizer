<template>
    <ApiActivityJournal v-if="journal" :journal="journal" />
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
import ApiActivityJournal from "../common/ApiActivityJournal.vue";
import type { ApiActivityJournal as ActivityJournal } from "../../services/api-activity";

defineProps<{
    journal?: ActivityJournal;
    setWorkspaceRef: (instance: unknown, routeName: string | symbol | null | undefined) => void;
}>();
</script>
