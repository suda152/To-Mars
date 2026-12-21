/* Synthetic records for browser tests only. Never bundled with the application. */
(()=>{
  const sections=Array.from({length:9},(_,i)=>i?'分组'+(i+1):'量子力学基础');
  let index=0;
  const subjects=[28,28,27,27].map((length,i)=>({
    name:'测试组'+(i+1),cover:'ds',code:String(i+1).padStart(2,'0'),
    questions:Array.from({length},(_,j)=>({
      id:(i+1)+'-'+(j+1),no:j+1,topic:'测试项'+(j+1),title:'示例记录 '+(index+1),
      options:['甲','乙','丙','丁'],answer:'D',explain:'测试说明',section:sections[index++%9],type:'单选题'
    }))
  }));
  window.bank={id:'quantum-homework-110-v1',sections,subjects};
})();
