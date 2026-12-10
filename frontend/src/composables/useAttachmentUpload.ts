// src/composables/useAttachmentUpload.ts

import { ref } from "vue"
import { useAlertDialog } from "@/composables/useAlertDialog"
import { useMessageStore } from "@/stores/useMessageStore"

export interface SelectedAttachment {

  file: File

  baseName: string

  extension: string

  previewUrl: string | null
}

const {
  showWarning,
  showError
} = useAlertDialog()

const messageStore = useMessageStore()

export function useAttachmentUpload() {

  const fileInputRef =
    ref<HTMLInputElement | null>(
      null
    )

  const selectedFiles =
    ref<SelectedAttachment[]>([])

  const sendFiles =
    ref<SelectedAttachment[]>([])

  const isDragging =
    ref(false)

  function createAttachment(
    file: File
  ): SelectedAttachment {

    const lastDot =
      file.name.lastIndexOf(".")

    if (lastDot === -1) {

      return {

        file,

        baseName: file.name,

        extension: "",

        previewUrl:
          file.type.startsWith(
            "image/"
          )
            ? URL.createObjectURL(
                file
              )
            : null
      }
    }

    return {

      file,

      baseName:
        file.name.substring(
          0,
          lastDot
        ),

      extension:
        file.name.substring(
          lastDot
        ),

      previewUrl:
        file.type.startsWith(
          "image/"
        )
          ? URL.createObjectURL(
              file
            )
          : null
    }
  }

  function addFiles(
    files: File[]
  ) {

    const MAX_FILE_COUNT =
      10

    const MAX_FILE_SIZE =
      30 * 1024 * 1024

    const MAX_TOTAL_SIZE =
      150 * 1024 * 1024

    if (
      selectedFiles.value.length +
        files.length >
      MAX_FILE_COUNT
    ) {

      showWarning?.(
        "ファイル添付",
        `添付できるファイルは最大${MAX_FILE_COUNT}個までです。`
      )

      return
    }

    for (const file of files) {

      const allowedExt = [

        "pdf",

        "docx",

        "xlsx",

        "pptx",

        "png",

        "jpg",

        "jpeg",

        "webp",

        "gif",

        "md",

        "txt",

        "zip",

        "tar.gz"
      ]

      let ext =
        file.name.toLowerCase()

      if (
        ext.endsWith(
          ".tar.gz"
        )
      ) {

        ext = "tar.gz"

      } else {

        ext = ext.split(".").pop()!
      }

      if (
        !allowedExt.includes(
          ext
        )
      ) {

        showError?.(
          "ファイル添付",
          `このファイル形式（.${ext}）は添付できません。`
        )

        continue
      }

      if (
        file.size >
        MAX_FILE_SIZE
      ) {

        showError?.(
          "ファイル添付",
          "1ファイルの上限（30MB）を超えています。"
        )

        continue
      }

      const currentTotal =
        selectedFiles.value.reduce(
          (
            sum,
            item
          ) =>
            sum +
            item.file.size,
          0
        )

      if (
        currentTotal +
          file.size >
        MAX_TOTAL_SIZE
      ) {

        showError?.(
          "ファイル添付",
          "添付ファイルの合計サイズが上限（150MB）を超えています。"
        )

        continue
      }

      selectedFiles.value.push(
        createAttachment(
          file
        )
      )
    }
  }

  function handleFileSelected(
    event: Event
  ) {

    const files =
      (
        event.target as HTMLInputElement
      ).files

    if (
      !files ||
      files.length === 0
    ) {
      return
    }

    addFiles(
      Array.from(files)
    )

    const input =
      event.target as HTMLInputElement

    input.value = ""
  }

  function removeSelectedFile(
    target:
      SelectedAttachment
  ) {

    selectedFiles.value =
      selectedFiles.value.filter(
        file =>
          file !== target
      )
  }

  async function uploadAttachments(
    messageId: number
  ) {

    for (
      const attachment
      of sendFiles.value
    ) {

      await messageStore.uploadAttachment(
        messageId,
        attachment
      )
    }
  }

  function onDragOver(
    event: DragEvent
  ) {

    event.preventDefault()
  }

  function onDragEnter(
    event: DragEvent
  ) {

    event.preventDefault()

    isDragging.value = true
  }

  function onDragLeave(
    event: DragEvent
  ) {

    event.preventDefault()

    isDragging.value = false
  }

  function onDrop(
    event: DragEvent
  ) {

    event.preventDefault()

    isDragging.value = false

    const files =
      Array.from(
        event.dataTransfer?.files ??
          []
      )

    addFiles(files)
  }

  function preventDefault(
    event: DragEvent
  ) {

    event.preventDefault()
  }

  function sanitizeFileName(
    value: string
  ) {

    return value
      .replace(
        /[\\/:*?"<>|]/g,
        ""
      )
      .replace(
        /\s+/g,
        " "
      )
      .trim()
  }

  function onFileNameInput(

    event: Event,

    attachment:
      SelectedAttachment

  ) {

    attachment.baseName =
      sanitizeFileName(
        (
          event.target as HTMLInputElement
        ).value
      )
  }

  return {

    fileInputRef,

    selectedFiles,

    sendFiles,

    isDragging,

    addFiles,

    handleFileSelected,

    removeSelectedFile,

    uploadAttachments,

    onDragOver,

    onDragEnter,

    onDragLeave,

    onDrop,

    preventDefault,

    onFileNameInput
  }
}