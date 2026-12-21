// src/stores/MessageStore.ts
import { defineStore } from "pinia"
import { MessageClient } from "@/clients/MessageClient"
import { ReactionClient } from "@/clients/ReactionClient"
import { AttachmentClient } from "@/clients/AttachmentClient"
import type { Attachment } from "@/types/Attachment"
import type { Message, Reaction } from "@/types/Message"


export const useMessageStore = defineStore("message", {
  state: () => ({
    messages: [] as Message[]
  }),

  getters: {
    getMessagesByChannel: (state) => (channelId: number) => {
      const targetChannelId = Number(channelId)
      return state.messages.filter(m => Number(m.channelId) === targetChannelId && m.status !== 2)
    },
    latestMessageId: (state) => {
      if (state.messages.length === 0) return 0
      return Math.max(...state.messages.map(m => m.id))
    },
    // --- 追加: WebSocketServiceの再接続時（sync用）に使う、指定チャンネルの最新メッセージID ---
    getLastMessageId: (state) => (channelId: number) => {
      const targetChannelId = Number(channelId)
      const channelMessages = state.messages.filter(m => Number(m.channelId) === targetChannelId)
      if (channelMessages.length === 0) return 0
      return Math.max(...channelMessages.map(m => m.id))
    }
  },

  actions: {
    // --- 添付ファイル DTO 変換（UI 互換） ---
    normalizeAttachment(att: any): Attachment {
      return {
        id: att.id,
        messageId: Number(att.message_id ?? att.messageId),
        originalFileName: att.original_file_name ?? att.originalFileName,
        storedFileName: att.stored_file_name ?? att.storedFileName,
        fileSize: att.file_size ?? att.fileSize,
        fileType: att.file_type ?? att.fileType,
        fileUrl: att.file_url ?? att.fileUrl,
        thumbnailUrl: att.thumbnail_url ?? att.thumbnailUrl ?? null,
        createdAt: att.created_at ?? att.createdAt
      }
    },

    // 過去ログを遡って取得し、配列の先頭に追加する
    // サーバーの has_more フラグ（boolean）を返す
    async fetchPreviousMessages(channelId: number, oldestMessageId: number, range: number = 20) {
      // 動作確認用に遅延を入れる（本番では不要）
      await new Promise(resolve => setTimeout(resolve, 1500));

      const res = await MessageClient.getMessages(channelId, oldestMessageId, range)
      const rawMessagesArray = (res && Array.isArray(res.messages)) ? res.messages : []
      const serverHasMore = res ? (res.hasMore ?? res.has_more ?? false) : false
      
      if (rawMessagesArray.length === 0) {
        return false
      }

      const previousMessagesWithReactions = await Promise.all(
        rawMessagesArray.map(async (item: any) => {
          const m = item.message || item
          let reactions: Reaction[] = []
          try {
            if (item.reactions && Array.isArray(item.reactions)) {
              reactions = item.reactions.map((r: any) => ({
                emoji: r.reactionType || r.emoji,
                users: r.users || []
              }))
            }
          } catch (e) {
            reactions = []
          }

          const attachments = (item.attachments || []).map((att: any) =>
            this.normalizeAttachment(att)
          )

          return {
            id: Number(m.id),
            channelId: Number(m.channelId ?? m.channel_id),
            userId: Number(m.userId ?? m.user_id),
            replyToMessageId: (m.replyToMessageId ?? m.reply_to_message_id) ? Number(m.replyToMessageId ?? m.reply_to_message_id) : null,
            requestId: m.requestId ?? m.request_id ?? '',
            content: m.content,
            mentionedUserIds: m.mentionedUserIds ?? m.mentioned_user_ids ?? [],
            status: m.status ?? 0,
            createdAt: m.createdAt ?? m.created_at,
            updatedAt: m.updatedAt ?? m.updated_at ?? null,
            reactions: reactions,
            attachments: attachments,
            readUsers: m.readUsers ?? m.read_users ?? []
          }
        })
      )

      // 重複を防ぎつつ、既存のメッセージ配列の「先頭（過去側）」に結合する
      const existingIds = new Set(this.messages.map(m => m.id))
      const filteredNewMsgs = previousMessagesWithReactions.filter(m => !existingIds.has(m.id))
      
      this.messages = [...this.messages, ...filteredNewMsgs]
      
      return serverHasMore
    },

    async fetchMessages(channelId: number, messageId?: number, range: number = 20) {
      // 最新のrange件だけ取得
      const res = await MessageClient.getMessages(channelId, messageId, range)

      // APIレスポンスから「messages」配列を安全に取り出す（無い場合は空配列にする）
      const rawMessagesArray = (res && Array.isArray(res.messages)) ? res.messages : [];

      const messagesWithReactions = await Promise.all(
        rawMessagesArray.map(async (item: any) => {
          // item.message からメッセージのメインデータを抽出
          const m = item.message || item; 

          let reactions: Reaction[] = []
          try {
            // APIレスポンス内の reactions を優先して使い、無ければ個別でAPIを叩く
            if (item.reactions && Array.isArray(item.reactions)) {
              reactions = item.reactions.map((r: any) => ({
                emoji: r.reactionType || r.emoji,
                users: r.users || []
              }))
            } else {
              const reactionRes = await ReactionClient.getReactions(m.id)
              reactions = (reactionRes || []).map((r: any) => ({
                emoji: r.reactionType || r.emoji,
                users: r.users || []
              }))
            }
          } catch (e) {
            reactions = []
          }

          const attachments = (item.attachments || []).map((att: any) =>
            this.normalizeAttachment(att)
          )

          return {
            id: Number(m.id),
            channelId: Number(m.channelId ?? m.channel_id),
            userId: Number(m.userId ?? m.user_id),
            requestId: m.requestId ?? m.request_id ?? '',
            replyToMessageId: (m.replyToMessageId ?? m.reply_to_message_id) 
              ? Number(m.replyToMessageId ?? m.reply_to_message_id) 
              : null,
            content: m.content,
            mentionedUserIds: m.mentionedUserIds ?? m.mentioned_user_ids ?? [],
            status: m.status ?? 0,
            createdAt: m.createdAt ?? m.created_at,
            updatedAt: m.updatedAt ?? m.updated_at ?? null,
            reactions: reactions,
            attachments: attachments,
            readUsers: m.readUsers ?? m.read_users ?? []
          }
        })
      )

      this.messages = messagesWithReactions
    },


    async sendMessage(channelId: number, content: string, replyToMessageId?: number | null,mentionedUserIds: number[] = []) {
      const requestId = this.generateRequestId()
      const res = await MessageClient.postMessage(channelId, content, requestId, replyToMessageId,mentionedUserIds)
      const m = res && res.message ? res.message : res
      if (!m || !m.id) return
      
      // res.id ではなく、確実に抽出した m.id（数値型にキャスト）で重複チェックを行う
      const targetId = Number(m.id)
      const exists = this.messages.some(msg => Number(msg.id) === targetId)
      
      if (!exists) {
        const extractedMentions = res && Array.isArray(res.mentions)
          ? res.mentions.map((men: any) => Number(men.mentioned_user_id ?? men.userId ?? men.user_id))
          : mentionedUserIds.map((id: any) => Number(id))
          
        this.messages.unshift({
          id: targetId, // キャスト済みのIDを使用
          channelId: Number(m.channelId ?? m.channel_id ?? channelId),
          userId: Number(m.userId ?? m.user_id),
          replyToMessageId: (m.replyToMessageId ?? m.reply_to_message_id) 
            ? Number(m.replyToMessageId ?? m.reply_to_message_id) 
            : null,
          requestId: m.requestId ?? m.request_id ?? '',
          content: m.content,
          mentionedUserIds: extractedMentions,
          status: m.status ?? 0,
          // 修正: WebSocket側の日時計算（getTime）と100%シンクロさせるため、ISOString 形式などで確実に揃える
          createdAt: m.createdAt ?? m.created_at ?? new Date().toISOString(),
          updatedAt: m.updatedAt ?? m.updated_at ?? null,
          reactions: [],
          attachments: []
        })
      }

      return m.id
    },

    generateRequestId() {
      return (
        Date.now().toString(36) +
        Math.random().toString(36).substring(2)
      )
    },
    

    async updateMessage(messageId: number, content: string, status: number = 0) {
      const res = await MessageClient.updateMessage(messageId, content, status)
      const updated = res.message || res
      const targetId = updated.id || messageId

      const target = this.messages.find(m => m.id === targetId)
      if (target) {
        target.content = updated.content ?? content
        target.status = updated.status ?? status
        target.updatedAt = updated.updatedAt ?? updated.updated_at ?? new Date().toISOString()
      }
    },

    async deleteMessage(messageId: number) {
      const res = await MessageClient.deleteMessage(messageId)
      const targetId = res.id || messageId
      const target = this.messages.find(m => m.id === targetId)
      if (target) {
        target.status = 2
        if (res.updatedAt || res.updated_at) {
          target.updatedAt = res.updatedAt ?? res.updated_at
        }
      }
    },

    async addReaction(messageId: number, emoji: string, currentUserId: number) {
      try {
        await ReactionClient.addReaction(messageId, emoji)
        this.updateLocalReaction(messageId, emoji, currentUserId, 'add')
      } catch (e) {
        console.error("Failed to add reaction:", e)
        throw e
      }
    },

    async removeReaction(messageId: number, emoji: string, currentUserId: number) {
      try {
        await ReactionClient.removeReaction(messageId, emoji)
        this.updateLocalReaction(messageId, emoji, currentUserId, 'remove')
      } catch (e) {
        console.error("Failed to remove reaction:", e)
        throw e
      }
    },

    updateLocalReaction(messageId: number, emoji: string, currentUserId: number, action: 'add' | 'remove') {
      const targetMsg = this.messages.find(m => m.id === messageId)
      if (!targetMsg) return

      if (!targetMsg.reactions) {
        targetMsg.reactions = []
      }

      const targetEmoji = String(emoji).trim()
      const numericUserId = Number(currentUserId)

      if (action === 'add') {
        const sameEmojiReactions = targetMsg.reactions.filter(r => String(r.emoji).trim() === targetEmoji)

        if (sameEmojiReactions.length > 0) {
          const primaryReaction = sameEmojiReactions[0]

          const allUsers = new Set<number>()
          sameEmojiReactions.forEach(r => {
            r.users.forEach(id => allUsers.add(Number(id)))
          })
          allUsers.add(numericUserId)

          primaryReaction.users = Array.from(allUsers)

          targetMsg.reactions = targetMsg.reactions.filter(r => String(r.emoji).trim() !== targetEmoji || r === primaryReaction)
        } else {
          targetMsg.reactions.push({
            emoji: targetEmoji,
            users: [numericUserId]
          })
        }
      } else {
        targetMsg.reactions.forEach(r => {
          if (String(r.emoji).trim() === targetEmoji) {
            r.users = r.users.filter(id => Number(id) !== numericUserId)
          }
        })
        targetMsg.reactions = targetMsg.reactions.filter(r => r.users.length > 0)
      }
    },

    async uploadAttachment(messageId: number, file: any) {

      console.log("Uploading attachment for messageId:", messageId, "file:", file)
      
      const res = await AttachmentClient.upload(messageId, file)

      // --- 動作確認用に遅延を入れる（本番では不要） ---
      await new Promise(resolve => setTimeout(resolve, 500));

      const att = res.attachment || res
      const targetMsg = this.messages.find(m => m.id === Number(att.message_id))
      if (!targetMsg) return

      if (!targetMsg.attachments) {
        targetMsg.attachments = []
      }

      // --- DTO 変換統一 ---
      const normalized = this.normalizeAttachment(att)

      targetMsg.attachments.push(normalized)

      // --- Pinia 再描画保証 ---
      targetMsg.attachments = [...targetMsg.attachments]
      this.messages = [...this.messages]
    },

    async getStorageUsage() {
      const res = await AttachmentClient.getStorageUsage()
      return res
    },

    async deleteAttachment(attachmentId: number) {
      const res = await AttachmentClient.delete(attachmentId)
      try {
        // 削除成功後、ローカルのメッセージ配列から該当の添付ファイルを削除する
        this.messages.forEach(msg => {
          if (msg.attachments) {
            msg.attachments = msg.attachments.filter(att => att.id !== attachmentId)
          }
        })
      } catch (error) {
        console.error("Failed to delete attachment:", error)
        throw error
      }
      return res
    },

    onSyncResult(
      event: any
    ) {

      const syncMessages =
        event.messages ?? []

      for (
        const item of syncMessages
      ) {

        const m =
          item.message

        if (
          !m ||
          !m.id
        ) {
          continue
        }

        const exists =
          this.messages.some(
            msg =>
              msg.id === m.id
          )

        if (exists) {
          continue
        }

        const reactions =
          (item.reactions ?? [])
            .map((r: any) => ({
              emoji:
                r.emoji ??
                r.reactionType,

              users:
                r.users ?? []
            }))

        this.messages.push({

          id: m.id,

          channelId:
            Number(
              m.channelId
              ?? m.channel_id
            ),

          userId:
            Number(
              m.userId
              ?? m.user_id
            ),

          replyToMessageId:
            Number(
              m.replyToMessageId
              ?? m.reply_to_message_id
            ) || null,

          requestId:
            m.requestId
            ?? m.request_id
            ?? "",

          content:
            m.content,

          mentionedUserIds:
            m.mentionedUserIds
            ??
            m.mentioned_user_ids
            ??
            [],

          status:
            m.status ?? 0,

          createdAt:
            m.createdAt
            ?? m.created_at,

          updatedAt:
            m.updatedAt
            ?? m.updated_at
            ?? null,

          reactions,

          attachments: [],

          readUsers:
            m.readUsers
            ??
            m.read_users
            ??
            []

        })

      }

    },

    onMessageCreated(
      event: any
    ) {

      const payload =
        event.message ??
        event

      const m =
        payload.message
        ??
        payload

      if (
        !m ||
        !m.id
      ) {
        return
      }

      const id =
        Number(m.id)

      const channelId =
        Number(
          m.channelId
          ?? m.channel_id
          ?? event.channelId
        )

      const userId =
        Number(
          m.userId
          ?? m.user_id
          ?? event.userId
        )

      let exists =
        this.messages.some(
          msg =>
            msg.id === id
        )

      if (!exists) {

        const now =
          new Date(
            m.createdAt
            ?? m.created_at
            ?? new Date()
          ).getTime()

        exists =
          this.messages.some(
            msg => {

              const msgTime =
                new Date(
                  msg.createdAt
                ).getTime()

              return (
                msg.channelId === channelId
                &&
                msg.userId === userId
                &&
                msg.content === m.content
                &&
                Math.abs(
                  now - msgTime
                ) < 3000
              )

            }
          )

      }

      if (exists) {
        return
      }

      this.messages.unshift({

        id,

        channelId,

        userId,

        replyToMessageId:
          Number(
            m.replyToMessageId
            ?? m.reply_to_message_id
          ) || null,

        requestId:
          m.requestId
          ?? m.request_id
          ?? "",

        content:
          m.content,

        mentionedUserIds:
          (
            m.mentionedUserIds
            ??
            m.mentioned_user_ids
            ??
            []
          ).map(
            (id: any) =>
              Number(id)
          ),

        status:
          m.status ?? 0,

        createdAt:
          m.createdAt
          ?? m.created_at
          ?? new Date().toISOString(),

        updatedAt:
          m.updatedAt
          ?? m.updated_at
          ?? null,

        reactions: [],

        attachments: []

      })

    },

    onMessageUpdated(
      event: any
    ) {

      const payload =
        event.message ??
        event

      const targetId =
        payload.id
        ?? event.id

      const target =
        this.messages.find(
          m =>
            m.id === targetId
        )

      if (!target) {
        return
      }

      if (
        payload.content !== undefined
      ) {

        target.content =
          payload.content

      }

      if (
        payload.status !== undefined
      ) {

        target.status =
          payload.status

      }

      target.updatedAt =
        payload.updatedAt
        ??
        payload.updated_at
        ??
        new Date().toISOString()

    },

    onMessageDeleted(
      event: any
    ) {

      const payload =
        event.message ??
        event

      const targetId =
        payload.id
        ?? event.id

      const target =
        this.messages.find(
          m =>
            m.id === targetId
        )

      if (!target) {
        return
      }

      target.status = 2

    },

    onReactionAdded(
      event: any
    ) {

      this.applyReactionEvent(
        event,
        "add"
      )

    },

    onReactionRemoved(
      event: any
    ) {

      this.applyReactionEvent(
        event,
        "remove"
      )

    },

    applyReactionEvent(
      event: any,
      action:
        "add"
        | "remove"
    ) {

      const payload =
        event.message ??
        event

      const messageId =
        payload.messageId
        ??
        payload.message_id

      const emoji =
        payload.reactionType
        ??
        payload.reaction_type
        ??
        payload.emoji

      const userId =
        payload.userId
        ??
        payload.user_id

      if (
        messageId == null ||
        emoji == null ||
        userId == null
      ) {
        return
      }

      this.updateLocalReaction(

        Number(messageId),

        String(emoji),

        Number(userId),

        action

      )

    },

    onAttachmentAdded(event: any){
      const att = event.attachment
      if (!att || !att.id) return

      console.log("WebSocket attachment_added received:", att)

      const targetMsg = this.messages.find(m => m.id === Number(att.message_id))
      if (!targetMsg) return

      if (!targetMsg.attachments) {
        targetMsg.attachments = []
      }

      // --- DTO 変換統一 ---
      const normalized = this.normalizeAttachment(att)

      targetMsg.attachments.push(normalized)

      

      // --- Pinia 再描画保証 ---
      targetMsg.attachments = [...targetMsg.attachments]
      this.messages = [...this.messages]
    },

    onAttachmentRemoved(event: any){
      const msgId = Number(event.message_id)
      const attId = event.attachment_id

      const targetMsg = this.messages.find(m => m.id === msgId)
      if (!targetMsg || !targetMsg.attachments) return

      targetMsg.attachments = targetMsg.attachments.filter(a => a.id !== attId)

      // --- 再描画保証 ---
      targetMsg.attachments = [...targetMsg.attachments]
      this.messages = [...this.messages]
    }
  }
})