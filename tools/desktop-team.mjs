import {randomBytes} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

const apps = {
  ds: /\\DeepSeek Harness\.exe$/i,
  wb: /\\WorkBuddy(?:-app)?\.exe$/i
}
const controls = / (?:button|tab item) \([^)]+\).* (?:新建会话|新会话|新建任务|发送消息|发送|停止|停止生成)$| text field .*?(?:描述你|发消息或创建|今天帮你|添加上下文|仅根据下文回答)/
export function reply(tree, id) {
  const lines = tree.split('\n').map(l=>l.trim())
  const matches = lines.map(l=>l.match(/^\d+ text \(文本\) (.+)$/)?.[1])
    .filter(t=>t?.startsWith(id+' ') && t.endsWith(' END'))
  if (matches.length!==1 || lines.some(l=>/ button \(按钮\) (停止|停止生成)$/.test(l))) return null
  return matches[0].slice(id.length+1,-4).trim() || null
}

// One observed Windows action per call. The operator inspects each result.
export function client(sky, root, name, task) {
  if (!Object.hasOwn(apps,name) || !task?.trim() || /[\r\n]/.test(task)) throw Error('需要 ds 或 wb 及单行任务')
  const id=name+'-'+randomBytes(6).toString('hex')
  const prompt='仅根据下文回答，不使用工具或访问文件。请回复单行纯文本，以 '+id+' 和一个空格开头，以空格和 END 结束。任务：'+task
  let window, obs, sent=false
  const tree=()=>obs?.accessibility?.tree || ''
  const rows=()=>tree().split('\n').map(l=>l.trim()).filter(l=>controls.test(l))
  async function read(image=false) {
    obs=null
    obs=await sky.get_window_state({window,include_text:true,include_screenshot:image})
    window=obs.window
    return {id,focus:obs.accessibility?.focused_element?.split(' Value:')[0]?.slice(0,60),controls:rows().map(l=>l.includes(prompt)?l:l.split(' Value:')[0]),answer:reply(tree(),id)}
  }
  async function act(fn) {
    if(!obs || sent) throw Error('请重新观察或检查已发送任务')
    obs=null
    await fn()
    return read()
  }
  return {
    id,prompt,read,
    async open(){
      const ws=(await sky.list_windows()).filter(w=>apps[name].test(w.app))
      if(ws.length!==1) throw Error(name+' 匹配窗口数 '+ws.length)
      window=await sky.get_window(ws[0])
      await sky.activate_window({window})
      return read()
    },
    click(index){
      const line=rows().find(l=>l.startsWith(index+' '))
      if(!line || /disabled|停止/.test(line)) throw Error('请检查控件')
      const send=/ button \(按钮\) 发送(消息)?$/.test(line)
      if(send && !rows().some(l=>l.includes(' text field ') && l.slice(l.indexOf(' Value: ')+8).replace(/^\uFEFF/,'')===prompt)) throw Error('任务文本不匹配')
      return act(()=>{if(send) sent=true;return sky.click({window,element_index:index})})
    },
    type(){
      if(!obs?.accessibility?.focused_element || !rows().some(l=>l.includes(' text field ') && (!l.includes(' Value:') || /^\s*今天帮你做些什么/.test(l.split(' Value:')[1])))) throw Error('请确认空输入框焦点')
      return act(()=>sky.type_text({window,text:prompt}))
    },
    async save(){
      const answer=reply(tree(),id)
      if(!sent || !answer) throw Error('尚未收到可识别的完整回答')
      const dir=resolve(root,'tmp','team')
      await mkdir(dir,{recursive:true})
      await writeFile(resolve(dir,id+'.json'),JSON.stringify({id,task,answer},null,2),{flag:'wx'})
      return {id,answer}
    }
  }
}

