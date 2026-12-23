import {useToastStore} from '@/stores/useToastStore'

export type Destination={channel:number,id:number,parent:number|null,user:number}
type Move=Destination & {key:string, arrived:boolean}
let move:Move|undefined
let timeout:number|undefined
const gestures=['pointerdown','wheel','keydown','touchstart']

export const readingPaused=()=>!!move
export const currentMove=()=>move
export function resetMove(){
  clearTimeout(timeout)
  for(const name of gestures)window.removeEventListener(name,manual,true)
  move=undefined
}
function manual(event:Event){
  if(!event.isTrusted || !move?.arrived)return
  resetMove()
  window.dispatchEvent(new Event('notice-resume'))
}
export function unavailable(){
  resetMove()
  useToastStore().showToast('対象のメッセージを表示できません','info')
}
export function beginMove(target:Destination){
  resetMove()
  const ticket={...target,key:crypto.getRandomValues(new Uint32Array(3)).join('-'),arrived:false}
  move=ticket
  timeout=window.setTimeout(()=>{if(move===ticket)unavailable()},45000)
  return ticket
}
export function land(ticket:Move,root?:HTMLElement|null){
  if(move!==ticket)return
  const element=root?.querySelector<HTMLElement>('[data-message-id="'+ticket.id+'"]')
  if(!element){unavailable();return}
  element.scrollIntoView({block:'center',behavior:'instant'})
  element.animate?.([{outline:'3px solid #5296ec'},{outline:'3px solid transparent'}],{duration:2400})
  clearTimeout(timeout)
  ticket.arrived=true
  for(const name of gestures)window.addEventListener(name,manual,true)
}
