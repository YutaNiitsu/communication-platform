import {afterEach,beforeEach,it,expect,vi} from 'vitest'
import {createPinia,setActivePinia} from 'pinia'
import {kind,preview,enable,permission,notifyCreated} from './desktopNotification'
import {beginMove,readingPaused,resetMove} from './noticeNavigation'
import {useUnreadStore} from '@/stores/useUnreadStore'
import type {Message} from '@/types/Message'

const m:Message={id:4,userId:2,channelId:3,replyToMessageId:null,requestId:'x',content:'hello',mentionedUserIds:[1,3],status:0,createdAt:'',updatedAt:null}
const ctx={recipient:1,author:2,parent:null,parentAuthor:null,authorName:'佐藤',channelName:'開発',mentioned:true}
beforeEach(()=>{setActivePinia(createPinia())})
afterEach(()=>{vi.unstubAllGlobals();resetMove()})
it('recognises a multi-recipient mention',()=>expect(kind(m,1,ctx)).toBe('メンション'))
it('requires both a new-event mention and a stored mention',()=>{
  expect(kind({...m,mentionedUserIds:[3],content:'@me'},1,ctx)).toBeUndefined()
  expect(kind(m,1,{...ctx,mentioned:false})).toBeUndefined()
})
it('excludes self, deleted, wrong session and unknown names',()=>{
  expect(kind({...m,userId:1},1,{...ctx,author:1})).toBeUndefined()
  expect(kind({...m,status:2},1,ctx)).toBeUndefined()
  expect(kind(m,1,{...ctx,recipient:3})).toBeUndefined()
  expect(kind(m,1,{...ctx,channelName:''})).toBeUndefined()
})
it('prefers a reply even when the author is also mentioned',()=>{
  for(const mentioned of [true,false]){
    expect(kind({...m,replyToMessageId:7,mentionedUserIds:mentioned?[1]:[]},1,
      {...ctx,parent:7,parentAuthor:1,mentioned})).toBe('返信')
  }
})
it('waits for a verified parent and classifies a different owner',()=>{
  const reply={...m,replyToMessageId:7}
  expect(kind(reply,1,{...ctx,parent:7})).toBeUndefined()
  expect(kind(reply,1,{...ctx,parent:7,parentAuthor:9})).toBe('メンション')
  expect(kind(reply,1,{...ctx,parent:7,parentAuthor:9,mentioned:false})).toBeUndefined()
})
it('keeps combined emoji intact at the limit',()=>{
  const text='あ'.repeat(79)+'👨‍👩‍👧'
  expect(preview(text+'終')).toBe(text+'…')
  expect(preview(text)).toBe(text)
  expect(preview('a\r\nb')).toBe('a b')
  expect(preview('')).toBe('添付ファイル')
})
it('never prompts automatically or when denied',async()=>{
  vi.stubGlobal('isSecureContext',true)
  const requestPermission=vi.fn()
  vi.stubGlobal('Notification',{permission:'default',requestPermission})
  await notifyCreated(m)
  expect(requestPermission).not.toHaveBeenCalled()
  await enable()
  expect(requestPermission).toHaveBeenCalledTimes(1)
  vi.stubGlobal('Notification',{permission:'denied',requestPermission})
  await enable()
  expect(requestPermission).toHaveBeenCalledTimes(1)
  vi.stubGlobal('isSecureContext',false)
  expect(permission()).toBe('unsupported')
})
it('blocks read reservations on navigation and releases on cancellation',()=>{
  const store=useUnreadStore()
  store.apply({channelId:'3',firstUnreadId:'4',lastReadMessageId:null,hasUnread:true,hasMention:true,hasReply:false,version:'3'})
  beginMove({channel:3,user:1,id:4,parent:null})
  store.enqueue(3,'4')
  expect(store.queues[3]).toBeUndefined()
  resetMove()
  expect(readingPaused()).toBe(false)
})
