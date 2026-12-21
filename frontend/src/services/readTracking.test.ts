import {it,expect,vi,beforeEach,afterEach} from 'vitest'
import {createPinia,setActivePinia} from 'pinia'
import {Exposure} from './readTracking'
import {useUnreadStore} from '@/stores/useUnreadStore'
import {MessageReadClient} from '@/clients/MessageReadClient'
beforeEach(()=>{setActivePinia(createPinia());vi.useFakeTimers();vi.spyOn(document,'hasFocus').mockReturnValue(true)})
afterEach(()=>{vi.restoreAllMocks();vi.useRealTimers()})
it('requires a complete 500ms exposure',()=>{
  const x=new Exposure()
  expect(x.sample(0,0,50,100,'a')).toBe(false)
  expect(x.sample(499,0,50,100,'a')).toBe(false)
  expect(x.sample(500,0,50,100,'a')).toBe(true)
})
it('resets on partial view or blur',()=>{
  const x=new Exposure()
  for(const [now,top] of [[0,0],[400,-1],[1400,-1],[1500,0],[1900,0]] as const)
    expect(x.sample(now,top,100,100,'a')).toBe(false)
  x.pause()
  expect(x.sample(2000,0,100,100,'a')).toBe(false)
  expect(x.sample(2500,0,100,100,'a')).toBe(true)
})
it('retains long text gaps and resets after reflow',()=>{
  const x=new Exposure()
  for(const [t,y] of [[0,0],[500,0],[600,-150],[1100,-150],[1200,-100]] as const)
    expect(x.sample(t,y,250,100,'a')).toBe(false)
  expect(x.sample(1700,-100,250,100,'a')).toBe(true)
  expect(x.sample(2300,-100,250,100,'b')).toBe(false)
})
const s={channelId:'1',firstUnreadId:'103',lastReadMessageId:'102',hasMention:false,hasReply:true,hasUnread:true,version:'9'}
it('rejects stale versions and prioritises direct messages',()=>{
  const store=useUnreadStore()
  store.apply(s);expect(store.label(1)).toBe('宛先あり')
  store.apply({...s,version:'10',hasReply:false});store.apply(s)
  expect(store.label(1)).toBe('未読あり')
  store.apply({...s,version:'11',hasReply:false,hasUnread:false,firstUnreadId:null})
  expect(store.label(1)).toBe('')
})
it('batches individual views, retries the same request and serializes new IDs',async()=>{
  const store=useUnreadStore()
  const save=vi.spyOn(MessageReadClient,'save').mockRejectedValueOnce(new Error()).mockResolvedValue(s)
  store.apply(s);store.enqueue(1,'104');store.enqueue(1,'104')
  await vi.advanceTimersByTimeAsync(299);expect(save).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1);expect(save).toHaveBeenCalledTimes(1)
  store.enqueue(1,'103')
  await vi.advanceTimersByTimeAsync(1002)
  expect(save.mock.calls[0]?.[1]).toBe('views')
  expect(save.mock.calls[1]).toEqual(save.mock.calls[0])
  expect(save.mock.calls[2]?.[1]).toBe('read')
  expect(store.queues[1]?.ids.size).toBe(0)
})
it('limits batches to 100 and keeps unsent IDs while offline',async()=>{
  const store=useUnreadStore()
  const save=vi.spyOn(MessageReadClient,'save').mockResolvedValue(s)
  store.apply(s);store.offline=true
  for(let i=103;i<=203;i++)store.enqueue(1,String(i))
  await vi.advanceTimersByTimeAsync(400)
  expect(save).not.toHaveBeenCalled()
  store.offline=false;store.resume()
  await vi.advanceTimersByTimeAsync(5)
  expect(save.mock.calls.map(call=>(call[2] as {viewedIds:string[]}).viewedIds.length)).toEqual([100,1])
})
it('does not submit while blurred',async()=>{
  const store=useUnreadStore()
  const save=vi.spyOn(MessageReadClient,'save').mockResolvedValue(s)
  store.apply(s);store.enqueue(1,'103')
  vi.mocked(document.hasFocus).mockReturnValue(false)
  await vi.advanceTimersByTimeAsync(500)
  expect(save).not.toHaveBeenCalled()
  vi.mocked(document.hasFocus).mockReturnValue(true)
  store.resume()
  await vi.advanceTimersByTimeAsync(10)
  expect(save).toHaveBeenCalledOnce()
})
