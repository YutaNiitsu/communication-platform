// src/composables/useMessageEditor.ts

import { ref } from "vue"

export function useMessageEditor(
  messageStore: any,
  configStore: any,
  showError: (
    title: string,
    message: string
  ) => Promise<any>
) {

  const editingMessage =
    ref<any>(null)

  const editContent =
    ref("")

  async function saveEdit() {

    if (
      !editingMessage.value
    ) {
      return
    }

    if (
      !editContent.value.trim()
    ) {
      return
    }

    const maxLength =
      configStore.config
        ?.message
        ?.maxLength ?? 1000

    if (
      editContent.value.length >
      maxLength
    ) {

      await showError(
        "メッセージ",

        `メッセージは${maxLength}文字以内で入力してください。`
      )

      return
    }

    await messageStore
      .updateMessage(

        editingMessage.value.id,

        editContent.value,

        0

      )

    editingMessage.value =
      null

    editContent.value =
      ""

  }

  function openEdit(
    message: any
  ) {

    editingMessage.value =
      message

    editContent.value =
      message.content

  }

  function cancelEdit() {

    editingMessage.value =
      null

    editContent.value =
      ""

  }

  return {

    editingMessage,

    editContent,

    saveEdit,

    openEdit,

    cancelEdit

  }

}