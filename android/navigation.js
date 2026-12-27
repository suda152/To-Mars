// The toolbar and navigation rail remain mounted while the content moves.
function createTabletNavigation(main){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const canAnimate=()=>!reduced.matches && typeof main.animate==='function';
  const viewport=document.createElement('div');
  const screen=document.createElement('div');
  viewport.className='page-viewport';
  screen.className='page-screen';
  main.before(viewport);
  viewport.append(screen);
  screen.append(main,document.querySelector('footer'));
  let entering, outgoing, oldScreen;
  let current, transition, previousScroll;
  const positions=new Map();
  if('scrollRestoration' in history)history.scrollRestoration='manual';

  function clearPages(){
    if(entering)entering.cancel();
    if(outgoing)outgoing.cancel();
    if(oldScreen)oldScreen.remove();
    oldScreen=entering=outgoing=null;
  }
  function begin(page,sections,turningQuestion=false){
    clearPages();
    const prev=current;
    const entry=history.state;
    const root=sections.includes(page);
    const section=root?page:(prev?prev.section:'home');
    current=entry && entry.route===location.hash && sections.includes(entry.section)
      ? entry : {route:location.hash,section,index:prev?prev.index+1:0,root};
    if(current!==entry)history.replaceState(current,'');
    transition=null;
    if(!prev || prev.route===current.route)return;
    previousScroll=screen.scrollTop;
    positions.set(prev.index,previousScroll);
    if(!entry)positions.delete(current.index);
    if(positions.size>100)positions.delete(positions.keys().next().value);
    if(turningQuestion||!canAnimate())return;
    if(root && (prev.root || prev.section!==section)){
      transition='section';
      return;
    }
    transition=root || current.index<prev.index?'pop':'push';
    // Retain actual outgoing nodes (including canvas pixels) for one transition.
    oldScreen=screen.cloneNode(false);
    oldScreen.setAttribute('aria-hidden','true');
    oldScreen.setAttribute('inert','');
    oldScreen.classList.add('leaving');
    const oldMain=main.cloneNode(false);
    while(main.firstChild)oldMain.appendChild(main.firstChild);
    oldScreen.append(oldMain,screen.lastElementChild.cloneNode(true));
  }
  function finish(){
    screen.scrollTop=positions.get(current.index)||0;
    if(!transition)return;
    if(!oldScreen){
      // The heading owns the movement. Keep the remaining text steady.
      entering=screen.animate([{opacity:.75},{opacity:1}],{duration:135,easing:'ease-out'});
      return;
    }
    const pop=transition==='pop';
    oldScreen.classList.toggle('on-top',pop);
    viewport.append(oldScreen);
    oldScreen.scrollTop=previousScroll;
    const center={transform:'translate3d(0,0,0)',opacity:1};
    const right={transform:'translate3d(100%,0,0)',opacity:1};
    const behind={transform:'translate3d(-19%,0,0)',opacity:.55};
    const timing={duration:pop?295:340,easing:'cubic-bezier(.21,.77,.22,1)'};
    outgoing=oldScreen.animate([center,pop?right:behind],timing);
    entering=screen.animate([pop?behind:right,center],timing);
    const departing=oldScreen;
    outgoing.onfinish=()=>{
      departing.remove();
      if(oldScreen===departing)oldScreen=null;
    };
  }
  function reset(){clearPages();}
  window.addEventListener('resize',reset);
  reduced.addListener(reset);
  return {begin,finish,get section(){return current.section;},scrollToStart(){screen.scrollTop=0;}};
}
