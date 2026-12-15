// src/composables/useMarkdownEditor.ts

import { nextTick, type Ref } from "vue"

export type MarkdownFormat =
  | "bold"
  | "italic"
  | "strike"
  | "inlineCode"
  | "codeBlock"
  | "quote"
  | "bulletList"
  | "orderedList"
  | "link"

export function useMarkdownEditor(
  textareaRef: Ref<HTMLTextAreaElement | null>,
  content: Ref<string>,
  autoResize: () => void
) {

  function applyMarkdownFormat(
    format: MarkdownFormat
  ) {

    switch (format) {

      case "bold":
        applyInlineFormat("**")
        break

      case "italic":
        applyInlineFormat("*")
        break

      case "strike":
        applyInlineFormat("~~")
        break

      case "inlineCode":
        applyInlineFormat("`")
        break

      case "codeBlock":
        applyCodeBlock()
        break

      case "quote":
        applyLinePrefix("> ")
        break

      case "bulletList":
        applyLinePrefix("- ")
        break

      case "orderedList":
        applyOrderedList()
        break

      case "link":
        applyLink()
        break
    }
  }

  function applyInlineFormat(
    marker: string
  ) {

    const textarea =
      textareaRef.value

    if (!textarea) {
      return
    }

    const start =
      textarea.selectionStart

    const end =
      textarea.selectionEnd

    const before =
      content.value.substring(
        0,
        start
      )

    const selectedText =
      content.value.substring(
        start,
        end
      )

    const after =
      content.value.substring(
        end
      )

    const hasSelection =
      start !== end

    if (hasSelection) {

      content.value =
        before +
        marker +
        selectedText +
        marker +
        after

      nextTick(() => {

        textarea.focus()

        textarea.setSelectionRange(
          start,
          end +
          marker.length * 2
        )

        autoResize()

      })

      return
    }

    content.value =
      before +
      marker +
      marker +
      after

    nextTick(() => {

      textarea.focus()

      const cursorPosition =
        start +
        marker.length

      textarea.setSelectionRange(
        cursorPosition,
        cursorPosition
      )

      autoResize()

    })
  }

  function applyCodeBlock() {

    const textarea =
      textareaRef.value

    if (!textarea) {
      return
    }

    const start =
      textarea.selectionStart

    const end =
      textarea.selectionEnd

    const before =
      content.value.substring(
        0,
        start
      )

    const selectedText =
      content.value.substring(
        start,
        end
      )

    const after =
      content.value.substring(
        end
      )

    const formatted =
      start !== end
        ? `\`\`\`\n${selectedText}\n\`\`\``
        : "```\n\n```"

    content.value =
      before +
      formatted +
      after

    nextTick(() => {

      textarea.focus()

      textarea.setSelectionRange(
        start +
        4,
        start +
        4
      )

      autoResize()

    })
  }

  function applyLinePrefix(
    prefix: string
  ) {

    const textarea =
      textareaRef.value

    if (!textarea) {
      return
    }

    const start =
      textarea.selectionStart

    const end =
      textarea.selectionEnd

    const before =
      content.value.substring(
        0,
        start
      )

    const selectedText =
      content.value.substring(
        start,
        end
      )

    const after =
      content.value.substring(
        end
      )

    if (start !== end) {

      const formatted =
        selectedText
          .split("\n")
          .map(
            line =>
              prefix + line
          )
          .join("\n")

      content.value =
        before +
        formatted +
        after

      return
    }

    content.value =
      before +
      prefix +
      after

    nextTick(() => {

      textarea.focus()

      const cursorPosition =
        start +
        prefix.length

      textarea.setSelectionRange(
        cursorPosition,
        cursorPosition
      )

      autoResize()

    })
  }

  function applyOrderedList() {

    const textarea =
      textareaRef.value

    if (!textarea) {
      return
    }

    const start =
      textarea.selectionStart

    const before =
      content.value.substring(
        0,
        start
      )

    const after =
      content.value.substring(
        start
      )

    content.value =
      before +
      "1. " +
      after

    nextTick(() => {

      textarea.focus()

      textarea.setSelectionRange(
        start + 3,
        start + 3
      )

      autoResize()

    })
  }

  function applyLink() {

    const textarea =
      textareaRef.value

    if (!textarea) {
      return
    }

    const start =
      textarea.selectionStart

    const end =
      textarea.selectionEnd

    const before =
      content.value.substring(
        0,
        start
      )

    const selectedText =
      content.value.substring(
        start,
        end
      )

    const after =
      content.value.substring(
        end
      )

    const template =
      selectedText
        ? `[${selectedText}](URL)`
        : "[表示文字](URL)"

    content.value =
      before +
      template +
      after

    nextTick(() => {

      textarea.focus()

      autoResize()

    })
  }

  function handleMarkdownEnter(
    event: KeyboardEvent
  ) {

    if (
      event.key !== "Enter"
    ) {
      return
    }

    if (
      event.shiftKey
    ) {
      return
    }

    const textarea =
      textareaRef.value

    if (!textarea) {
      return
    }

    const start =
      textarea.selectionStart

    const value =
      content.value

    const lineStart =
      value.lastIndexOf(
        "\n",
        start - 1
      ) + 1

    const currentLine =
      value.slice(
        lineStart,
        start
      )

    let nextPrefix:
      string | null = null

    const bulletMatch =
      currentLine.match(
        /^(\s*)- /
      )

    if (bulletMatch) {

      nextPrefix =
        `${bulletMatch[1]}- `
    }

    const quoteMatch =
      currentLine.match(
        /^(\s*)> /
      )

    if (
      !nextPrefix &&
      quoteMatch
    ) {

      nextPrefix =
        `${quoteMatch[1]}> `
    }

    const orderedMatch =
      currentLine.match(
        /^(\s*)(\d+)\. /
      )

    if (
      !nextPrefix &&
      orderedMatch
    ) {

      nextPrefix =
        `${orderedMatch[1]}${Number(
          orderedMatch[2]
        ) + 1}. `
    }

    if (
      !nextPrefix
    ) {
      return
    }

    event.preventDefault()

    content.value =
      value.slice(
        0,
        start
      ) +
      "\n" +
      nextPrefix +
      value.slice(
        start
      )

    nextTick(() => {

      const cursorPosition =
        start +
        nextPrefix.length +
        1

      textarea.focus()

      textarea.setSelectionRange(
        cursorPosition,
        cursorPosition
      )

      autoResize()

    })
  }

  return {

    applyMarkdownFormat,

    handleMarkdownEnter

  }

}