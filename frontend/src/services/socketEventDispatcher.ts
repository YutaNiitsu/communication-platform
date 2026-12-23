import {notifyCreated} from './desktopNotification'
import {useAuthStore} from '@/stores/useAuthStore'
// src/services/socketEventDispatcher.ts

import { useChannelStore } from "@/stores/useChannelStore"
import { useMemberStore } from "@/stores/useMemberStore"
import { useMessageStore } from "@/stores/useMessageStore"
import { useUnreadStore } from "@/stores/useUnreadStore"

export async function dispatchSocketEvent(
  event: any
) {

  if (!event) {
    return
  }

  const eventType =
    event.event ??
    event.action

  const channelStore =
    useChannelStore()

  const memberStore =
    useMemberStore()

  const messageStore =
    useMessageStore()

  const unreadStore =
    useUnreadStore()

  switch (eventType) {

    // ==============================
    // Channel
    // ==============================

    case "channel_created":

      channelStore
        .applyWebSocketEvent(
          event
        )

      break
      
    case "channel_updated":

      channelStore
        .applyWebSocketEvent(
          event
        )

      break

    case "channel_deleted":
      unreadStore.forget(Number(event.channel_id??event.channelId))

      channelStore
        .applyWebSocketEvent(
          event
        )

      break

    // ==============================
    // Member
    // ==============================

    case "channel_joined":

      await memberStore
        .onChannelJoined(
          event
        )

      break

    case "channel_left":
      if(Number(event.user_id??event.userId)===Number(useAuthStore().user?.userId)){
        const c=Number(event.channel_id??event.channelId)
        unreadStore.forget(c)
        messageStore.messages=messageStore.messages.filter(m=>m.channelId!==c)
      }

      await memberStore
        .onChannelLeft(
          event
        )

      break

    // ==============================
    // Message
    // ==============================

    case "sync_result":

      messageStore
        .onSyncResult(
          event
        )

      break

    case "message_created":

      {
        const created=messageStore.onMessageCreated(event)
        if(created)void notifyCreated(created)
      }

      break

    case "message_updated":

      messageStore
        .onMessageUpdated(
          event
        )

      break

    case "message_deleted":

      messageStore
        .onMessageDeleted(
          event
        )

      break

    // ==============================
    // Reaction
    // ==============================

    case "reaction_added":

      messageStore
        .onReactionAdded(
          event
        )

      break

    case "reaction_removed":

      messageStore
        .onReactionRemoved(
          event
        )

      break

    // ==============================
    // Attachment
    // ==============================

    case "attachment_added":

      messageStore
        .onAttachmentAdded(
          event
        )

      break

    case "attachment_removed":

      messageStore
        .onAttachmentRemoved(
          event
        )

      break

    // ==============================
    // Unread
    // ==============================

    case "unread_count_updated":
      await unreadStore.loadUnreadCounts()
      break
    case "read_state_updated":
      unreadStore.apply(event.state)
      break

    default:

      console.warn(
        "Unhandled WebSocket Event:",
        eventType,
        event
      )

  }

}