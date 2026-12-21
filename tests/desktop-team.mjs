import assert from 'node:assert/strict'
import {reply,client} from '../tools/desktop-team.mjs'
const id='ds-abcdef123456'
const line='12 text (文本) '+id+' 0 END'
assert.equal(reply(line,id),'0')
assert.equal(reply(line,'wb-abcdef123456'),null)
assert.equal(reply(line.slice(0,-1),id),null)
assert.equal(reply(line+'\n'+line,id),null)
assert.equal(reply(line+'\n13 button (按钮) 停止',id),null)
assert.equal(reply('13 text field (编辑) Value: '+id+' 0 END',id),null)
for(const name of ['ds','wb']){
  let tree='', clicks=0
  const sky={
    list_windows:async()=>[{app:'D:\\apps\\'+(name==='ds'?'DeepSeek Harness':'WorkBuddy-app')+'.exe',id:1}],
    get_window:w=>w,activate_window:()=>{},
    get_window_state:({window})=>({window,accessibility:{tree,focused_element:'document'}}),
    click:()=>{clicks++}
  }
  const c=client(sky,'.',name,'验证')
  const draft='1 text field (编辑) (settable, string) Value: '+c.prompt
  const button='\n2 button (按钮) '+(name==='ds'?'发送消息':'发送')
  tree=draft+'其他内容'+button
  await c.open()
  assert.throws(()=>c.click(2),/任务文本不匹配/)
  tree=draft+button
  await c.read()
  await c.click(2)
  await assert.rejects(c.click(2))
  assert.equal(clicks,1)
}
console.log('desktop-team checks passed')
