// Render legacy, unmarked STEM text without rewriting stored questions or answers.
const MathText=(()=>{
  const commands=new Map();
  function register(symbols,names){
    [...symbols].forEach((s,i)=>commands.set(s,'\\'+names.split(' ')[i]+' '));
  }
  register('αβγδεζηθικλμνξπρστυφχψω','alpha beta gamma delta varepsilon zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau upsilon varphi chi psi omega');
  register('ΓΔΘΛΞΠΣΥΦΨΩ','Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega');
  register('∇∂∫∮∑∏∞∈∉±×÷·⋅≤≥≠≈≡→⇒↔∝∣⊥∥∠','nabla partial int oint sum prod infty in notin pm times div cdot cdot le ge ne approx equiv to Rightarrow leftrightarrow propto mid perp parallel angle');
  const powers='⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻',indices='₀₁₂₃₄₅₆₇₈₉₊₋';
  function digits(s,alphabet){return [...s].map(c=>'0123456789+-'[alphabet.indexOf(c)]).join('');}
  function latex(s){
    // A plain square root may cover a bracketed expression or one symbol.
    for(let i=s.lastIndexOf('√');i>=0;i=s.lastIndexOf('√',i-1)){
      const from=i+1,open=s[from],close=({'(':')','[':']','{':'}'})[open];
      let end=from;
      if(close){
        let depth=1;
        while(++end<s.length){if(s[end]===open)depth++;if(s[end]===close&&!--depth)break;}
        if(depth)return null;
      }else if(!open||!/[\dA-Za-zα-ωΑ-Ω]/.test(open))return null;
      else if(/\d/.test(open))while(/\d/.test(s[end+1]))end++;
      s=s.slice(0,i)+'\\sqrt{'+s.slice(from+(close?1:0),end+(close?0:1))+'}'+s.slice(end+1);
    }
    return s.replace(/[−–]/g,'-').replace(/′/g,"'")
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g,t=>'^{' + digits(t,powers)+'}')
      .replace(/[₀₁₂₃₄₅₆₇₈₉₊₋]+/g,t=>'_{'+digits(t,indices)+'}')
      .replace(/([_^])([a-zA-Z0-9]{2,})/g,'$1{$2}')
      .replace(/(^|[^a-zA-Z\\])(sin|cos|tan|log|ln|exp|lim)(?![a-zA-Z])/g,'$1\\$2 ')
      .replace(/[^\x00-\x7f]/g,c=>commands.get(c)||c);
  }
  const fragment=/[a-zA-Z0-9α-ωΑ-Ω⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻₀-₉₊₋∇∂∫∮∑∏∞∈∉±×÷·⋅≤≥≠≈≡→⇒↔∝∣⊥∥∠√′−+*/=^_{}()[\]\\|' \t.-]+/g;
  function render(text,formula){
    if(text.includes('__'))return text.split(/(_{2,})/).map((s,i)=>i%2?s:render(s,formula)).join('');
    let out='',start=0;
    for(const m of text.matchAll(fragment)){
      out+=esc(text.slice(start,m.index));start=m.index+m[0].length;
      const plain=m[0],s=plain.trim();
      const hasMath=/[α-ωΑ-Ω⁰¹²³⁴⁵⁶⁷⁸⁹₀-₉∇∂∫∮∑∏∞±×÷⋅≤≥≠≈≡∝⊥∥∠√]|\\[a-zA-Z]+|[a-zA-Z0-9)}\]]\s*(?:[_^](?!_)|[=+*/·-]\s*[a-zA-Z0-9({\\])/.test(s);
      // Preserve blanks, filenames, prose and URLs as text.
      if(!hasMath||s.length>2048||/^\d+(?:[-/]\d+)+$|^\/\/|[a-zA-Z]{4,}_[a-zA-Z]|(?:^|[^\\a-zA-Z])(?!(?:sqrt|sin|cos|tan|log|lim|exp)\b)[a-zA-Z]{4,}/.test(s)){
        out+=esc(plain);continue;
      }
      const tex=latex(s);
      const html=tex&&formula(tex,false,true);
      if(!html){out+=esc(plain);continue;}
      const pos=plain.indexOf(s);
      out+=plain.slice(0,pos)+html+plain.slice(pos+s.length);
    }
    return out+esc(text.slice(start));
  }
  return {render};
})();
