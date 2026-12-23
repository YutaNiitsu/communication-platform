<!-- src/views/ChannelDetailView.vue -->
<template>
  <button v-if="failed && !channel" @click="loadChannelData(channelId)">読み込み失敗・再試行</button>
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
      <div class="reading-pane">
      <ul tabindex="-1" @scroll="handleScroll" class="channel-detail__message-list" :class="{ 'is-channel-archived': channel.status === 1 }" ref="messageList">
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
        <li v-if="previous"><button @click="more(false)">前の投稿を表示</button></li>
        <li v-if="ready && !channelMessages.length">メッセージはありません</li>
        <template v-for="parentId in outsideParents" :key="'thread-'+parentId">
          <li v-if="parentId===unreadParentId" class="read-divider">未読の返信があります</li>
          <li><button @click="openOutsideThread(parentId)">過去の投稿のスレッドを開く</button></li>
        </template>
        <template v-for="m in timeline" :key="m.id">
        <li v-if="m.id===unreadParentId" class="read-divider">未読の返信があります</li>
        <li v-if="String(m.id)===unreadStartMessageId" class="read-divider">ここから未読</li>
        <ChannelMessageItem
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
        </template>
        <li v-if="later"><button @click="more(true)">続きの投稿を表示</button></li>
      </ul>
      <div v-if="failed || far || later || news || unreadStore.offline || unreadStore.queues[channelId]?.held" class="read-tools">
        <span v-if="unreadStore.offline" role="status">既読同期を保留中</span>
        <button v-if="failed" @click="loadChannelData(channelId)">読み込み失敗・再試行</button>
        <button v-if="unreadStore.queues[channelId]?.held" @click="unreadStore.retry(channelId)">既読同期保留・再試行</button>
        <span v-if="news" role="status">新着メッセージがあります</span>
        <button v-if="far || later || news" @click="loadChannelData(channelId,true)">最新へ移動 ↓</button>
      </div>
      </div>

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
      :key="channelId+'-'+activeThreadMessage.id"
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
import { useMessageComposer } from "@/composables/useMessageComposer"
import { useEmojiReaction } from "@/composables/useEmojiReaction"
import { useAttachmentUpload } from "@/composables/useAttachmentUpload"
import { useMentionPopup } from "@/composables/useMentionPopup"
import MessageComposer from "@/components/MessageComposer.vue"
import { useMarkdownEditor } from "@/composables/useMarkdownEditor"
import { useChannelMessages } from "@/composables/useChannelMessages"
import { useMessageEditor } from "@/composables/useMessageEditor"
import { useChannelThread } from "@/composables/useChannelThread"
import { useComposerMenu } from "@/composables/useComposerMenu"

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

const channelMessages = computed(() => {
  const rawMessages = messageStore.getMessagesByChannel(channelId.value)


  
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

    .map((m: any) => {
      const msgUserId = Number(m.userId)
      const replyCount = replyCountMap.get(Number(m.id)) || 0
      return {
        ...m,
        username: m.username || membersMap.get(msgUserId) || allUsersMap.get(msgUserId) || `ユーザー_${msgUserId}`,
        replyCount
      }
    })
    .sort((a,b)=>a.id-b.id)
})


const {
  visible,
  title,
  message,
  type,
  confirm,
  cancel,
  showInfo: notifyInfo,
  showConfirm,
  showWarn,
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

// Keep replies in the paging window and the thread store, never in the main list.
const timeline = computed(() => channelMessages.value.filter(m => !m.replyToMessageId))
const unreadParentId = computed(() =>
  channelMessages.value.find(m => String(m.id) === unreadStartMessageId.value)?.replyToMessageId
)
const outsideParents = computed(() => {
  const loaded = new Set(channelMessages.value.map(m => m.id))
  const ids = new Set<number>()
  for (const m of channelMessages.value) {
    if (m.replyToMessageId && !loaded.has(m.replyToMessageId)) ids.add(Number(m.replyToMessageId))
  }
  return [...ids]
})

async function openOutsideThread(parentId: number) {
  const c = channelId.value
  try {
    const page = await messageStore.page(c, undefined, 2, String(parentId))
    if (channelId.value !== c || !outsideParents.value.includes(parentId)) return
    const parent = page.rows.find((m: any) => m.id === parentId)
    if (!parent) throw new Error('Parent unavailable')
    const author = members.value.find(m => Number(m.userId) === parent.userId)
    openThread({...parent, username: author?.username || `ユーザー_${parent.userId}`})
  } catch {
    if (channelId.value === c) await showWarn('スレッド', '元の投稿を取得できませんでした。')
  }
}

const {

  messageList,
  isLoadingPast,
  // hasMorePastMessages,
  unreadStartMessageId,more,previous,later,far,news,failed,ready,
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

const {

  editingMessage,
  editContent,
  saveEdit,
  openEdit,
  cancelEdit

} = useMessageEditor(

  messageStore,
  configStore,
  showError

)

const {

  activeThreadMessage,
  threadReplies,
  openThread,
  closeThread,
  submitThreadReply

} = useChannelThread({

  channelId,
  messageStore,
  memberStore,
  allUsers,
  authStore,
  unreadStore,
  configStore,
  showWarning: showWarn

})

const {

  showPlusMenu,
  showTemplateDropdown,
  activePlusItem,
  togglePlusMenu,
  //toggleTemplateDropdown,
  selectPlusItem,
  goTemplateManagement,
  //closeMenus

} = useComposerMenu(

  router,
  fileInputRef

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

const mentionDropdownRef = ref<HTMLElement | null>(null)

const showInfo = ref(false)
function toggleInfo() {
  showInfo.value = !showInfo.value
}

const activeKebabId = ref<number | null>(null)

const templateList = computed(() => templateStore.templates)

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

import {currentMove,land,unavailable} from '@/services/noticeNavigation'
async function enterChannel(){
  const ticket=currentMove()
  if(!ticket || ticket.key!==route.query.notice || ticket.channel!==channelId.value){
    await loadChannelData(channelId.value)
    return
  }
  await loadChannelData(ticket.channel,false,ticket.parent??ticket.id)
  if(currentMove()!==ticket)return
  if(!ready.value || failed.value || authStore.user?.userId!==ticket.user){unavailable();return}
  if(ticket.parent){
    const parent=timeline.value.find(m=>m.id===ticket.parent)
    if(!parent || channel.value?.status!==0){unavailable();return}
    openThread(parent)
  }else land(ticket,messageList.value)
}
watch([() => route.params.id,()=>route.query.notice], async ([newId],[oldId]) => {
  if (!newId) return

  closeThread()

  if(newId!==oldId){
    newMessage.value = ""
    previousMessage.value = ""
    selectedMentions.value = []
    closeMentionMode()
  }
  await enterChannel()
})

watch(() => route.query.highlightMessageId, async (newId) => {
  if (newId) await scrollToTargetMessage(Number(newId))
}, { immediate: true })

onMounted(async () => {
  document.addEventListener('click', handleClickOutside)

  await templateStore.fetchTemplates().catch((err) => {
    console.warn("テンプレートの取得に失敗しました:", err)
  })

  await enterChannel()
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
        "ストレージ容量エラー",
        "ストレージ使用率が上限に達しているため添付ファイルをアップロードできません。"
      )
      return
    }

    if (
      usage.usagePercent >=
      configStore.config!.storage.warnThresholdPercent
    ) {
      const result = await showWarn(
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

async function deleteMessage(id: number) {
  const result = await showConfirm(
    "メッセージ削除確認",
    "本当にこのメッセージを削除しますか？"
  )
  if (!result) return
  await messageStore.deleteMessage(id)
}

async function leaveChannel() {
  const result = await showConfirm(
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
    await notifyInfo("チャンネル退出", "チャンネルから退出しました。")
    router.push("/home")
  } catch (e: any) {
    showError("チャンネル退出", e.response?.data?.message || "チャンネルからの退出に失敗しました。")
  }
}

async function deleteChannel() {
  const result = await showConfirm(
    "チャンネル削除確認",
    "本当にこのチャンネルを削除しますか？"
  )
  if (!result) return
  try {
    await channelStore.deleteChannel(channelId.value)
    await notifyInfo("チャンネル削除", "チャンネルを削除しました。")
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

  const result = await showConfirm(
    "チャンネルアーカイブ確認",
    `このチャンネルを${actionText}しますか？`
  )
  if (!result) return

  try {
    // 💡 リクエストを送信
    await channelStore.editChannel(Number(channelId.value), currentCh.name, nextStatus)
    await notifyInfo("チャンネルアーカイブ", `チャンネルを${actionText}しました。`)
    router.push("/home")
  } catch (e: any) {
    console.error("アーカイブエラー詳細:", e.response?.data)
    showError("チャンネルアーカイブ", e.response?.data?.message || `チャンネルの${actionText}に失敗しました。`)
  }
}

</script>
<style scoped>
.reading-pane{grid-row:2;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.reading-pane ul{flex:1;overflow-anchor:none;scroll-behavior:auto}
.reading-pane li{flex-shrink:0}
.read-tools{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;padding:6px;color:white;background:#222934}
.reading-pane button{color:white;background:#1d4ed8;border-radius:6px;padding:6px 14px;cursor:pointer}
.read-divider{display:flex;align-items:center;gap:10px;color:#93c5fd;font-size:13px}
.read-divider::before,.read-divider::after{content:"";height:1px;background:currentColor;flex:1}
</style>
