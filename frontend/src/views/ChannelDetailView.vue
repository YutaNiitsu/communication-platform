<!-- src/views/ChannelDetailView.vue -->
<template>
  <div class="channel-detail__wrapper" :class="{ 'has-thread': activeThreadMessage }">
    <!-- メインコンテンツ領域 -->
    <div class="channel-detail__container" v-if="channel">

      <!-- チャンネル情報エリア -->
      <div class="channel-header-bar" @click="toggleInfo">
        <span class="channel-title-badge">{{ channelInitial }}</span>
        <span class="channel-name">{{ channel.name }}</span>
        <span class="channel-info-hint">▼ チャンネル情報</span>
      </div>
      
      <!-- チャンネル情報モーダル -->
      <ChannelInfoModal
        v-if="showInfo"
        :channel="channel"
        :members="members"
        :all-users="allUsers"
        :channel-id="channelId"
        @close="toggleInfo"
        @leave="leaveChannel"
        @edit="editChannel"
        @archive="archiveChannel"
        @delete="deleteChannel"
        @memberUpdated="reloadMembers"
      />

      <!-- メッセージ一覧 -->
      <ul class="channel-detail__message-list" :class="{ 'is-channel-archived': channel.status === 1 }" ref="messageList">
        <!-- 過去ログ読み込み中のローディングスピナーUI -->
        <li v-if="isLoadingPast" class="message-list__loading-item">
          <div class="loading-spinner"></div>
          <span>過去のメッセージを読み込み中...</span>
        </li>
        <li v-if="channel.status === 1" class="message-list__archive-banner">
          🔒 このチャンネルはアーカイブされているため、閲覧のみ可能です。
        </li>
        <!-- これ以上過去ログがない場合の案内 -->
        <!-- <li v-if="!hasMorePastMessages && channelMessages.length >= FORM_CONFIG.PAGE_RANGE" class="message-list__empty-hint">
          ✨ これより過去のメッセージはありません
        </li> -->
        <ChannelMessageItem
          v-for="m in channelMessages"
          :key="m.id + '-' + m.attachments?.length"
          :channel="channel"
          :message="m"
          :current-user-id="authStore.user?.userId"
          :is-admin="authStore.isAdmin"
          :editing-message="editingMessage"
          v-model:edit-content="editContent"
          :active-kebab-id="activeKebabId"
          :all-users="allUsers"
          :members="members"
          @toggle-reaction="toggleReaction"
          @open-thread="openThread"
          @open-emoji-picker="openEmojiPicker"
          @toggle-kebab="toggleKebab"
          @close-kebab="closeKebab"
          @open-edit="openEdit"
          @delete-message="deleteMessage"
          @save-edit="saveEdit"
          @cancel-edit="cancelEdit"
          @content-mouseover="handleContentMouseOver"
          @content-mouseout="handleContentMouseOut"
        />
      </ul>

      <!-- メッセージ投稿フォーム -->
      <MessageComposer
        v-if="channel.status === 0"
        :form-styles="formStyles"
        :current-length="newMessage.length"
        :max-length="configStore.config!.message.maxLength"
        @submit="submitMessage"
      >
        <template #toolbar>

          <div class="markdown-toolbar">
            <button
              type="button"
              class="markdown-toolbar__button"
              title="太字"
              @click="applyMarkdownFormat('bold')"
            >
              <strong>B</strong>
            </button>

            <button
              type="button"
              class="markdown-toolbar__button"
              title="斜体"
              @click="applyMarkdownFormat('italic')"
            >
              <em>I</em>
            </button>

            <button
              type="button"
              class="markdown-toolbar__button"
              title="取り消し線"
              @click="applyMarkdownFormat('strike')"
            >
              <s>S</s>
            </button>

            <button
              type="button"
              class="markdown-toolbar__button"
              title="リンク"
              @click="applyMarkdownFormat('link')"
            >
              🔗
            </button>

            <button
              type="button"
              class="markdown-toolbar__button"
              title="番号付きリスト"
              @click="applyMarkdownFormat('orderedList')"
            >
              1.
            </button>

            <button
              type="button"
              class="markdown-toolbar__button"
              title="箇条書き"
              @click="applyMarkdownFormat('bulletList')"
            >
              •
            </button>

            <button
              type="button"
              class="markdown-toolbar__button"
              title="引用"
              @click="applyMarkdownFormat('quote')"
            >
              ❝
            </button>

            <button
              type="button"
              class="markdown-toolbar__button"
              title="インラインコード"
              @click="applyMarkdownFormat('inlineCode')"
            >
              &lt;/&gt;
            </button>

            <button
              type="button"
              class="markdown-toolbar__button"
              title="コードブロック"
              @click="applyMarkdownFormat('codeBlock')"
            >
              <span>{ }</span>
            </button>

          </div>
        </template>

        <template #mention-popup>
          <div v-if="showMentionPopup" class="mention-dropdown-menu" ref="mentionDropdownRef">
            <ul class="mention-dropdown__list">
              <li
                v-for="user in mentionCandidates"
                :key="user.userId"
                class="mention-dropdown__item"
                @click="selectMentionUser(user)"
              >
                <span class="mention-username">{{ user.username }}</span>
                <span v-if="user.isNotMember" class="mention-note">チャンネル未参加</span>
              </li>
            </ul>
          </div>
        </template>

        <template #drop-area>
          <div
            class="drop-area"
            :class="{ dragging: isDragging }"
            @dragenter="onDragEnter"
            @dragleave="onDragLeave"
            @dragover="onDragOver"
            @drop="onDrop"
          >
            <textarea 
              ref="textareaRef"
              v-model="newMessage" 
              @beforeinput="handleBeforeInput"
              @input="handleInput"
              @click="handleMentionCursorMove"
              @keyup="handleMentionCursorMove"
              @keydown="handleMarkdownEnter"
              placeholder="メッセージを入力" 
              required 
              :maxlength="configStore.config!.message.maxLength"
            ></textarea>
          </div>
        </template>

        <!-- 送信前添付ファイル一覧 -->
        <template #attachments>
          <div v-if="selectedFiles.length > 0" class="pre-attachment-list">
            <div
              v-for="item in selectedFiles"
              :key="item.file.name"
              class="pre-attachment-item"
            >
              <!-- 画像はサムネイル -->
              <img
                v-if="item.previewUrl"
                :src="item.previewUrl"
                class="pre-attachment-thumb"
              />

              <!-- PDF / Office / その他は SVG アイコン -->
              <FileTypeIcon
                v-else
                :filename="item.file.name"
              />

              <!-- ファイル名編集用の input -->
              <input
                :value="item.baseName"
                @input="onFileNameInput($event, item)"
                class="file-name-input"
              />

              <span class="extension">
                {{ item.extension }}
              </span>

              <button class="pre-attachment-remove" @click="removeSelectedFile(item)">
                ☒
              </button>
            </div>
          </div>
        </template>

        <!-- ＋ボタン（添付・テンプレートメニュー） -->
        <template #plus-menu>
          <div class="plus-menu-wrapper">
            <button
              type="button"
              class="plus-button"
              @click.stop="togglePlusMenu"
            >
              ＋
            </button>

            <!-- メニュー表示 -->
            <div v-if="showPlusMenu" class="plus-menu">
              <div
                class="plus-menu-item"
                :class="{ active: activePlusItem === 'file' }"
                @click.stop="selectPlusItem('file')"
              >
                ファイルアップロード
              </div>

              <div
                class="plus-menu-item"
                :class="{ active: activePlusItem === 'template' }"
                @click.stop="selectPlusItem('template')"
              >
                テンプレート
              </div>
            </div>
            <div v-if="showTemplateDropdown" class="template-dropdown-menu" ref="dropdownRef">
              <ul class="template-dropdown__list" v-if="templateList.length > 0">
                <li
                  v-for="tpl in templateList"
                  :key="tpl.id"
                  class="template-dropdown__item"
                  @click.stop="selectTemplate(tpl.content)"
                >
                  <span class="template-item-title">{{ tpl.title }}</span>
                  <span v-if="tpl.isShared" class="template-badge-shared">共有</span>
                </li>
              </ul>
              <div v-else class="template-dropdown__empty">
                利用可能なテンプレートがありません
              </div>
              <div class="template-dropdown__footer" @click="goTemplateManagement">
                + テンプレートを管理・新規作成
              </div>
            </div>

          </div>
          <!-- ファイル選択用 input（非表示） -->
            <input
              ref="fileInputRef"
              type="file"
              multiple
              class="hidden-file-input"
              @change="handleFileSelected"
            />
        </template>

        

      </MessageComposer>

    </div>

    <!-- 右側：スレッド返信ペイン（ChannelMessageItem 用のプロパティとイベントを統合） -->
    <ChannelThreadSidebar
      v-if="activeThreadMessage && channel && channel.status === 0"
      :active-thread-message="activeThreadMessage"
      :thread-replies="threadReplies"
      :template-list="templateList"
      :editing-message="editingMessage"
      v-model:edit-content="editContent"
      :active-kebab-id="activeKebabId"
      :all-users="allUsers"
      :members="members"
      :channel="channel"
      @close="closeThread"
      @submit-reply="submitThreadReply"
      @go-template-management="goTemplateManagement"
      @toggle-reaction="toggleReaction"
      @open-emoji-picker="openEmojiPicker"
      @toggle-kebab="toggleKebab"
      @close-kebab="closeKebab"
      @open-edit="openEdit"
      @delete-message="deleteMessage"
      @save-edit="saveEdit"
      @cancel-edit="cancelEdit"
      @content-mouseover="handleContentMouseOver"
      @content-mouseout="handleContentMouseOut"
    />

    <div 
      v-if="hoveredUser && channel && channel.status === 0" 
      class="mention-profile-card" 
      :style="{ top: popupPosition.top + 'px', left: popupPosition.left + 'px' }"
      @mouseover="cancelHidePopup"
      @mouseout="hidePopup"
    >
      <div class="profile-card__header">
        <div class="profile-card__avatar" :style="{ backgroundColor: getUserColor(hoveredUser.userId) }">
          {{ hoveredUser.username.charAt(0).toUpperCase() }}
        </div>
        <div class="profile-card__info">
          <span class="profile-card__name">{{ hoveredUser.username }}</span>
          <span class="profile-card__role" :class="{ 'is-admin': hoveredUser.role === 0 }">
            {{ hoveredUser.role === 0 ? '管理者' : '一般ユーザー' }}
          </span>
        </div>
      </div>
    </div>

    <div v-if="activeEmojiMessageId !== null && channel && channel.status === 0" class="emoji-picker-overlay" @click.self="closeEmojiPicker">
      <div class="emoji-picker-container">
        <Picker
          :data="emojiIndex"
          :i18n="emojiI18n"
          @select="onEmojiSelect"
          set="apple"
          theme="light"
          locale="ja"
        />
      </div>
    </div>
  </div>
  
  <AlertDialog
    :visible="visible"
    :title="title"
    :message="message"
    :type="type"
    @confirm="confirm"
    @cancel="cancel"
  />
</template>
<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch, nextTick } from "vue"
import { useRoute, useRouter } from "vue-router"
import { useChannelStore } from "@/stores/useChannelStore"
import { useMessageStore } from "@/stores/useMessageStore"
import { useMemberStore } from "@/stores/useMemberStore"
import { useUserStore } from "@/stores/useUserStore"
import { useAuthStore } from "@/stores/useAuthStore"
import { useMessageTemplateStore } from "@/stores/useMessageTemplateStore"
import ChannelInfoModal from "@/components/ChannelInfoModal.vue"
import ChannelMessageItem from "@/components/ChannelMessageItem.vue"
import ChannelThreadSidebar from "@/components/ChannelThreadSidebar.vue"
import AlertDialog from "@/components/AlertDialog.vue"
import { getUserColor } from "@/utils/Color"
import FileTypeIcon from '@/components/FileTypeIcon.vue'
import { useConfigStore } from "@/stores/useConfigStore"
import { useAlertDialog } from "@/composables/useAlertDialog"
import { useUnreadStore } from "@/stores/useUnreadStore"
import { MessageClient } from "@/clients/MessageClient"
import { useMessageComposer } from "@/composables/useMessageComposer"
import { useEmojiReaction } from "@/composables/useEmojiReaction"
import { useAttachmentUpload } from "@/composables/useAttachmentUpload"
import { useMentionPopup } from "@/composables/useMentionPopup"
import MessageComposer from "@/components/MessageComposer.vue"
import { MessageReadClient }  from "@/clients/MessageReadClient"
import { useMarkdownEditor } from "@/composables/useMarkdownEditor"
import { useChannelMessages } from "@/composables/useChannelMessages"

import "emoji-mart-vue-fast/css/emoji-mart.css"
import { Picker }
  from "emoji-mart-vue-fast/src"

const route = useRoute()
const router = useRouter()

const channelStore = useChannelStore()
const messageStore = useMessageStore()
const memberStore = useMemberStore()
const userStore = useUserStore()
const authStore = useAuthStore()
const templateStore = useMessageTemplateStore()
const configStore = useConfigStore()
const unreadStore = useUnreadStore()
const channelId = computed(() => Number(route.params.id))
const channel = computed(() => channelStore.currentChannel)
const members = computed(() => memberStore.members)
const allUsers = computed(() => userStore.users)

const channelInitial = computed(() => {
  if (!channel.value || !channel.value.name) return ""
  return channel.value.name.charAt(0).toUpperCase()
})

const editingMessage = ref<any>(null)
const editContent = ref("")
const channelMessages = computed(() => {
  const rawMessages = messageStore.getMessagesByChannel(channelId.value)

  console.log("channelMessages computed", rawMessages)
  
  const membersMap = new Map(memberStore.members.map((m: any) => [Number(m.userId), m.username]))
  const allUsersMap = new Map(allUsers.value.map((u: any) => [Number(u.userId), u.username]))

  const replyCountMap = new Map<number, number>()
  rawMessages.forEach((m: any) => {
    if (m.replyToMessageId) {
      const parentId = Number(m.replyToMessageId)
      replyCountMap.set(parentId, (replyCountMap.get(parentId) || 0) + 1)
    }
  })

  return rawMessages
    .filter((m: any) => !m.replyToMessageId)
    .map((m: any) => {
      const msgUserId = Number(m.userId)
      const replyCount = replyCountMap.get(Number(m.id)) || 0
      return {
        ...m,
        username: m.username || membersMap.get(msgUserId) || allUsersMap.get(msgUserId) || `ユーザー_${msgUserId}`,
        replyCount
      }
    })
    .reverse()
})


const {
  visible,
  title,
  message,
  type,
  confirm,
  cancel,
  showSuccess,
  showWarning,
  showError
} = useAlertDialog()

const {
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
} = useMessageComposer(allUsers, members)

const {
  emojiIndex,
  emojiI18n,
  activeEmojiMessageId,
  openEmojiPicker,
  closeEmojiPicker,
  toggleReaction,
  onEmojiSelect
} = useEmojiReaction(authStore, messageStore, channelId.value)

const {
  fileInputRef,
  selectedFiles,
  sendFiles,
  isDragging,
  handleFileSelected,
  removeSelectedFile,
  uploadAttachments,
  onDragOver,
  onDragEnter,
  onDragLeave,
  onDrop,
  preventDefault,
  onFileNameInput
} = useAttachmentUpload()

const {
  hoveredUser,
  popupPosition,
  handleContentMouseOver,
  handleContentMouseOut,
  cancelHidePopup,
  hidePopup,
  // closePopup
} = useMentionPopup(allUsers, members)

const {
  applyMarkdownFormat,
  handleMarkdownEnter
} = useMarkdownEditor(
  textareaRef,
  newMessage,
  autoResize
)

const {

  messageList,

  isLoadingPast,

  // hasMorePastMessages,

  unreadStartMessageId,

  loadChannelData,

  handleScroll,

  scrollToBottom,

  scrollToTargetMessage,

  // scrollToUnreadPosition

} = useChannelMessages(
  {
    channelId,
    route,
    configStore,
    channelStore,
    messageStore,
    memberStore,
    unreadStore,
    channelMessages
  }
)

// ==========================================
// フォームのレイアウト・制限設定
// ==========================================
const FORM_CONFIG = {
  MAX_LINES: 20,          // 最大表示行数
  LINE_HEIGHT: 19.6,      // 1行あたりの高さ (px)
  PADDING_AMOUNT: 16,     // 上下パディングの合計 (px)
}

// 最大高さを自動計算
const maxFormHeight = computed(() => {
  return (FORM_CONFIG.LINE_HEIGHT * FORM_CONFIG.MAX_LINES) + FORM_CONFIG.PADDING_AMOUNT
})

// テンプレート（HTML）にバインドするためのCSS変数オブジェクト
const formStyles = computed(() => ({
  '--max-textarea-height': `${maxFormHeight.value}px`,
  '--textarea-max-length': configStore.config?.message?.maxLength || 500
}))

const activeThreadMessage = ref<any>(null)

const threadReplies = computed(() => {
  if (!activeThreadMessage.value) return []
  const parentId = activeThreadMessage.value.id
  const rawMessages = messageStore.getMessagesByChannel(channelId.value)
  const membersMap = new Map(memberStore.members.map((m: any) => [Number(m.userId), m.username]))
  const allUsersMap = new Map(allUsers.value.map((u: any) => [Number(u.userId), u.username]))

  return rawMessages
    .filter((m: any) => Number(m.replyToMessageId) === Number(parentId))
    .map((m: any) => {
      const msgUserId = Number(m.userId)
      return {
        ...m,
        username: m.username || membersMap.get(msgUserId) || allUsersMap.get(msgUserId) || `ユーザー_${msgUserId}`
      }
    })
})

function openThread(message: any) {
  activeThreadMessage.value = message
  
  if (unreadStartMessageId.value) {

    unreadStore.markAsRead(
      channelId.value,
      unreadStartMessageId.value,
      true,
      true
    )
  }
}

function closeThread() {
  activeThreadMessage.value = null
}

async function submitThreadReply(replyContent: string) {
  if (!authStore.user || !activeThreadMessage.value) return
  if (replyContent.length > configStore.config!.message.maxLength) {
    showWarning("メッセージ", `メッセージは${configStore.config!.message.maxLength}文字以内で入力してください。`)
    return
  }

  try {
    await messageStore.sendMessage(
      channelId.value,
      replyContent,
      activeThreadMessage.value.id
    )
  } catch (e: any) {
    showWarning("メッセージ", e.message || "返信の送信に失敗しました")
  }
}

const mentionDropdownRef = ref<HTMLElement | null>(null)

const showInfo = ref(false)
function toggleInfo() {
  showInfo.value = !showInfo.value
}

const activeKebabId = ref<number | null>(null)
const showTemplateDropdown = ref(false)

const templateList = computed(() => templateStore.templates)

function toggleTemplateDropdown() {
  showTemplateDropdown.value = !showTemplateDropdown.value
}

function autoResize() {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'

  const maxHeight = maxFormHeight.value
  const currentScrollHeight = el.scrollHeight

  if (currentScrollHeight > maxHeight) {
    el.style.height = `${maxHeight}px`
    el.style.overflowY = 'scroll'
  } else {
    el.style.height = `${currentScrollHeight}px`
    el.style.overflowY = 'hidden'
  }
}

async function selectTemplate(content: string) {
  newMessage.value = content
  selectedMentions.value = []
  previousMessage.value = content
  closeMentionMode()
  showTemplateDropdown.value = false
  await nextTick()
  autoResize()
  scrollToBottom()
}

watch(newMessage, async (newVal) => {
  if (!newVal) {
    if (textareaRef.value) {
      textareaRef.value.style.height = 'auto'
      textareaRef.value.style.overflowY = 'hidden'
    }
    await nextTick()
    scrollToBottom()
    return
  }
  await nextTick()
  autoResize()
  scrollToBottom()
})

function goTemplateManagement() {
  showTemplateDropdown.value = false
  router.push("/templates")
}

function handleClickOutside(event: MouseEvent) {
  const target = event.target as HTMLElement

  if (
    showMentionPopup.value &&
    mentionDropdownRef.value &&
    !mentionDropdownRef.value.contains(target) &&
    target !== textareaRef.value
  ) {
    closeMentionMode()
  }

  if (
    showTemplateDropdown.value &&
    !target.closest('.template-dropdown-menu') &&
    !target.closest('.btn-template-trigger')
  ) {
    showTemplateDropdown.value = false
  }
}


function toggleKebab(messageId: number) {
  activeKebabId.value = activeKebabId.value === messageId ? null : messageId
}

function closeKebab() {
  activeKebabId.value = null
}

async function reloadMembers() {
  await memberStore.fetchMembers(channelId.value)
}

watch(() => channelMessages.value.length, (newLen, oldLen) => {
  if (newLen > oldLen && !route.query.highlightMessageId) {
    scrollToBottom()
  }
})


watch(() => route.params.id, async (newId) => {
  if (!newId) return

  closeThread()

  newMessage.value = ""
  previousMessage.value = ""
  selectedMentions.value = []
  closeMentionMode()

  await loadChannelData(Number(newId))
})

watch(() => route.query.highlightMessageId, async (newId) => {
  if (newId) await scrollToTargetMessage(Number(newId))
}, { immediate: true })

onMounted(async () => {
  document.addEventListener('click', handleClickOutside)

  await templateStore.fetchTemplates().catch((err) => {
    console.warn("テンプレートの取得に失敗しました:", err)
  })

  await loadChannelData(channelId.value)
  if (route.query.highlightMessageId) {
    await scrollToTargetMessage(Number(route.query.highlightMessageId))
  }

  window.addEventListener(
    "dragover",
    preventDefault
  )

  window.addEventListener(
    "drop",
    preventDefault
  )
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  if (messageList.value) {
    messageList.value.removeEventListener('scroll', handleScroll)
  }
  
  window.removeEventListener(
    "dragover",
    preventDefault
  )

  window.removeEventListener(
    "drop",
    preventDefault
  )
})

async function submitMessage() {
  if (!authStore.user) return

  if (!newMessage.value.trim() && selectedFiles.value.length === 0) {
    return
  }

  if (newMessage.value.length > configStore.config!.message.maxLength) {
    showError("メッセージ", `メッセージは${configStore.config!.message.maxLength}文字以内で入力してください。`)
    return
  }

  // 添付ファイルがある場合だけチェック
  if (selectedFiles.value.length > 0) {

    const usage =
      await messageStore.getStorageUsage()
      console.log("ストレージ使用率:", usage.usagePercent, "%")
    if (
      usage.usagePercent >=
      configStore.config!.storage.deleteThresholdPercent
    ) {
      await showError(
        "ストレージ使用率警告",
        "ストレージ使用率が上限に達しているため添付ファイルをアップロードできません。"
      )
      return
    }

    if (
      usage.usagePercent >=
      configStore.config!.storage.warnThresholdPercent
    ) {
      const result = await showWarning(
        "ストレージ使用率警告",
        `ストレージ使用率が${usage.usagePercent}%です。
      このままアップロードしますか？`
      )

      if (!result) {
        return
      }
    }
  }

  const mentionedUserIds = [
    ...new Set(
      selectedMentions.value.map(m => m.userId)
    )
  ]

  // 送信内容を退避
  const messageText = newMessage.value
  sendFiles.value = [...selectedFiles.value]

  // UIをクリア
  newMessage.value = ""
  previousMessage.value = ""
  selectedMentions.value = []
  selectedFiles.value = []

  closeMentionMode()

  try {
    const messageId = await messageStore.sendMessage(
      channelId.value,
      messageText,
      null,
      mentionedUserIds
    )

    if (sendFiles.value.length > 0) {
      await uploadAttachments(messageId)
    }

    scrollToBottom(true)

  } catch (err) {
    console.error("メッセージ送信エラー:", err)

    // 復元
    newMessage.value = messageText
    selectedFiles.value = sendFiles.value
  }
}


async function saveEdit() {
  if (!editContent.value.trim()) return
  if (editContent.value.length > configStore.config!.message.maxLength) {
    showError("メッセージ", `メッセージは${configStore.config!.message.maxLength}文字以内で入力してください。`)
    return
  }
  await messageStore.updateMessage(editingMessage.value.id, editContent.value, 0)
  editingMessage.value = null
}

function openEdit(message: any) {
  editingMessage.value = message
  editContent.value = message.content
}

function cancelEdit() {
  editingMessage.value = null
}

async function deleteMessage(id: number) {
  const result = await showWarning(
    "メッセージ削除確認",
    "本当にこのメッセージを削除しますか？"
  )
  if (!result) return
  await messageStore.deleteMessage(id)
}

async function leaveChannel() {
  const result = await showWarning(
    "チャンネル退出確認",
    "このチャンネルから退出しますか？"
  )
  if (!result) return
  if (!authStore.user) {
    showError("チャンネル退出", "ユーザー情報が取得できません。")
    return
  }

  try {
    await memberStore.leaveChannel(channelId.value, authStore.user.userId)
    showSuccess("チャンネル退出", "チャンネルから退出しました。")
    router.push("/home")
  } catch (e: any) {
    showError("チャンネル退出", e.response?.data?.message || "チャンネルからの退出に失敗しました。")
  }
}

async function deleteChannel() {
  const result = await showWarning(
    "チャンネル削除確認",
    "本当にこのチャンネルを削除しますか？"
  )
  if (!result) return
  try {
    await channelStore.deleteChannel(channelId.value)
    showSuccess("チャンネル削除", "チャンネルを削除しました。")
    router.push("/home")
  } catch (e: any) {
    showError("チャンネル削除", e.response?.data?.message || "チャンネルの削除に失敗しました。")
  }
}

async function editChannel() {

}

async function archiveChannel() {
  const currentCh = channelStore.currentChannel
  if (!currentCh) {
    showError("チャンネルアーカイブ", "チャンネル情報の取得に失敗しました。")
    return
  }

  const isArchived = currentCh.status === 1
  const actionText = isArchived ? 'アーカイブ解除' : 'アーカイブ化'
  const nextStatus = isArchived ? 0 : 1

  const result = await showWarning(
    "チャンネルアーカイブ確認",
    `このチャンネルを${actionText}しますか？`
  )
  if (!result) return

  try {
    // 💡 リクエストを送信
    await channelStore.editChannel(Number(channelId.value), currentCh.name, nextStatus)
    showSuccess("チャンネルアーカイブ", `チャンネルを${actionText}しました。`)
    router.push("/home")
  } catch (e: any) {
    console.error("アーカイブエラー詳細:", e.response?.data)
    showError("チャンネルアーカイブ", e.response?.data?.message || `チャンネルの${actionText}に失敗しました。`)
  }
}

// ＋メニューの状態
const showPlusMenu = ref(false)
const activePlusItem = ref<string | null>(null)


function togglePlusMenu() {
  showPlusMenu.value = !showPlusMenu.value
}

function selectPlusItem(type: 'file' | 'template') {
  activePlusItem.value = type

  if (type === 'file') {
    // ファイル選択ダイアログを開く
    fileInputRef.value?.click()
  }

  if (type === 'template') {
    // 既存のテンプレート機能を開く
    toggleTemplateDropdown()
  }

  togglePlusMenu()
}

</script>