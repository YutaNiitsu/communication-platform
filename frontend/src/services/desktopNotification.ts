import axios from 'axios'
import type {Router} from 'vue-router'
import type {Message} from '@/types/Message'
import {useAuthStore} from '@/stores/useAuthStore'
import {useUnreadStore} from '@/stores/useUnreadStore'
import {beginMove,currentMove,resetMove,unavailable,type Destination} from './noticeNavigation'
import {once} from './noticeClaims'

// Keep notification HTTP failures out of the chat client's retry and toast handlers.
const client=axios.create({baseURL:import.meta.env.VITE_API_BASE_URL||'http://localhost:8080/',withCredentials:true,timeout:8000})
let router:Router
const notices=new Set<Notification>()
export function installNotifications(r:Router){
  router=r
  let account=Number(useAuthStore().user?.userId)
  r.afterEach(to=>{
    const move=currentMove()
    if(move && to.query.notice!==move.key)resetMove()
  })
  useAuthStore().$subscribe((_mutation,state)=>{
    if(!state.user || Number(state.user.userId)!==account){
      resetMove()
      for(const n of notices)n.close()
      notices.clear()
      account=Number(state.user?.userId)
    }
  },{detached:true,flush:'sync'})
}
export function permission(){
  return window.isSecureContext && 'Notification' in window ? Notification.permission : 'unsupported'
}
export async function enable(){
  if(permission()==='default')await Notification.requestPermission()
  return permission()
}
type Context={recipient:number,author:number,parent:number|null,parentAuthor:number|null,
  channelName:string,authorName:string,mentioned:boolean}
export const valid=(id:number)=>Number.isSafeInteger(id)&&id>0
export function kind(m:Message,u:number,ctx:Context){
  if(!valid(u)||!valid(m.channelId)||!valid(m.id)||!valid(m.userId)||m.userId===u||
    m.status===2||m.deletedFlag||ctx.recipient!==u||ctx.author!==m.userId||
    ctx.parent!==m.replyToMessageId||!ctx.channelName?.trim()||!ctx.authorName?.trim())return
  if(ctx.parent!==null){
    if(!valid(ctx.parent)||!ctx.parentAuthor||!valid(ctx.parentAuthor))return
    if(ctx.parentAuthor===u)return '返信'
  }
  if(ctx.mentioned && m.mentionedUserIds.includes(u))return 'メンション'
}
export function preview(content:string){
  const text=(content??'').replace(/[\r\n]+/g,' ').trim()||'添付ファイル'
  const segmenter=new Intl.Segmenter('ja',{granularity:'grapheme'})
  let value='',count=0
  for(const {segment} of segmenter.segment(text)){
    if(count++===80)return value+'…'
    value+=segment
  }
  return value
}
async function context(t:Destination){
  return (await client.get<Context>('/channels/'+t.channel+'/messages/'+t.id+'/notification-context')).data
}
function same(t:Destination,g:number){
  return Number(useAuthStore().user?.userId)===t.user && useUnreadStore().generation===g
}
async function openTarget(t:Destination,g:number){
  if(!same(t,g))return
  const ticket=beginMove(t)
  try{
    window.focus()
    const ctx=await context(t)
    if(currentMove()!==ticket)return
    if(!same(t,g)||ctx.recipient!==t.user||ctx.parent!==t.parent){resetMove();return}
    const failure=await router.push({name:'channel-detail-in-home',params:{id:t.channel},query:{notice:ticket.key}})
    if(failure && currentMove()===ticket)resetMove()
  }catch(e:any){
    if(currentMove()!==ticket)return
    if(!same(t,g)||[401,403].includes(e.response?.status))resetMove()
    else unavailable()
  }
}
export async function notifyCreated(m:Message){
  try{
    if(permission()!=='granted')return
    const user=Number(useAuthStore().user?.userId), g=useUnreadStore().generation
    const t={user,channel:m.channelId,id:m.id,parent:m.replyToMessageId}
    if(![user,m.id,m.channelId,m.userId].every(valid)||m.userId===user||m.status===2||
      m.deletedFlag||(t.parent===null?!m.mentionedUserIds.includes(user):!valid(t.parent)))return
    const key=[user,t.channel,t.id].join(':')
    await once(key,async release=>{
      if(!same(t,g))return false
      const ctx=await context(t)
      const label=kind(m,user,ctx)
      if(!label||!same(t,g)||permission()!=='granted')return false
      const n=new Notification(label+'｜'+ctx.channelName,{body:ctx.authorName+'：'+preview(m.content),tag:key})
      notices.add(n)
      n.onclose=()=>notices.delete(n)
      n.onerror=()=>{notices.delete(n);void release()}
      n.onclick=()=>{n.close();void openTarget(t,g)}
      return true
    })
  }catch{ /* Unsupported storage, lookup and notification errors never block chat. */ }
}
