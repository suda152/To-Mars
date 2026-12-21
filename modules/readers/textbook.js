// Read Word's structured math rather than flattening numerator, denominator and exponents.
const Textbook=(()=>{
  const commands=new Map(Object.entries({
    'α':'alpha','β':'beta','γ':'gamma','δ':'delta','ε':'varepsilon','θ':'theta','λ':'lambda','μ':'mu','ν':'nu',
    'π':'pi','ρ':'rho','σ':'sigma','φ':'varphi','ϕ':'phi','ω':'omega','Δ':'Delta','Φ':'Phi','Σ':'Sigma','Ω':'Omega',
    '∂':'partial','∇':'nabla','⋅':'cdot','×':'times','∞':'infty','≠':'ne','→':'to','∫':'int','∮':'oint','′':'prime',
    'sin':'sin','cos':'cos','tan':'tan','log':'log','ln':'ln','\u2001':'quad'
  }));
  function math(root){
    const child=(n,key)=>Array.from(n?.children||[]).find(c=>c.localName===key);
    const value=(n,key)=>child(n,key)?.getAttributeNS(root.namespaceURI,'val');
    const delimiter=s=>s==='{'||s==='}'?'\\'+s:s||'.';
    function visit(n){
      if(!n||n.localName.endsWith('Pr'))return '';
      const part=k=>visit(child(n,k));
      const each=()=>Array.from(n.children,visit).join('');
      switch(n.localName){
        case 't':return n.textContent.replace(/[\u200b\ufeff]/g,'').replace(/−/g,'-')
          .replace(/sin|cos|tan|log|ln|./gu,s=>commands.has(s)?'\\'+commands.get(s)+' ':s==='\u2005'||s==='\u2009'?'\\,':/[{}%#$&_]/.test(s)?'\\'+s:s);
        case 'f':return '\\frac{'+part('num')+'}{'+part('den')+'}';
        case 'rad':return '\\sqrt'+(part('deg')?'['+part('deg')+']':'')+'{'+part('e')+'}';
        case 'sSub':case 'sSup':case 'sSubSup':{
          const base=part('e'),sub=part('sub'),sup=part('sup');
          return '{'+base+'}'+(sub?'_{'+sub+'}':'')+(sup?'^{'+sup+'}':'');
        }
        case 'acc':{
          const symbol=value(child(n,'accPr'),'chr');
          const cmd=({'⃗':'vec','̂':'hat','̇':'dot','̈':'ddot','̅':'bar'})[symbol]||'hat';
          return '\\'+cmd+'{'+part('e')+'}';
        }
        case 'nary':{
          const symbol=value(child(n,'naryPr'),'chr')||'∫',sub=part('sub'),sup=part('sup');
          return '\\'+(commands.get(symbol)||({'∑':'sum','∏':'prod','∬':'iint','∭':'iiint'})[symbol]||'int')+
            (sub?'_{'+sub+'}':'')+(sup?'^{'+sup+'}':'')+' '+part('e');
        }
        case 'd':{
          const pr=child(n,'dPr'),left=delimiter(value(pr,'begChr')??'('),right=delimiter(value(pr,'endChr')??')');
          return '\\left'+left+Array.from(n.children).filter(c=>c.localName==='e').map(visit).join('\\mid ')+'\\right'+right;
        }
        case 'm':return '\\begin{matrix}'+Array.from(n.children).filter(c=>c.localName==='mr').map(visit).join('\\\\')+'\\end{matrix}';
        case 'mr':return Array.from(n.children).filter(c=>c.localName==='e').map(visit).join(' & ');
        default:return each();
      }
    }
    return '$'+visit(root).trim()+'$';
  }
  const number=/^(?:例(?:题)?\s*)?(\d+)[.．]\d+$/;
  const solve=/^(?:解答|解|证明|参考答案|答案|解析)\s*[:：]\s*/;
  const missing='原文未提供参考解答，请对照教材自评。';
  function extract(paragraphs){
    const headings=paragraphs.filter(p=>p.heading&&number.test(p.text));
    if(headings.length<2||!paragraphs.some(p=>solve.test(p.text)))return null;
    const level=headings[0].heading;
    const sections=[];
    for(const p of paragraphs){
      if(p.heading===level)sections.push({label:p.text,body:[]});
      else if(sections.length&&!p.heading&&p.text)sections.at(-1).body.push(p);
    }
    const questions=[],skipped=[];
    let chapter='',unanswered=0;
    for(const {label,body} of sections){
      const match=number.exec(label);
      if(match)chapter='第 '+match[1]+' 章';
      const notes=[],answers=[],stem=[];
      let solving=false,inNote=false;
      for(const p of body){
        let line=p.text;
        if(/^(手写笔记|提示|思路|注记)/.test(line))inNote=true;
        if(inNote&&p.style==='BlockText'){notes.push(line);continue;}
        inNote=false;
        if(/^(提示|思路)[：:]/.test(line)){notes.push(line);continue;}
        if(solve.test(line)){solving=true;line=line.replace(solve,'');}
        if(line)(solving?answers:stem).push({...p,text:line});
      }
      const title=stem.map(p=>p.text).join('\n');
      if(!title||/上方续|接上页|上题续/.test(label)||/…+.{0,18}(未收录|缺失)/.test(title)||
         (!match&&!/求|计算|证明|试问|多少|[?？]/.test(title))){
        skipped.push({label,text:body.map(p=>p.text).join('\n')});continue;
      }
      const list=stem.filter(p=>p.list);
      const groups=title.split(/(?:^|\s+)[(（](\d+)[)）]\s*/);
      let common=title,prompts=[];
      if(list.length>1&&stem.slice(-list.length).every(p=>p.list)){
        common=stem.slice(0,-list.length).map(p=>p.text).join('\n');
        prompts=list.map(p=>p.text);
      }else if(groups.length>=5&&groups.filter((_,i)=>i%2).every((n,i)=>Number(n)===i+1)){
        common=groups[0];prompts=groups.filter((_,i)=>i>0&&!(i%2));
      }
      if(!prompts.length)prompts=[''];
      const kind=t=>/证明|验证|推证/.test(t)?'proof':/简述|简答|说明理由/.test(t)?'short_answer':'calculation';
      const perPart=[],shared=[];
      for(const p of answers){
        if(/^（.*(?:未收录|缺失).*）$/.test(p.text))continue;
        if(p.list)perPart.push([p.text]);
        else if(perPart.length)perPart.at(-1).push(p.text);
        else shared.push(p.text);
      }
      const parts=prompts.map((prompt,i)=>{
        let solution=prompts.length===1?answers.map(p=>p.text).join('\n'):perPart[i]?.join('\n');
        if(!solution||/^（.*(?:未收录|缺失).*）$/.test(solution)){unanswered++;solution=missing;}
        if(i===0&&prompts.length>1){
          const extra=shared.concat(...perPart.slice(prompts.length));
          if(extra.length)solution+='\n原书合并答案或附注：\n'+extra.join('\n');
        }
        if(!i&&notes.length)solution+='\n'+notes.join('\n');
        return {id:String(i+1),kind:kind(prompt||common),prompt:prompt||undefined,points:1,solution};
      });
      questions.push({kind:parts.length>1?'composite':parts[0].kind,title:label+(common?'　'+common:''),topic:label,section:chapter||'未分类',parts});
    }
    if(!questions.length)return null;
    return {questions,skipped,unanswered};
  }
  return {math,extract};
})();
