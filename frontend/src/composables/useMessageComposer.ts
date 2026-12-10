// src/composables/useMessageComposer.ts

import {
  ref,
  nextTick,
  type Ref
} from "vue"

export interface SelectedMention {

  userId: number

  username: string

  start: number

  end: number

}

export function useMessageComposer(

  allUsers: Ref<any[]>,

  members: Ref<any[]>

) {

  const newMessage =
    ref("")

  const previousMessage =
    ref("")

  const textareaRef =
    ref<HTMLTextAreaElement | null>(
      null
    )

  const selectedMentions =
    ref<SelectedMention[]>([])

  const showMentionPopup =
    ref(false)

  const mentionCandidates =
    ref<any[]>([])

  const isMentionMode =
    ref(false)

  const mentionStartIndex =
    ref<number | null>(null)

  const mentionEndIndex =
    ref<number | null>(null)

  function handleBeforeInput(
    event: InputEvent
  ) {

    if (event.isComposing) {
      return
    }

    if (
      event.inputType !==
        "insertText" ||
      event.data !== "@"
    ) {
      return
    }

    const textarea =
      textareaRef.value

    if (!textarea) {
      return
    }

    const cursorPosition =
      textarea.selectionStart

    const previousChar =
      cursorPosition > 0
        ? newMessage.value.charAt(
            cursorPosition - 1
          )
        : ""

    if (
      previousChar &&
      /[A-Za-z0-9_.-]/.test(
        previousChar
      )
    ) {
      return
    }

    isMentionMode.value = true

    mentionStartIndex.value =
      cursorPosition
  }

  function updateMentionCandidates(
    query: string
  ) {

    const normalized =
      query.toLowerCase()

    const memberIds =
      new Set(
        members.value.map(
          m => String(m.userId)
        )
      )

    mentionCandidates.value =
      allUsers.value
        .filter(
          u =>
            u.isActive &&
            u.username
              .toLowerCase()
              .includes(
                normalized
              )
        )
        .map(user => ({
          ...user,
          isNotMember:
            !memberIds.has(
              String(
                user.userId
              )
            )
        }))
  }

  function closeMentionMode() {

    isMentionMode.value =
      false

    mentionStartIndex.value =
      null

    mentionEndIndex.value =
      null

    showMentionPopup.value =
      false

    mentionCandidates.value =
      []
  }

  function handleInput() {

    syncSelectedMentions(
      previousMessage.value,
      newMessage.value
    )

    previousMessage.value =
      newMessage.value

    if (
      !isMentionMode.value
    ) {
      return
    }

    const textarea =
      textareaRef.value

    if (
      !textarea ||
      mentionStartIndex.value ===
        null
    ) {
      return
    }

    const cursorPosition =
      textarea.selectionStart

    const query =
      newMessage.value.substring(
        mentionStartIndex.value + 1,
        cursorPosition
      )

    if (
      !/^[\p{L}\p{N}\u3000 _-]*$/u
        .test(query)
    ) {

      closeMentionMode()

      return
    }

    mentionEndIndex.value =
      cursorPosition

    updateMentionCandidates(
      query
    )

    showMentionPopup.value =
      true
  }

  function selectMentionUser(
    user: any
  ) {

    const textarea =
      textareaRef.value

    if (
      !textarea ||
      mentionStartIndex.value ===
        null
    ) {
      return
    }

    const start =
      mentionStartIndex.value

    const end =
      textarea.selectionStart

    const before =
      newMessage.value.substring(
        0,
        start
      )

    const after =
      newMessage.value.substring(
        end
      )

    const mentionText =
      `@${user.username}`

    newMessage.value =
      before +
      mentionText +
      " " +
      after

    selectedMentions.value.push({
      userId:
        Number(user.userId),
      username:
        user.username,
      start,
      end:
        start +
        mentionText.length
    })

    previousMessage.value =
      newMessage.value

    closeMentionMode()

    nextTick(() => {

      textarea.focus()

      const pos =
        start +
        mentionText.length +
        1

      textarea.setSelectionRange(
        pos,
        pos
      )
    })
  }

  function handleMentionCursorMove() {

    if (
      !isMentionMode.value ||
      mentionStartIndex.value ===
        null ||
      mentionEndIndex.value ===
        null
    ) {
      return
    }

    const textarea =
      textareaRef.value

    if (!textarea) {
      return
    }

    const pos =
      textarea.selectionStart

    if (
      pos <
        mentionStartIndex.value ||
      pos >
        mentionEndIndex.value
    ) {

      closeMentionMode()
    }
  }

  function syncSelectedMentions(
    oldText: string,
    newText: string
  ) {

    if (
      oldText === newText ||
      selectedMentions.value
        .length === 0
    ) {
      return
    }

    selectedMentions.value =
      selectedMentions.value.filter(
        mention =>
          newText.includes(
            `@${mention.username}`
          )
      )
  }

  return {

    textareaRef,

    newMessage,

    previousMessage,

    selectedMentions,

    showMentionPopup,

    mentionCandidates,

    handleBeforeInput,

    handleInput,

    selectMentionUser,

    handleMentionCursorMove,

    closeMentionMode

  }
}

