<template>
  <Teleport to="body">
    <dialog ref="panel" class="alert-panel" :class="type" role="alertdialog"
      aria-labelledby="alert-heading" aria-describedby="alert-message"
      @cancel.prevent="dismiss">
      <header>
        <span aria-hidden="true">{{ layout.icon }}</span>
        <h3 id="alert-heading">{{ title }}</h3>
      </header>
      <p id="alert-message">{{ message }}</p>
      <div class="actions">
        <button v-if="layout.choice" type="button" @click="emit('cancel')">キャンセル</button>
        <button type="button" class="primary" @click="emit('confirm')">{{ layout.label }}</button>
      </div>
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watchPostEffect } from "vue"
import type { AlertType } from "@/composables/useAlertDialog"

const props = defineProps<{
  visible: boolean
  title: string
  message: string
  type: AlertType
}>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()
const layouts = {
  info: { icon: "ℹ️", label: "OK", choice: false },
  confirm: { icon: "❓", label: "実行", choice: true },
  warn: { icon: "⚠️", label: "続行", choice: true },
  error: { icon: "❌", label: "閉じる", choice: false }
}
const layout = computed(() => layouts[props.type])
const panel = ref<HTMLDialogElement | null>(null)

function dismiss() {
  if (layout.value.choice) emit("cancel")
  else emit("confirm")
}

watchPostEffect(() => {
  const el = panel.value
  if (!el) return
  if (!props.visible) {
    if (el.open) el.close()
    return
  }
  // 新しい確認ではキャンセルにフォーカスする
  const first = el.querySelector<HTMLButtonElement>(layout.value.choice ? "button:not(.primary)" : ".primary")
  if (!el.open) el.showModal()
  first?.focus()
})
</script>

<style scoped>
.alert-panel {
  box-sizing: border-box;
  width: min(600px, 92vw);
  max-height: 90vh;
  overflow: auto;
  overflow-wrap: anywhere;
  margin: auto;
  padding: 24px;
  background: white;
  color: #202733;
  border: 0;
  border-top: 6px solid var(--accent);
  border-radius: 10px;
}
.alert-panel::backdrop { background: rgb(15 23 42 / 45%); }
.info { --accent: #1664b4; }
.confirm { --accent: #485364; }
.warn { --accent: #bc4800; }
.error { --accent: #bc2323; }
header, .actions { display: flex; align-items: center; gap: 12px; }
header span { font-size: 30px; }
h3 { margin: 0; font-size: 20px; }
p { white-space: pre-line; line-height: 1.6; margin: 16px 0 24px; }
.actions { justify-content: flex-end; flex-wrap: wrap; }
button { padding: 9px 16px; border: 1px solid #8792a2; border-radius: 6px; background: white; color: #253044; cursor: pointer; }
.primary { background: var(--accent); color: white; border-color: var(--accent); }
button:focus-visible { outline: 2px solid #142339; outline-offset: 3px; }
</style>
