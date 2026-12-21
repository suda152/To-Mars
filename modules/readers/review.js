// Keep editable drafts separate from the bank. Only validated rows get permanent IDs.
const ImportReview=(()=>{
  function unpack(text){
    const obj=JSON.parse(text.trim().replace(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i,'$1'));
    const rows=Array.isArray(obj)?obj:obj?.questions;
    if(!Array.isArray(rows)||!rows.length||rows.length>1000)throw Error('每次请提供 1 至 1000 道题。');
    if(obj.figureIndex!==undefined){
      if(!Array.isArray(obj.figureIndex))throw Error('配图目录 figureIndex 应为数组。');
      for(const q of rows)if(q&&typeof q==='object')delete q.figureRefs;
      for(const [j,ref] of obj.figureIndex.entries()){
        const i=Number(ref?.question)-1,q=rows[i];
        if(!Number.isInteger(i)||!q||typeof q!=='object')throw Error('配图目录第 '+(j+1)+' 行的 question 应为 1 至 '+rows.length+' 的题目顺序号。');
        (q.figureRefs??=[]).push(ref);
      }
    }
    for(const q of rows){
      if(!q?.figureRefs)continue;
      if(!Array.isArray(q.figureRefs))throw Error('题图标注应为数组。');
      q.figureRefs=q.figureRefs.map(r=>{
        const field=k=>String(r?.[k]??'').trim().slice(0,180)||'未标明';
        return {number:field('number'),page:field('page'),figure:field('figure'),note:field('note')};
      });
    }
    return rows;
  }
  // Split only before likely top-level question headings. Keep shared keys and JSON intact.
  function batches(text){
    if(text.length<4200||/^[\s]*[\[{]/.test(text)||/^(参考答案|答案汇总)\s*[:：]?\s*\d+/m.test(text))return [text];
    const groups=[];
    const chapters=/^(?:例题?)?\d+[.．]\d+[ \t]*$/m;
    const boundary=chapters.test(text)?/\n(?=(?:例题?)?\d+[.．]\d+[ \t]*$)/m:/\n(?=(?:第\s*\d+\s*题|\d+[、．.](?!\d)))/;
    for(const chunk of text.split(boundary)){
      if(!groups.length||groups.at(-1).length+chunk.length>4200)groups.push(chunk);
      else groups[groups.length-1]+='\n'+chunk;
    }
    return groups;
  }
  const label=(q,i)=>String(q.optionLabels?.[i]||String.fromCharCode(65+i));
  function selfGrade(q){
    const title=[q.title,...q.options.map((s,j)=>label(q,j)+'. '+s)].join('\n');
    const kind='short_answer';
    const solution=[q.answer?'原答案（请核对）'+q.answer:'原文未提供参考解答，请对照教材自评。',q.explain].filter(Boolean).join('\n');
    return {title,kind,figureRefs:q.figureRefs,figures:q.figures,section:q.section||'选择题',topic:q.topic,parts:[{id:'1',kind,points:1,solution}]};
  }
  function inspect(row){
    try{
      if(!row||typeof row!=='object'||Array.isArray(row))throw Error('题目格式错误');
      const q=structuredClone(row);
      if(!q.title?.trim())throw Error('缺题干');
      if(q.kind&&Array.isArray(q.parts)){
        q.parts.forEach((p,i)=>{
          p.points=ImportBank.partPoints(p);
          if(!p.solution?.trim())throw Error('第 '+(i+1)+' 问缺解答');
          if(q.parts.length===1&&!p.prompt)delete p.prompt;
          p.id=p.id||String(i+1);
        });
      }else if(!q.kind&&q.optionLabels)throw Error('选项编号不连续');
      else if(!q.kind&&!q.answer?.trim())throw Error('缺答案');
      const item=ImportBank.parse(JSON.stringify([q])).list[0];
      if(q.figureRefs?.length)item.figureRefs=q.figureRefs;
      if(q.figures?.length)item.figures=BankFigures.clean(q.figures);
      const fields=[item.title,...(item.parts?item.parts.flatMap(p=>[p.prompt,p.solution]):[...item.options,item.explain])];
      const warning=fields.some(s=>/未提供参考解答|原书合并答案/.test(s))?'请核对原书解答':'';
      if(fields.some(t=>/class="(?:katex-error|math-unclosed)"/.test(rich(t)))){
        if(!q.kind)return {error:'公式语法或定界符异常',override:item};
        throw Error('公式语法或定界符异常');
      }
      return {item,warning};
    }catch(e){
      const result={error:e.message.replace(/^第 1 题 · /,'')};
      if(!row?.kind&&typeof row?.title==='string'&&row.title.trim()&&Array.isArray(row.options)&&row.options.length){
        result.override=ImportBank.parse(JSON.stringify([selfGrade(row)])).list[0];
        if(row.figureRefs?.length)result.override.figureRefs=row.figureRefs;
        if(row.figures?.length)result.override.figures=BankFigures.clean(row.figures);
      }
      return result;
    }
  }
  function render(q){
    const show=s=>rich(String(s??''));
    const parts=Array.isArray(q.parts)?q.parts:[];
    return '<p>'+show(q.title)+'</p>'+BankFigures.html(q)+(q.kind?parts.map((p,i)=>
      '<p><b>第 '+(i+1)+' 问 · '+(p&&String(p.points??'').trim()?'':'默认 ')+esc(p?ImportBank.partPoints(p):'待填')+' 分</b> '+show(p?.prompt)+'</p><p>参考解答 · '+show(p?.solution)+'</p>').join(''):
      (Array.isArray(q.options)?q.options:[]).map((v,i)=>'<p>'+esc(label(q,i))+'. '+show(v)+'</p>').join('')+
      '<p>答案 · '+esc(q.answer||'待填')+'　'+show(q.explain)+'</p>');
  }
  function edit(q){
    const field=(label,path,v,number=false)=>'<label>'+label+(number?
      '<input type="number" min="1" data-path="'+path+'" value="'+esc(v??'')+'">':
      '<textarea rows="2" data-path="'+path+'">'+esc(v??'')+'</textarea>')+'</label>';
    return field('题干','title',q.title)+(q.kind?(Array.isArray(q.parts)?q.parts:[]).map((p,i)=>{
      const path='parts.'+i+'.';
      return field('第 '+(i+1)+' 问',path+'prompt',p?.prompt)+field('分值（可留空）',path+'points',p?ImportBank.partPoints(p):'',true)+field('参考解答',path+'solution',p?.solution);
    }).join(''):(Array.isArray(q.options)?q.options:[]).map((v,i)=>field('选项 '+esc(label(q,i)),'options.'+i,v)).join('')+
      field('答案','answer',q.answer)+field('解析','explain',q.explain));
  }
  function mount({review,status,rows,sources=[],icons,note,original,save,request,singlePrompt,changed}){
    const drafts=structuredClone(rows);
    let checks=[],undo,epoch=0;
    const action=(name,label)=>'<button type="button" class="secondary" data-op="'+name+'">'+label+'</button>';
    function refresh(){
      const errors=checks.filter(c=>c.error).length;
      const missing=checks.filter((c,i)=>c.error==='缺答案'&&Array.isArray(drafts[i].options)&&drafts[i].options.length>=2).length;
      const self=review.querySelector('[data-op=self]');
      self.hidden=!missing;
      self.textContent='将 '+missing+' 道缺答案的选择题转为自评题';
      status.textContent='共 '+drafts.length+' 题，'+(errors?errors+' 题待修正，':'')+'可逐题修改分类。'+note;
      const button=review.querySelector('.save-bank');
      const extra=checks.filter(c=>c.override).length,passed=drafts.length-errors;
      const skip=review.querySelector('[data-op=skip]');
      skip.hidden=!extra||!passed;
      skip.textContent='仅保存通过检查的 '+passed+' 题';
      button.disabled=!passed&&!extra;
      button.textContent=extra?'含异常选择题保存 '+(passed+extra)+' 题':errors?skip.textContent:'保存并切换科目';
    }
    function heading(i){
      const q=drafts[i],c=checks[i],p=Array.isArray(q.parts)?q.parts:[];
      return '<b>'+ (i+1)+'. '+esc(c.item?.type||Assessment.types[q.kind]||'选择题')+
        (p.length?' · '+p.length+' 问 · '+(c.item?.points||'待填')+' 分':'')+'</b> '+
        (c.error||c.warning?'<strong class="issue">'+esc(c.error||c.warning)+'</strong> ':'')+
        '<span class="review-title">'+rich(String(q.title||'未填写题干'))+'</span>';
    }
    function directory(){
      const entries=drafts.flatMap((q,i)=>(q.figureRefs||[]).map((r,j)=>({i,j,r})));
      if(!entries.length)return '';
      const columns=['顺序','题号','原书页码','图号','标注'];
      const values=entries.map(({i,r})=>[i+1,r.number,r.page,r.figure,r.note]);
      const tsv=[columns,...values].map(row=>row.map(v=>String(v).replace(/[\t\r\n]+/g,' ').replace(/^([=+@-])/,"'$1")).join('\t')).join('\n');
      return '<details open class="figure-index"><summary>配图目录 · '+entries.length+' 条</summary>'+
        action('copy-index','复制目录')+'<textarea hidden readonly aria-label="配图目录文本">'+esc(tsv)+'</textarea>'+
        '<div><table><thead><tr>'+columns.map(k=>'<th>'+k+'</th>').join('')+'<th>题图</th></tr></thead><tbody>'+
        entries.map(({i,j,r},n)=>{
          const linked=Number.isInteger(r.imageIndex)&&drafts[i].figures?.[r.imageIndex];
          return '<tr>'+values[n].map(v=>'<td>'+esc(String(v))+'</td>').join('')+
            '<td><label>'+(linked?'已配 · 替换':'选图')+'<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-attach="'+i+'" data-ref="'+j+'"></label></td></tr>';
        }).join('')+'</tbody></table></div></details>';
    }
    review.onchange=async e=>{
      const input=e.target;
      if(!input.matches('[data-attach]')||!input.files.length)return;
      const i=+input.dataset.attach,j=+input.dataset.ref,q=drafts[i],file=input.files[0];
      input.value='';
      try{
        const url=await BankFigures.data(file);
        if(!BankFigures.clean([{url}]).length)throw Error('请选择 PNG、JPEG、WebP 或 GIF 图片。');
        const img=new Image();img.src=url;await img.decode();
        if(!review.contains(input)||q!==drafts[i])return;
        const figures=[...(q.figures||[])],figureRefs=structuredClone(q.figureRefs);
        const index=figureRefs[j].imageIndex??figures.length;
        figures[index]={url};figureRefs[j].imageIndex=index;
        replace(i,1,[{...q,figures,figureRefs}]);
      }catch(err){status.textContent='配图失败，请检查图片。'+err.message;}
    };
    function draw(focus){
      epoch++;
      checks=drafts.map(inspect);
      review.innerHTML=(original?'<details class="source-compare"><summary>对照原文</summary><pre>'+esc(original)+'</pre></details>':'')+
        '<button type="button" class="secondary" data-op="self" hidden></button>'+
        directory()+(undo?action('undo','撤销上次调整'):'')+
        drafts.map((q,i)=>{
          const c=checks[i];
          return '<article data-index="'+i+'"><details class="doc-question"><summary>'+heading(i)+'</summary>'+
            '<div class="rendered">'+render(q)+'</div><div class="doc-actions">'+action('edit','编辑题目')+(sources.length?action('crop','校正题图'):'')+action('ai','AI 重排本题')+action('copy','复制本题提示词')+
            (q.parts?.length>1&&Array.isArray(q.parts)?action('split','按小问拆分'):'')+
            (q.kind&&drafts[i+1]?.kind?action('merge','合并下一题'):'')+action('json','调整结构')+'</div><div class="row-edit"></div></details>'+
            '<label><span class="bank-group"><input maxlength="64" aria-label="第 '+(i+1)+' 题分类" value="'+esc(q.section||c.item?.section||'')+'"><span>'+BankAI.diagram(icons.get(q.section))+'</span></span></label></article>';
        }).join('')+action('skip','仅保存通过检查的题')+'<button type="button" class="primary save-bank"></button>';
      refresh();
      const target=review.querySelectorAll('.doc-question')[focus];
      if(target){target.open=true;target.scrollIntoView({block:'nearest'});}
    }
    function replace(i,n,next){
      if(drafts.length-n+next.length>1000)throw Error('调整后超过 1000 题。');
      if(next.some(q=>!q||typeof q!=='object'||Array.isArray(q)))throw Error('请提供题目对象数组。');
      undo=structuredClone(drafts);
      drafts.splice(i,n,...next);changed();draw(i);
    }
    function answer(i,value){
      const q=drafts[i];q.answer=value;
      const row=review.querySelectorAll('article')[i];
      checks[i]=inspect(q);
      row.querySelector('summary').innerHTML=heading(i);
      row.querySelector('.rendered').innerHTML=render(q);
      const field=row.querySelector('[data-path=answer]');
      if(field)field.value=value;
      refresh();
    }
    function valid(includeFlagged=false){
      const list=[];
      checks.forEach(c=>{
        const item=c.item||(includeFlagged&&c.override);
        if(!item)return;
        const no=list.length+1;
        list.push({...item,id:'1-'+no,no});
      });
      return list;
    }
    review.oninput=e=>{
      const row=e.target.closest('article');
      if(!row)return;
      const i=+row.dataset.index,q=drafts[i];
      if(e.target.matches('.bank-group input')){
        const label=e.target.value.trim()||'未分类';
        if(q.topic===q.section)q.topic=label;
        q.section=label;e.target.nextElementSibling.innerHTML=BankAI.diagram(icons.get(label));
      }else if(e.target.dataset.path){
        const path=e.target.dataset.path.split('.'),key=path.pop();
        const obj=path.reduce((a,k)=>a?.[k],q);
        if(!obj||typeof obj!=='object')return;
        obj[key]=key==='points'?(e.target.value?Number(e.target.value):null):e.target.value;
        if(key==='points'&&obj.points&&obj.rubric?.length===1)obj.rubric[0].points=obj.points;
        row.querySelector('.rendered').innerHTML=render(q);
      }else return;
      changed();epoch++;
      checks[i]=inspect(q);
      row.querySelector('summary').innerHTML=heading(i);refresh();
    };
    review.onclick=async e=>{
      const button=e.target.closest('button');
      if(!button||!button.isConnected)return;
      if(button.matches('.save-bank,[data-op=skip]')){
        const include=button.matches('.save-bank')&&checks.some(c=>c.override);
        const list=valid(include),skipped=drafts.length-list.length;
        if(include){
          const flagged=checks.flatMap((c,i)=>c.override?['第 '+(i+1)+' 题（'+c.error+'）']:[]);
          const manual=checks.filter(c=>c.override?.kind).length;
          if(!confirm('第一次确认 · '+flagged.length+' 道选择题有异常\n'+flagged.slice(0,8).join('、')+(flagged.length>8?'等':'')+'\n已核对原文，仍要保留这些题吗？'))return;
          if(!confirm('第二次确认 · 将保存 '+list.length+' 题。'+(manual?'其中 '+manual+' 题无法可靠判分，将保留原选项并转为自评题。':'')+(flagged.length>manual?'公式异常的选择题仍按原答案判分，公式可能显示不完整。':'')+(skipped?'另有 '+skipped+' 题会跳过。':'')+'确定保存吗？'))return;
        }else if(skipped&&!confirm('还有 '+skipped+' 题未通过检查，这些题不会保存。继续吗？'))return;
        if(list.length)save(list);
        return;
      }
      const op=button.dataset.op;
      if(op==='copy-index'){
        const area=review.querySelector('.figure-index textarea');
        try{await navigator.clipboard.writeText(area.value);button.textContent='已复制目录';}
        catch{area.hidden=false;area.focus();area.select();}
        return;
      }
      if(op==='self'){
        const next=drafts.map((q,i)=>{
          if(checks[i].error!=='缺答案'||!Array.isArray(q.options)||q.options.length<2)return q;
          return selfGrade(q);
        });
        replace(0,drafts.length,next);return;
      }
      if(op==='undo'){drafts.splice(0,drafts.length,...undo);undo=null;changed();draw();return;}
      const row=button.closest('article'),i=+row.dataset.index,q=drafts[i],box=row.querySelector('.row-edit');
      const json=text=>'<label>题目 JSON 数组（可改为多题）<textarea rows="8" class="row-json">'+esc(text)+'</textarea></label>'+action('apply','应用并预览');
      try{
        if(['edit','json','copy'].includes(op))epoch++;
        if(op==='crop'){epoch++;BankFigures.adjust(box,q,sources,figures=>replace(i,1,[{...q,figures}]));return;}
        if(op==='edit')box.innerHTML=box.querySelector('[data-path]')?'':edit(q);
        if(op==='json')box.innerHTML=json(JSON.stringify([{...q,figures:undefined}],null,2));
        if(op==='apply')replace(i,1,unpack(box.querySelector('.row-json').value).map(v=>({...v,figureRefs:q.figureRefs||v.figureRefs,figures:q.figures})));
        if(op==='split')replace(i,1,q.parts.map(p=>({...q,kind:p.kind,parts:[p]})));
        if(op==='merge'){
          const pair=drafts.slice(i,i+2);
          const parts=pair.flatMap(a=>a.parts.map(p=>({...p,prompt:[a.title,p.prompt].filter(Boolean).join('\n')})));
          parts.forEach((p,j)=>p.id=String(j+1));
          const figureRefs=pair.flatMap((v,k)=>(v.figureRefs||[]).map(r=>k&&Number.isInteger(r.imageIndex)?{...r,imageIndex:r.imageIndex+(q.figures?.length||0)}:r));
          replace(i,2,[{...q,figureRefs,kind:'composite',title:'综合题',figures:pair.flatMap(v=>v.figures||[]),parts}]);
        }
        if(op==='copy'){
          const prompt=singlePrompt(q);
          box.innerHTML='<p>将提示词发给 DeepSeek，再把回复粘贴到下方。</p>'+action('chat','打开 DeepSeek ↗')+json('');
          try{await navigator.clipboard.writeText(prompt);box.querySelector('p').textContent='已复制本题提示词。请粘贴完整的 JSON 回复。';}
          catch{box.insertAdjacentHTML('afterbegin','<label>手动复制提示词<textarea readonly>'+esc(prompt)+'</textarea></label>');}
        }
        if(op==='chat')$('#bank-chat').click();
        if(op==='ai'){
          const stamp=++epoch;
          box.textContent='正在整理本题…';
          const text=await request(q);
          if(box.isConnected&&stamp===epoch){
            const next=unpack(text);
            box.innerHTML='<b>建议结果 · 尚未应用</b>'+next.map(a=>render(a)).join('')+json(JSON.stringify(next,null,2));
          }else if(box.isConnected&&box.textContent==='正在整理本题…')box.textContent='内容已变化，请重新整理。';
        }
      }catch(err){
        let msg=box.querySelector('.issue');
        if(!msg){msg=document.createElement('p');msg.className='issue';box.prepend(msg);}
        if(box.textContent.includes('正在整理本题…'))box.replaceChildren(msg);
        msg.textContent=err.message;
      }
    };
    draw();
    return {rows:drafts,answer,valid:()=>{if(checks.some(c=>c.error))throw Error('请先修正标记的题目。');return valid();}};
  }
  return {mount,batches,unpack};
})();
