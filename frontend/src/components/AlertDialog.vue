<template>
  <div
    v-if="visible"
    class="alert-overlay"
  >
    <div
      class="dialog"
      :class="type"
    >
      <div class="dialog-header">
        <div class="dialog-icon">

          <span v-if="type === 'success'">
            ✅
          </span>

          <span v-else-if="type === 'warning'">
            ⚠️
          </span>

          <span v-else-if="type === 'error'">
            ❌
          </span>

        </div>

        <h3>
          {{ title }}
        </h3>
      </div>

      <p>
        {{ message }}
      </p>

      <div class="actions">
        <button
          class="ok-btn"
          @click="$emit('confirm')"
        >
          OK
        </button>

        <button
          v-if="type === 'warning'"
          class="cancel-btn"
          @click="$emit('cancel')"
        >
          キャンセル
        </button>
        
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">

defineProps<{
  visible: boolean
  title: string
  message: string
  type?: "success" | "warning" | "error"
  showCancel?: boolean
}>()

defineEmits<{
  confirm: []
  cancel: []
}>()

</script>

<style scoped>

.alert-overlay {
  position: fixed;
  inset: 0;

  background: rgba(
    0,
    0,
    0,
    0.4
  );

  display: flex;
  justify-content: center;
  align-items: center;

  z-index: 3000;
}

.dialog {
  width: 600px;

  background: white;

  border-radius: 8px;

  padding: 20px;

  color: #333333;
}

.dialog.success {
  border-top: 6px solid #4caf50;
}

.dialog.warning {
  border-top: 6px solid #ff9800;
}

.dialog.error {
  border-top: 6px solid #f44336;
}

.actions {
  margin-top: 24px;

  display: flex;
  justify-content: flex-end;

  gap: 12px;
}

.cancel-btn {
  padding: 8px 16px;
}

.ok-btn {
  padding: 8px 16px;

  border: none;

  border-radius: 4px;

  background: #1976d2;
  color: white;

  cursor: pointer;
}

.dialog-header {
  display: flex;
  align-items: center;

  gap: 12px;

  margin-bottom: 16px;
}

.dialog-header h3 {
  margin: 0;

  font-size: 20px;
  font-weight: 600;
}

.dialog-icon {
  font-size: 32px;

  display: flex;
  align-items: center;
  justify-content: center;

  min-width: 40px;
}

</style>