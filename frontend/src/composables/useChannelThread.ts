// src/composables/useChannelThread.ts

import {
  ref,
  computed,
  //type ComputedRef
} from "vue"

export function useChannelThread({

  channelId,

  messageStore,

  memberStore,

  allUsers,

  authStore,

  unreadStore,

  configStore,

  showWarning

}: any) {

  const activeThreadMessage =
    ref<any>(null)

  const threadReplies =
    computed(() => {

      if (
        !activeThreadMessage.value
      ) {
        return []
      }

      const parentId =
        activeThreadMessage.value.id

      const rawMessages =
        messageStore
          .getMessagesByChannel(
            channelId.value
          )

      const membersMap =
        new Map(

          memberStore.members.map(
            (m: any) => [
              Number(m.userId),
              m.username
            ]
          )

        )

      const usersMap =
        new Map(

          allUsers.value.map(
            (u: any) => [
              Number(u.userId),
              u.username
            ]
          )

        )

      return rawMessages

        .filter(
          (m: any) =>
            Number(
              m.replyToMessageId
            ) ===
            Number(parentId)
        )

        .map(
          (m: any) => {

            const msgUserId =
              Number(m.userId)

            return {

              ...m,

              username:

                m.username ||

                membersMap.get(
                  msgUserId
                ) ||

                usersMap.get(
                  msgUserId
                ) ||

                `ユーザー_${msgUserId}`

            }

          }
        )

    })

  function openThread(
    message: any,
    unreadStartMessageId?: number
  ) {

    activeThreadMessage.value =
      message

    if (
      unreadStartMessageId
    ) {

      unreadStore.markAsRead(
        channelId.value,
        unreadStartMessageId,
        true,
        true
      )

    }

  }

  function closeThread() {

    activeThreadMessage.value =
      null

  }

  async function
  submitThreadReply(
    replyContent: string
  ) {

    if (
      !authStore.user
    ) {
      return
    }

    if (
      !activeThreadMessage.value
    ) {
      return
    }

    const maxLength =
      configStore.config
        ?.message
        ?.maxLength
      ?? 1000

    if (
      replyContent.length >
      maxLength
    ) {

      await showWarning(

        "メッセージ",

        `メッセージは${maxLength}文字以内で入力してください。`

      )

      return

    }

    try {

      await messageStore
        .sendMessage(

          channelId.value,

          replyContent,

          activeThreadMessage
            .value
            .id

        )

    } catch (
      e: any
    ) {

      await showWarning(

        "メッセージ",

        e.message ??
        "返信の送信に失敗しました"

      )

    }

  }

  return {

    activeThreadMessage,

    threadReplies,

    openThread,

    closeThread,

    submitThreadReply

  }

}