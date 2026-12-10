// src/composables/useEmojiReaction.ts

import { ref } from "vue"

import { EmojiIndex }
  from "emoji-mart-vue-fast/src"

import { useAlertDialog } from "@/composables/useAlertDialog"

const {
  showWarning
} = useAlertDialog()


import data
  from "emoji-mart-vue-fast/data/apple.json"

const emojiIndex =
  new EmojiIndex((data as any).default ?? data)

const emojiI18n = {

  search: "検索",

  notfound:
    "絵文字が見つかりません",

  categories: {

    search: "検索結果",

    recent:
      "よく使う絵文字",

    smileys:
      "顔と感情",

    people: "人",

    nature:
      "動物と自然",

    foods:
      "食べ物と飲み物",

    activity:
      "アクティビティ",

    places:
      "場所と時間と空",

    objects:
      "オブジェクト",

    symbols: "記号",

    flags: "国旗",

    custom:
      "カスタム"
  }
}

export function useEmojiReaction(

  authStore: any,

  messageStore: any,

  channelId: number
) {

  const activeEmojiMessageId =
    ref<number | null>(
      null
    )

  function openEmojiPicker(
    messageId: number
  ) {
    console.log("emoji data", data)
    console.log("emoji index", emojiIndex)
    activeEmojiMessageId.value =
      messageId
  }

  function closeEmojiPicker() {

    activeEmojiMessageId.value =
      null
  }

  async function toggleReaction(

    messageId: number,

    emoji: string

  ) {

    if (!authStore.user) {
      return
    }

    const currentUserId =
      authStore.user.userId

    const messages =
      messageStore
        .getMessagesByChannel(
          channelId
        )

    const targetMessage =
      messages.find(
        (m: any) =>
          m.id === messageId
      )

    if (!targetMessage) {
      return
    }

    if (
      !targetMessage.reactions
    ) {

      targetMessage.reactions =
        []
    }

    const reaction =
      targetMessage.reactions.find(
        (r: any) =>
          r.emoji === emoji
      )

    const hasReacted =
      reaction &&
      reaction.users.includes(
        currentUserId
      )

    try {

      if (hasReacted) {

        await messageStore
          .removeReaction(
            messageId,
            emoji,
            currentUserId
          )

      } else {

        await messageStore
          .addReaction(
            messageId,
            emoji,
            currentUserId
          )
      }

    } catch (e: any) {

      console.error(
        "リアクション更新失敗",
        e
      )

      showWarning?.(
        "リアクション",
        e.response?.data
          ?.message ??
        "リアクション処理に失敗しました。"
      )
    }
  }

  async function onEmojiSelect(
    emoji: any
  ) {

    if (
      activeEmojiMessageId.value ===
      null
    ) {
      return
    }

    await toggleReaction(
      activeEmojiMessageId.value,
      emoji.native
    )

    closeEmojiPicker()
  }

  return {

    emojiIndex,

    emojiI18n,

    activeEmojiMessageId,

    openEmojiPicker,

    closeEmojiPicker,

    toggleReaction,

    onEmojiSelect
  }
}