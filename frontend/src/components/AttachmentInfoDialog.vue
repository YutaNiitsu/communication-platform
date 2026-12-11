<template>
  <div
    class="info-overlay"
    @click="close"
  >
    <div
      class="info-modal"
      @click.stop
    >
      <header class="info-header">
        <span>
          添付ファイル情報
        </span>

        <button
          class="close-btn"
          @click="close"
          aria-label="閉じる"
        >
          ×
        </button>
      </header>

      <div class="info-body">
        <table>
          <tbody>

            <tr>
              <th>ファイル名</th>
              <td>{{ attachment.originalFileName }}</td>
            </tr>

            <tr>
              <th>ファイル種別</th>
              <td>{{ attachment.fileType }}</td>
            </tr>

            <tr>
              <th>サイズ</th>
              <td>
                {{ formatSize(attachment.fileSize) }}
              </td>
            </tr>

            <tr>
              <th>作成日時</th>
              <td>
                {{ attachment.createdAt }}
              </td>
            </tr>

          </tbody>
        </table>
      </div>
      <button
        class="close-btn-2"
        @click="close"
        aria-label="閉じる"
      >
        閉じる
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">

const props = defineProps<{
  attachment: any
}>()

const emit =
  defineEmits(["close"])

function close() {
  emit("close")
}

function formatSize(
  bytes: number
) {

  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(
      bytes / 1024
    ).toFixed(2)} KB`
  }

  return `${(
    bytes /
    1024 /
    1024
  ).toFixed(2)} MB`
}

</script>

<style scoped>

.info-overlay {
  position: fixed;
  inset: 0;

  background: rgba(
    0,
    0,
    0,
    0.6
  );

  display: flex;
  justify-content: center;
  align-items: center;

  z-index: 2000;
}

.info-modal {
  background: #fff;

  border-radius: 8px;

  width: 80%;
  max-width: 700px;

  max-height: 90vh;

  display: flex;
  flex-direction: column;

  overflow: hidden;
}

.info-header {
  padding: 12px 16px;

  display: flex;
  justify-content: space-between;
  align-items: center;

  font-weight: bold;

  border-bottom: 1px solid #ddd;
}

.info-body {
  padding: 16px;

  overflow-y: auto;

  color: #333333;
}

.close-btn {
  width: 32px;
  height: 32px;

  border: none;
  border-radius: 50%;

  background: transparent;

  font-size: 20px;
  color: #666;

  cursor: pointer;

  display: flex;
  align-items: center;
  justify-content: center;
}

.close-btn-2 {
  width: 64px;
  height: 32px;
  margin: 4px auto;

  background: transparent;

  font-size: 16px;
  color: #000000;

  cursor: pointer;

  display: flex;
  align-items: center;
  justify-content: center;
}

.close-btn:hover {
  background: #f1f5f9;
  color: #111;
}

.close-btn-2:hover {
  background: #f1f5f9;
  color: #111;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  border: 1px solid #ddd;

  padding: 10px;

  text-align: left;
}

th {
  width: 180px;

  background: #f7f7f7;

  font-weight: 600;
}

td {
  background: #fff;
}
</style>