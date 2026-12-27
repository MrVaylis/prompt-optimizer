<template>
  <div class="inline-diff">
    <div v-if="oldText && oldText !== newText" class="diff-row diff-removed" data-testid="patch-before">
      <span class="diff-marker" aria-hidden="true">−</span>
      <span class="diff-value">{{ oldText }}</span>
    </div>
    <div v-if="newText && oldText !== newText" class="diff-row diff-added" data-testid="patch-after">
      <span class="diff-marker" aria-hidden="true">+</span>
      <span class="diff-value">{{ newText }}</span>
    </div>
    <div v-if="oldText === newText" class="diff-row diff-unchanged">{{ newText }}</div>
  </div>
</template>

<script setup lang="ts">
// Patch plans are exact old/new excerpts, not a document-wide edit script. Show
// both complete strings separately so repeated words, Markdown and whitespace
// stay readable and agree with the text that will actually be replaced.
defineProps<{ oldText: string; newText: string }>()
</script>

<style scoped>
.inline-diff {
  font-family: var(--ui-font-mono, monospace);
  line-height: 1.5;
  display: grid;
  gap: 4px;
  min-width: 0;
}
.diff-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px;
  padding: 6px 8px;
  border-radius: 4px;
  color: var(--ui-text-1);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.diff-value {
  min-width: 0;
}
.diff-marker {
  font-weight: 700;
}
.diff-added {
  --diff-color: var(--ui-success);
  background: var(--ui-success-soft);
}
.diff-removed {
  --diff-color: var(--ui-error);
  background: var(--ui-error-soft);
}
.diff-added .diff-marker,
.diff-removed .diff-marker {
  color: color-mix(in srgb, var(--diff-color) 72%, var(--ui-text-1));
}
.diff-unchanged {
  color: var(--ui-text-2);
}
</style>
