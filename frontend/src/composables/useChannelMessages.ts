import {
  ref,
  nextTick,
  //type ComputedRef
} from "vue"

import {
  MessageReadClient
} from "@/clients/MessageReadClient"

import {
  MessageClient
} from "@/clients/MessageClient"

export function useChannelMessages({

  channelId,

  route,

  configStore,

  channelStore,

  messageStore,

  memberStore,

  unreadStore,

  channelMessages

}: any) {

  const messageList =
    ref<HTMLElement | null>(
      null
    )

  const isNearBottom =
    ref(true)

  const isLoadingPast =
    ref(false)

  const hasMorePastMessages =
    ref(true)

  const unreadStartMessageId =
    ref<number | null>(
      null
    )

  async function loadChannelData(
    targetId: number
  ) {

    if (
      channelStore.channels
        .length === 0
    ) {

      await channelStore
        .fetchChannels()

    }

    const ch =
      await channelStore
        .fetchChannelById(
          targetId
        )

    if (!ch) {
      return
    }

    channelStore
      .setCurrentChannel(ch)

    hasMorePastMessages.value =
      true

    isLoadingPast.value =
      false

    await Promise.all([

      messageStore
        .fetchMessages(
          targetId,
          undefined,
          configStore.config
            ?.message
            ?.pageRange
          || 20
        ),

      memberStore
        .fetchMembers(
          targetId
        )

    ])

    const readState =
      await MessageReadClient
        .getReadState(
          targetId
        )

    const unreadMessage =
      channelMessages.value.find(
        (m: any) =>
          m.id >
          readState.lastReadMessageId
      )

    unreadStartMessageId.value =
      unreadMessage?.id ??
      null

    nextTick(async () => {

      if (
        messageList.value
      ) {

        messageList.value
          .removeEventListener(
            "scroll",
            handleScroll
          )

        messageList.value
          .addEventListener(
            "scroll",
            handleScroll
          )

      }

      if (
        !route.query
          .highlightMessageId
      ) {

        if (
          unreadStartMessageId.value
        ) {

          await scrollToUnreadPosition()

        } else {

          scrollToBottom(
            true
          )

        }

      }

    })

  }

  function scrollToBottom(
    force = false
  ) {

    nextTick(() => {

      if (
        !messageList.value
      ) {
        return
      }

      if (
        force ||
        isNearBottom.value
      ) {

        messageList.value
          .scrollTop =
          messageList.value
            .scrollHeight

      }

    })

  }

  async function
  scrollToUnreadPosition() {

    if (
      !unreadStartMessageId.value
    ) {
      return
    }

    await nextTick()

    const target =
      document.querySelector(

        `[data-message-id="${

          unreadStartMessageId.value

        }"]`

      )

    if (!target) {
      return
    }

    target.scrollIntoView({

      behavior: "auto",

      block: "center"

    })

  }

  async function
  scrollToTargetMessage(
    messageId:
      number | string
  ) {

    const targetIdStr =
      String(messageId)

    let retries = 0

    let target:
      HTMLElement | null =
      null

    while (
      !target &&
      retries < 10
    ) {

      await nextTick()

      target =
        messageList.value
        ?.querySelector(

          `[data-message-id="${targetIdStr}"]`

        ) as HTMLElement

      if (!target) {

        await new Promise(
          resolve =>
            setTimeout(
              resolve,
              50
            )
        )

        retries++

      }

    }

    if (!target) {
      return
    }

    target.scrollIntoView({

      behavior: "smooth",

      block: "center"

    })

  }

  async function
  handleScroll() {

    const el =
      messageList.value

    if (!el) {
      return
    }

    const threshold = 50

    const distance =
      el.scrollHeight -
      el.scrollTop -
      el.clientHeight

    isNearBottom.value =
      distance <= threshold

    if (
      distance <= threshold
    ) {

      const latestMessageId =
        await MessageClient
          .getLatestMessageId(
            channelId.value
          )

      if (
        latestMessageId
      ) {

        await unreadStore
          .markAsRead(

            channelId.value,

            latestMessageId,

            true,

            false

          )

      }

    }

  }

  return {

    messageList,

    isLoadingPast,

    hasMorePastMessages,

    unreadStartMessageId,

    loadChannelData,

    handleScroll,

    scrollToBottom,

    scrollToTargetMessage,

    scrollToUnreadPosition

  }

}