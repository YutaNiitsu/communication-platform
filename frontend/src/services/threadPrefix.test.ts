import {it,expect} from 'vitest'
import {threadPrefix} from './threadPrefix'
it('keeps a skipped reply until it has been viewed',()=>{
 const ids=['101','102','103','104','105']
 const seen=new Set(['101','102','104','105'])
 expect(threadPrefix(ids,seen)).toEqual(['101','102'])
 seen.add('103')
 expect(threadPrefix(ids.slice(2),seen)).toEqual(ids.slice(2))
})
it('uses server order and stops at missing data',()=>{
 const seen=new Set(['8','12','35'])
 expect(threadPrefix(['8','35','12'],seen)).toEqual(['8','35','12'])
 expect(threadPrefix(['8','9','12'],seen)).toEqual(['8'])
 expect(threadPrefix(['9','12'],seen)).toEqual([])
})
it('limits writes to 100 confirmations',()=>{
 const ids=Array.from({length:150},(_,i)=>String(i))
 expect(threadPrefix(ids,new Set(ids))).toEqual(ids.slice(0,100))
})
