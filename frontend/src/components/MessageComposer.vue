<!-- src/components/MessageComposer.vue -->

<template>
  <form
    @submit.prevent="$emit('submit')"
    class="channel-detail__form"
    :style="formStyles"
  >
    <div class="message-input-wrapper">

      <slot name="toolbar" />

      <slot name="mention-popup" />

      <slot name="drop-area" />

      <slot name="attachments" />

      <slot name="plus-menu" />

      <div class="input-inner-controls">

        <span
          class="message-char-counter"
          :class="{
            'is-error':
              currentLength > maxLength
          }"
        >
          {{ currentLength }}
          /
          {{ maxLength }}
        </span>

      </div>

    </div>

    <button
      type="submit"
      class="btn btn--submit"
    >
      送信
    </button>

  </form>
</template>

<script setup lang="ts">

defineProps<{

  formStyles: Record<
    string,
    string | number
  >

  currentLength: number

  maxLength: number

}>()

defineEmits<{

  submit: []

}>()

</script>
