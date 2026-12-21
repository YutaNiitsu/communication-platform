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

      messageStore
        .onMessageCreated(
          event
        )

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

      unreadStore
        .onUnreadCountUpdated(
          event
        )

      break

    // ==============================
    // Future
    // ==============================

    case "read_state_updated":

      // TODO:
      // readStateStore
      // .onReadStateUpdated(event)

      break

    default:

      console.warn(
        "Unhandled WebSocket Event:",
        eventType,
        event
      )

  }

}