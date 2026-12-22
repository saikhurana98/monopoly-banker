'use strict';
// All monetary values are integer dollars. Each save replaces the full ledger.
const native = window.BankerReader;
const ios = typeof phone !== 'undefined' ? phone : null;
const $ = s => document.querySelector(s);
const box = $('dialog'), key = 'monopoly-banker:world-v1';
const tokens = ['Top Hat','Race Car','Scottie','Rubber Duck','Cat','Ship','Penguin','T-Rex'];
const colors = ['#ec2534','#197ad3','#04a461','#ffbe16','#a74aae','#f67c32','#48c5ed','#303980'];
const uid = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,'0')).join('');
const player = (t,bal) => ({id:uid(),t,name:tokens[t],bal,card:null});
function game(n=4,start=15000000,go=2000000,keep=[]){
  const players=keep.slice(0,n).map(p=>({...p,bal:start}));
  while(players.length<n) players.push(player(tokens.findIndex((_,i)=>!players.some(p=>p.t===i)),start));
  return {players,start,go,log:[],since:Date.now()};
}
let state, stored, screen='bank', reader, toastTimer, ready=false, promptEvent;
try {
  stored=localStorage.getItem(key);
  state=stored?JSON.parse(stored):game();
  if(!stored) localStorage.setItem(key,stored=JSON.stringify(state));
} catch { state=game(); stored=undefined; }
const esc = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(n,size=22)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24">${n==='tap'?'<path d="M4 9q2 3 0 6M8 7q3 5 0 10M12 5q4 7 0 14M16 3q6 9 0 18"/>':icons[n]}</svg>`;
const token=t=>`<i class="token" style="background-position:${(t%4)*100/3}% ${t>=4?100:0}%" aria-hidden="true"></i>`;
const money=v=>'$'+(v>=1e6&&v%1000===0?(v/1e6)+'M':v>=1000?(v/1000)+'K':v);
const full=v=>'$'+v.toLocaleString('en-US');
const find=id=>state.players.find(p=>p.id===id);
const who=id=>id?esc(find(id).name):'Bank';
const time=at=>new Date(at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const goMark='<b class="go">GO<svg viewBox="0 0 46 12"><path fill="currentColor" stroke="none" d="M0 6 13 0v3h27l6-3-3 6 3 6-6-3H13v3Z"/></svg></b>';
const ops={
  receive:['Receive','Receiving money','<b class="tri">+</b>'],
  pay:['Pay Bank','Paying money','<b class="tri down">−</b>'],
  transfer:['Transfer','Transfer money',icon('arrow-left-right',28)],
  go:['Pass GO','Passing GO',goMark]
};
function toast(msg){
  clearTimeout(toastTimer); $('#toast').textContent=msg;
  toastTimer=setTimeout(()=>$('#toast').textContent='',3200);
}
// A balance check can interrupt an unfinished form. Closing the account
// restores the form with its input values and callbacks still attached.
let paused=null;
function closeBox(){
  ios?.stopCamera?.();
  tapHandler=null;
  if(paused){
    box.replaceChildren(...paused.nodes);
    tapHandler=paused.handler;
    box.scrollTop=paused.scroll;
    paused=null;
    return;
  }
  box.close();box.innerHTML='';
}

function sheet(title,html){
  ios?.stopCamera?.();
  tapHandler=null;
  box.innerHTML=`<div class="row"><h2 id="heading">${title}</h2><button class="round" aria-label="Close" data-act="close">${icon('x',19)}</button></div>${html}<div role="alert" id="error"></div>`;
  if(!box.open) box.showModal();
  box.scrollTop=0;
}
box.oncancel=e=>{e.preventDefault();closeBox()};
box.onclick=e=>{const r=box.getBoundingClientRect(); if(e.target===box && (e.clientY<r.top||e.clientX<r.left||e.clientX>r.right||e.clientY>r.bottom))closeBox()};
function error(msg){
  soundFX.play('error');
  if(!box.open)return toast(msg);
  $('#error').textContent=msg;
  $('#error').scrollIntoView({block:'nearest'});
}
function sync(){
  if(stored===undefined)return;
  const raw=localStorage.getItem(key);
  if(raw!==stored){
    if(!raw)return location.reload();
    state=JSON.parse(raw);stored=raw;paused=null;closeBox();render();toast('The game changed in another tab.');return true;
  }
}
window.addEventListener('storage',e=>{if(e.key===key)sync()});
window.addEventListener('pageshow',sync);
function save(change,msg,cue){
  if(sync())return;
  const next=JSON.parse(JSON.stringify(state));
  change(next);
  try{
    if(stored===undefined)throw Error();
    const raw=JSON.stringify(next);
    localStorage.setItem(key,raw);
    stored=raw; state=next;
  }catch{return error('Unable to save. Enable browser storage and check available space.')}
  paused=null;closeBox();render();toast(msg);if(cue)soundFX.play(cue);return true;
}
const actionBar=(id='')=>`<div class="actions">${Object.entries(ops).map(([type,[label,,symbol]])=>`<button data-act="${type}" data-id="${id}"><span class="symbol ${type}">${symbol}</span>${label}</button>`).join('')}</div>`;
function listings(limit){
  let log=state.log.slice().reverse();
  if(limit)log=log.slice(0,limit);
  return `<div class="panel">${log.map(tx=>`<div class="line"><span class="symbol ${tx.kind}">${ops[tx.kind][2]}</span><div class="grow"><strong>${who(tx.from)} → ${who(tx.to)}</strong><small>${esc(tx.note||ops[tx.kind][0])} · ${time(tx.at)}</small></div><strong>${money(tx.amount)}</strong></div>`).join('')}
  ${!limit||log.length<2?`<div class="line"><span class="symbol transfer">${icon('landmark')}</span><div class="grow"><strong>Game started</strong><small>${money(state.start)} per player · ${time(state.since)}</small></div></div>`:''}</div>`;
}
const linkButton=(act,title,id='',symbol='chevron-right')=>`<button class="line" data-act="${act}" data-id="${id}"><span class="grow">${title}</span>${icon(symbol,19)}</button>`;
function dashboard(){
  const ps=state.players,total=ps.reduce((a,b)=>a+b.bal,0);
  return `<div class="dashboard">
    <div class="top"><section class="hero"><div class="over">Total in play</div><strong title="${full(total)}" class="${money(total).length>4?'long':''}">${money(total)}</strong><div class="count">${icon('users',16)} ${ps.length} players</div></section>
    <button class="availability" id="availability" data-act="scan"><span>${icon("tap",32)}</span><div><b>Tap a card</b><small></small></div>${icon("chevron-right",21)}</button>${actionBar()}</div>
    <section class="players"><div class="row"><h2>Players</h2>${ps.length<6?`<button class="text" data-act="add">${icon('plus',17)} Add player</button>`:''}</div>
    <div class="grid">${ps.map(p=>`<button class="tile" style="--color:${colors[p.t]}" data-id="${p.id}" data-act="player"><span class="tileTop">${token(p.t)}<span aria-label="${p.card?'Card linked':'No card'}" class="signal ${p.card?'linked':''}">${icon('tap',20)}</span></span><span class="name">${esc(p.name)}</span><strong class="${money(p.bal).length>8?'compact':''}">${money(p.bal)}</strong></button>`).join('')}</div></section>
    <section class="recent"><div class="row"><h2>Activity</h2><button class="text" data-act="history">View all ${icon('chevron-right',16)}</button></div>${listings(2)}</section></div>`;
}
function cards(){
  return `<h1>Bank cards</h1><p>Link one card to each player. ${ios?'Show or print a QR for each player. Select a player below for card IDs and Shortcuts.':'Tap a linked card anytime to open its account.'}</p><div class="panel">${state.players.map(p=>`<button class="line" data-act="card" data-id="${p.id}">${token(p.t)}<span class="grow">${esc(p.name)}<small>${p.card?cardType(p.card)+' linked':'Link a card'}</small></span><span class="signal ${p.card?'linked':''}">${icon('tap')}</span>${icon('chevron-right',18)}</button>`).join('')}</div>${ios?ios.cardTools():`<button class="primary" data-act="scan">${icon('scan-line')} Scan card</button>` }
  <button class="secondary" data-act="importCards">Paste card setup link</button>${ios?'':`<button class="text centered" data-act="help">${icon('circle-help',17)} Which cards work?</button>`}
  ${native||ios?'':'<p class="fine">Using ISO-DEP or MIFARE Classic? <a href="https://github.com/saikhurana98/monopoly-banker/releases/download/v1.3/Banker.apk">Download Banker NFC for Android</a> for direct card taps. It saves its own game.</p>'}`;
}
function settings(){
 return `<h1>Settings</h1><h3>Here &amp; Now · World Edition</h3>
 <div class="panel"><div class="line"><span class="grow">Starting balance</span>${money(state.start)}</div><div class="line"><span class="grow">Passing GO</span>${money(state.go)}</div>${linkButton('new','New game','','plus')}</div>
 ${soundFX.prefs()}<h3>On this phone</h3><div class="panel">
 <div class="line">${icon(ready?'circle-check':'wifi-off')}<span id="offline">${offlineText()}</span></div>
 ${native?'':linkButton('install','Install app','','download')}${linkButton('help','Card guide','','credit-card')}
 ${!ios&&!native?'<a class="line" href="./iphone/">Banker for iPhone ↗</a>':''}
 <a class="line" target="_blank" rel="noopener" href="https://instructions.hasbro.com/api/download/01612_en-us_monopoly-here-now-world-edition.pdf"><span class="grow">Hasbro instructions (PDF)</span>${icon('arrow-up-right',18)}</a></div>
 <p>Balances, history and card IDs stay in this browser. Clearing site data removes the game. Use one banker device.</p>
 <p class="fine">Independent companion for MONOPOLY Here &amp; Now: The World Edition. MONOPOLY is a trademark of Hasbro. This app is unaffiliated with Hasbro.</p>`;
}
function render(){
  $('nav').innerHTML=[['bank','Bank','landmark'],['cards','Cards','credit-card'],['history','History','history'],['settings','Settings','settings']].map(([a,label,n])=>`<button data-act="${a}" class="${a}" ${screen===a?'aria-current="page"':''}><span>${icon(n,24)}</span>${label}</button>`).join('');
  $('main').className=screen;
  $('main').innerHTML=(stored===undefined?'<p role="alert">Browser storage unavailable. Enable local storage before playing.</p>':'')+({bank:dashboard,cards,settings,history:()=>`<div class="row"><h1>History</h1>${state.log.length?`<button class="text" data-act="undo">${icon('undo-2',18)} Undo last</button>`:''}</div>${listings()}`})[screen]();
  setReader(listening,readerMessage);
  if(screen==='settings')soundFX.bind();
}
function showPlayer(p){
  if(!p)return;
  soundFX.play('card');
  if(box.open && !paused && !$('.profile') && !$('#code') && box.querySelector('input,select')){
    paused={nodes:Array.from(box.childNodes),handler:tapHandler,scroll:box.scrollTop};
  }
  sheet('Player account',`<div class="profile" style="--color:${colors[p.t]}">${token(p.t)}<div><h2>${esc(p.name)}</h2><strong>${full(p.bal)}</strong></div></div>
    <div class="accountButtons">${Object.entries(ops).map(([type,[label,,symbol]])=>`<button data-act="${type}" data-id="${p.id}"><span class="symbol ${type}">${symbol}</span><b>${label}</b>${type==='go'?`<small>+${money(state.go)}</small>`:''}</button>`).join('')}</div>
    <div class="accountTools"><button data-act="card" data-id="${p.id}">${icon('tap',20)} ${p.card?'Card':'Link card'}</button><button data-act="edit" data-id="${p.id}">${icon('pencil',18)} Edit player</button></div>
    ${paused?'<button class="secondary" data-act="close">Return to previous screen</button>':''}`);
}
function postPayment(record){
  const src=find(record.from),dest=find(record.to);
  const msg=(src?.name||'Bank')+' paid '+(dest?.name||'Bank')+' '+money(record.amount);
  if(!save(s=>{apply(s,record,1);s.log.push(record)},msg,record.kind))return;
  clearTimeout(toastTimer);
  const undoButton=document.createElement('button');
  undoButton.textContent='Undo';
  const last=state.log.at(-1);
  undoButton.onclick=()=>{
    if(state.log.at(-1)===last)save(s=>apply(s,s.log.pop(),-1),'Payment undone','undo');
  };
  $('#toast').append(undoButton);
  toastTimer=setTimeout(()=>$('#toast').textContent='',5000);
}

function editPlayer(p){
  let t=p?.t??tokens.findIndex((_,i)=>!state.players.some(other=>other.t===i));
  sheet(p?'Edit player':'Add player',`<label>Player name<input id="name" maxlength="22" value="${esc(p?.name||tokens[t])}" autocomplete="off"></label><h3>Choose a mover</h3><div class="movers">${tokens.map((name,i)=>`<button aria-label="${name}" data-t="${i}" aria-pressed="${i===t}" ${state.players.some(other=>other!==p&&other.t===i)?'disabled':''}>${token(i)}</button>`).join('')}</div>${!p?`<p>Starts with ${money(state.start)}.</p>`:''}<button class="primary" id="save">${p?'Save changes':'Add player'}</button>`);
  $('#name').onfocus=e=>e.target.select();
  for(const b of box.querySelectorAll('[data-t]'))b.onclick=()=>{
    if($('#name').value===tokens[t])$('#name').value=tokens[b.dataset.t];
    $('[aria-pressed=true]').setAttribute('aria-pressed','false');b.setAttribute('aria-pressed','true');t=+b.dataset.t;
  };
  $('#save').onclick=()=>{
    const name=$('#name').value.trim();
    if(!name||state.players.some(other=>other!==p&&other.name.toLowerCase()===name.toLowerCase()))return error('Enter a unique player name.');
    save(s=>{if(p)Object.assign(s.players.find(a=>a.id===p.id),{name,t});else s.players.push({...player(t,s.start),name})},p?'Player updated':'Player added');
  };
}
function newGame(){
  sheet('New game',`<h3>Here &amp; Now · World Edition</h3><label>Number of players<select id="count">${[2,3,4,5,6].map(n=>`<option ${state.players.length===n?'selected':''}>${n}</option>`).join('')}</select></label>
  <div class="pair"><label>Start ($M)<input inputmode="decimal" id="start" value="${state.start/1e6}"></label><label>Pass GO ($M)<input inputmode="decimal" id="go" value="${state.go/1e6}"></label></div>
  <label class="check"><input type="checkbox" id="keep" checked>Keep names, movers and cards</label><p id="roster"></p>
  <p>Starting a new game replaces the current balances and history. This cannot be undone.</p><button class="primary" id="startGame">Start new game</button>`);
  const hint=()=>$('#roster').textContent=$('#keep').checked?'Keeping '+state.players.slice(0,+$('#count').value).map(p=>p.name).join(', ')+'.':'All card links will be cleared.';
  $('#count').onchange=$('#keep').onchange=hint;hint();
  $('#startGame').onclick=()=>{
    const start=amount($('#start').value,1e6), go=amount($('#go').value,1e6);
    if(!start||!go)return error(amountHint);
    const next=game(+$('#count').value,start,go,$('#keep').checked?state.players:[]);
    screen='bank';save(s=>Object.assign(s,next),'New game started','reset');window.scrollTo(0,0);
  };
}

const amountHint='Enter $10K to $20M in whole dollars.';
function amount(value,factor){
  const raw=value.trim().replace(',','.');
  if(!/^(?:\d+\.?\d*|\.\d+)$/.test(raw))return 0;
  const n=Number(raw)*factor;
  return n>=10000&&n<=20000000&&Math.abs(n-Math.round(n))<1e-7?Math.round(n):0;
}
function transact(kind,p){
  const tx={kind,from:['pay','transfer'].includes(kind)?p?.id:'',to:['receive','go'].includes(kind)?p?.id:'',value:'',factor:1e6,note:''};
  function form(){
    const field=(role,label)=>`<label>${label}</label><div class="inputRow"><select aria-label="${label}" id="${role}"><option value="">${listening?"Tap a card or choose":"Choose player"}</option>${state.players.map(a=>`<option value="${a.id}" ${tx[role]===a.id?'selected':''}>${esc(a.name)} · ${money(a.bal)}</option>`).join('')}</select><button class="scanField" aria-label="Scan ${role} card" id="scan-${role}">${icon('tap')}</button></div>`;
    sheet(ops[kind][1],`${['pay','transfer'].includes(kind)?field('from',kind==='pay'?'From player to Bank':'From'):''}
    ${kind!=='pay'?field('to',kind==='transfer'?'To':'From Bank to player'):''}
    ${kind==='go'?`<div class="salary">${goMark} +${money(state.go)}</div>`:`<label for="amount">Amount</label><div class="inputRow"><input id="amount" inputmode="decimal" maxlength="12" placeholder="0" value="${esc(tx.value)}"><div class="units">${[1000,1e6].map(f=>`<button data-unit="${f}" aria-pressed="${f===tx.factor}">${f===1000?'K':'M'}</button>`).join('')}</div></div>
    <div class="presets">${[100,500,1000,2000].map(n=>`<button data-sum="${n}">${money(n*1000)}</button>`).join('')}</div>
    <details class="reason" ${tx.note?"open":""}><summary>Add a note</summary><label>Reason (optional)<input maxlength="48" id="note" placeholder="${kind==='pay'?'Property, tax, jail':kind==='transfer'?'Rent, sale':'Chance, Community Chest'}" value="${esc(tx.note)}"></label></details>`}
    <p id="preview" aria-live="polite"></p><button class="primary" id="confirm">Confirm</button>`);
    // A card can fill an empty role, but never silently replace a selection.
    tapHandler=c=>{
      const a=cardOwner(c);
      if(!a)return error('Unknown card. Use Cards to link it first.');
      const role=['from','to'].find(k=>$('#'+k)&&!tx[k]);
      if(!role)return showPlayer(a);
      if(a.id===tx.from||a.id===tx.to)return error('Tap a different player’s card.');
      soundFX.play('card');
      tx[role]=a.id;
      $('#'+role).value=a.id;
      update();
    };
    if(kind!=='go'){
      const pad=document.createElement('div');
      pad.className='keypad';
      pad.innerHTML=['1','2','3','4','5','6','7','8','9','.','0','⌫'].map(k=>`<button type="button" data-digit="${k}" aria-label="${k==='⌫'?'Delete digit':k}">${k}</button>`).join('');
      $('.presets').after(pad);
      const input=$('#amount');
      input.inputMode='none';
      input.onfocus=()=>input.select();
      let replaceAmount=false;
      pad.onclick=e=>{
        const k=e.target.dataset.digit;
        if(!k)return;
        soundFX.play('key');
        let value=replaceAmount&&k!=='⌫'?'':input.value;
        if(k==='⌫')value=value.slice(0,-1);
        else if(k==='.')value=value.includes('.')?value:(value||'0')+'.';
        else if(value.length<12)value=(value==='0'?'':value)+k;
        tx.value=input.value=value;
        replaceAmount=false;
        update();
      };
      $('.presets').addEventListener('click',e=>{if(e.target.dataset.sum)replaceAmount=true});
      input.addEventListener('input',()=>{replaceAmount=false});
    }

    const getAmount=()=>kind==='go'?state.go:amount(tx.value,tx.factor);
    function update(){
      const n=getAmount();
      $('#error').textContent='';
      $('#preview').textContent=n?full(n)+' · '+(find(tx.from)?.name||(kind==='transfer'||kind==='pay'?'Player':'Bank'))+' → '+(find(tx.to)?.name||(kind==='pay'?'Bank':'Player')):'K = thousand · M = million · $10K to $20M';
      $('#confirm').textContent='Confirm'+(n?' '+money(n):'');
    }
    for(const role of ['from','to'])if($('#'+role)){
      $('#'+role).onchange=e=>{tx[role]=e.target.value;update()};
      const select=a=>{soundFX.play('card');tx[role]=a.id;form()};
      if(ios)$('#scan-'+role).innerHTML=icon('scan-line');
      $('#scan-'+role).onclick=()=>ios?ios.camera(select,form):readCard(null,select,form);
    }
    if(kind!=='go'){
      $('#amount').oninput=e=>{tx.value=e.target.value;update()};
      $('#note').oninput=e=>tx.note=e.target.value;
      for(const b of box.querySelectorAll('[data-unit]'))b.onclick=()=>{
        soundFX.play('key');
        tx.factor=+b.dataset.unit;
        for(const a of box.querySelectorAll('[data-unit]'))a.setAttribute('aria-pressed',String(a===b));
        update();
      };
      for(const b of box.querySelectorAll('[data-sum]'))b.onclick=()=>{
        const n=+b.dataset.sum, f=n>=1000?1e6:1000;
        $('#amount').value=tx.value=String(n*1000/f);
        $('[data-unit="'+f+'"]').click();
      };
    }
    update();
    $('#confirm').onclick=()=>{
      const n=getAmount(),src=find(tx.from),dest=find(tx.to);
      if((!src&&['pay','transfer'].includes(kind))||(!dest&&kind!=='pay'))return error('Select a player for each field.');
      if(src===dest)return error('Select two different players.');
      if(!n)return error(amountHint);
      if(src&&src.bal<n)return error(src.name+' has only '+full(src.bal)+'. Raise funds before paying.');
      const record={kind,from:tx.from||'',to:tx.to||'',amount:n,note:tx.note.trim(),at:Date.now()};
      postPayment(record);
    };
  }
  form();
}
function apply(s,tx,sign){
  for(const a of s.players){
    if(a.id===tx.from)a.bal-=sign*tx.amount;
    if(a.id===tx.to)a.bal+=sign*tx.amount;
  }
}
function undo(){
 const last=state.log.at(-1);
 if(!last)return;
 sheet('Undo last payment?',`<p>Reverse ${full(last.amount)} from ${who(last.from)} to ${who(last.to)} and remove this entry from history?</p><button class="primary" id="reverse">Undo payment</button>`);
 $('#reverse').onclick=()=>save(s=>apply(s,s.log.pop(),-1),'Payment undone','undo');
}
// Card links contain an opaque ID only. They can select accounts but cannot post payments.
const base=new URL('./',location.href).href;
const cardType=c=>({url:'NFC link',nfc:'NFC card',id:'Reader ID'})[c.split(':')[0]];
const link=c=>base+'#card='+c.slice(4);
function canonical(c){
  if(!c||c.startsWith('url:'))return c;
  const hex=c.slice(c.indexOf(':')+1).toUpperCase().replace(/^0X/,'').replace(/[ :.-]/g,'');
  return /^(?:[0-9A-F]{8}|[0-9A-F]{14}|[0-9A-F]{20})$/.test(hex)?'nfc:'+hex:c;
}
const cardOwner=c=>state.players.find(p=>p.card&&canonical(p.card)===canonical(c));
function card(p){
  sheet('Bank card',`<div class="line">${token(p.t)}<strong class="grow">${esc(p.name)}</strong>${p.card?cardType(p.card):'Unlinked'}</div>
  ${p.card?`<p>Linked · ending in ${esc(p.card.slice(-4))}</p>${p.card.startsWith('url:')?linkInfo(p.card):''}
  <button class="secondary" id="unlink">${icon('unlink',18)} Unlink card</button>`:`<button class="primary" id="pair">${icon('tap')} Scan or enter card ID</button><button class="secondary" id="make">${icon('link-2',18)} Create NFC link</button>
  <p>For iPhone, create a link and write it to a blank NFC tag using an NFC writer app.</p>`}
  <button class="text centered" data-act="help">Card guide</button>`);
  if(ios){
    if(!p.card){
      $('#pair').textContent='Link a reader ID';
      $('#make').remove();
      box.querySelector('p').remove();
    }
    const tools=document.createElement('button');
    tools.className='secondary';tools.textContent='Apple Shortcuts NFC setup';
    tools.onclick=()=>ios.shortcut(p);
    box.querySelector('[data-act="help"]').before(tools);
  }
  if(p.card){
    $('#unlink').onclick=()=>{
      sheet('Unlink card?',`<p>Remove ${esc(p.name)}’s link? The balance will stay the same.</p><button class="primary" id="yes">Unlink</button>`);
      $('#yes').onclick=()=>assign(p,null);
    };
    const copy=$('#copy');
    if(copy)copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(link(p.card));copy.textContent='Copied'}catch{$('#url').select();error('Select and copy this link.')}
    };
  }else{
    if(native){$('#make').remove();box.querySelector('p').remove()}
    $('#pair').onclick=()=>readCard(p,null,()=>card(p));
    if(!native&&!ios)$('#make').onclick=()=>{assign(p,'url:'+uid());if(find(p.id).card)card(find(p.id))};
  }
}
function linkInfo(c){
 return `<p>Write this URL as a website record on a blank NFC tag. Tap the tag and open the notification in this same browser on the banker’s phone.</p><input readonly aria-label="Card link" id="url" value="${esc(link(c))}"><button id="copy" class="primary">${icon('copy',18)} Copy link</button>`;
}
function assign(p,c){
 if(c&&cardOwner(c))return error('Already linked to '+cardOwner(c).name+'. Unlink that card first.');
 save(s=>s.players.find(a=>a.id===p.id).card=c,c?'Card linked to '+p.name:'Card unlinked',c?'link':'undo');
}
function fromTag(event){
  for(const r of event.message?.records||[]){
    if(r.recordType==='url'){
      const url=new TextDecoder().decode(r.data);
      if(url.startsWith(base+'#card=')&&/^[a-f0-9-]{36}$/.test(url.slice(-36))&&url===base+'#card='+url.slice(-36))return 'url:'+url.slice(-36);
    }
  }
  return event.serialNumber?'nfc:'+event.serialNumber.toUpperCase().replace(/[:-]/g,''):null;
}
// A single foreground listener survives sheet changes. Each sheet may
// consume a tap for pairing or a pending payment without restarting NFC.
const session=uid();
let tapHandler=null, listening=false, readerMessage='', previousRead='', readTime=0;
const webNfc='NDEFReader' in window;
function setReader(enabled,message=''){
  listening=enabled;
  readerMessage=message;
  const badge=$('#availability');
  if(badge&&ios){
    badge.dataset.act='camera';
    badge.querySelector('span').innerHTML=icon('scan-line',29);
    badge.querySelector('b').textContent='Scan player QR';
    badge.querySelector('small').textContent='Get player codes in Cards';
    return;
  }
  if(badge){
    badge.classList.toggle('live',enabled);
    badge.querySelector('b').textContent=enabled?'Tap a card':webNfc?'Enable NFC':native?'Check NFC':'Card ID';
    badge.querySelector('small').textContent=enabled?'Ready for the next player':message|| (webNfc?'Allow NFC to start':'Enter a player’s card ID');
  }
  if($('#status')&&!$('#status').dataset.busy)$('#status').textContent=enabled?'Tap a card':message||'Enter a card ID';
}
window.readerStatus=enabled=>setReader(enabled,enabled?'':'Enable NFC on your phone');
window.bankerTap=(stamp,hex)=>{
  if(stamp===session)routeCard(hex?'nfc:'+hex:null);
};
function startReader(){
  if(native){
    const msg=native.start(session);
    setReader(msg==='Ready to scan',msg);
    return;
  }
  if(!webNfc||reader)return;
  const ctrl=reader=new AbortController();
  (async()=>{
    try{
      const device=new NDEFReader();
      device.onreading=e=>{
        if(ctrl.signal.aborted)return;
        const id=fromTag(e),now=Date.now();
        if(id===previousRead&&now-readTime<650)return;
        previousRead=id;readTime=now;
        routeCard(id);
      };
      device.onreadingerror=()=>{if(!ctrl.signal.aborted)error('This browser needs NDEF. Use Banker NFC for ISO-DEP cards.')};
      await device.scan({signal:ctrl.signal});
      if(!ctrl.signal.aborted)setReader(true);
    }catch(e){
      if(reader===ctrl){
        reader=null;
        setReader(false,e.name==='NotAllowedError'?'Allow NFC in Chrome':'Check NFC settings');
      }
    }
  })();
}
function routeCard(value){
  if(document.hidden||sync())return;
  const c=canonical(value);
  if(!c)return error('No readable card ID. Lift the card and try again.');
  if(tapHandler)return tapHandler(c);
  const p=cardOwner(c);
  if(!p){
    if(box.open&&!$('.profile'))return error('This card is unlinked. Use Cards to pair it.');
    return offerLink(c);
  }
  showPlayer(p);
}
function offerLink(c){
  soundFX.play('card');
  const available=state.players.filter(p=>!p.card);
  sheet('New card',`<p>${available.length?'Choose a player, then tap the same card again to link it.':'All players have cards. Unlink a card or add a player first.'}</p><div class="panel">${available.map(p=>linkButton('choose',token(p.t)+' '+esc(p.name),p.id,'tap')).join('')}</div>`);
  for(const b of box.querySelectorAll('[data-act=choose]')){
    b.removeAttribute('data-act');
    b.onclick=()=>readCard(find(b.dataset.id),null,closeBox,c);
  }
}
function readCard(target,onRead=showPlayer,back=closeBox,first=null){
  const nfc=!!native||webNfc;
  sheet(target?'Link to '+esc(target.name):'Scan card',`<div class="reader">${icon('tap',52)}<strong id="status">${listening?'Tap a card':nfc?'Starting NFC…':'Use a reader or type the ID'}</strong></div>
  <p>${native?'Hold an NFC-A card against the back of the phone. Only the card ID is read.':webNfc?'Use a compatible NDEF tag. For ISO-DEP cards use Banker NFC on Android.':'Use a keyboard-style reader or enter the linked card ID.'}</p>
  <label>RFID reader or manual ID<input id="code" placeholder="Card ID" maxlength="96" autocomplete="off" autocapitalize="off"></label><button class="primary" id="use">${target?'Link card':'Find player'}</button>
  <button class="text centered" id="back">Cancel</button>`);
  $('#back').onclick=back;
  const accept=c=>{
    if(target)return assign(target,c);
    const p=cardOwner(c);
    if(!p)return error('Unknown card. Open Cards to link it to a player.');
    onRead(p);
  };
  $('#use').onclick=()=>{
    const value=$('#code').value.trim().toUpperCase();
    if(!value)return error('Scan or enter a card ID first.');
    accept(canonical('id:'+value));
  };
  $('#code').onkeydown=e=>{if(e.key==='Enter'){$('#use').click();e.preventDefault()}};
  function repeat(){
    $('#status').dataset.busy='1';
    $('#status').textContent='Lift the card, then tap it again';
  }
  if(first)repeat();
  tapHandler=c=>{
    if(target&&(native||first)&&!cardOwner(c)){
      if(!first){soundFX.play('card');first=c;repeat();return}
      if(first!==c){
        first=null;$('#status').textContent='Try the same card twice';
        return error('Card IDs differed. Cards that change ID cannot be linked reliably.');
      }
    }
    accept(c);
  };
  previousRead='';
  if(!listening&&nfc)startReader();
  if(!nfc&&matchMedia('(pointer:fine)').matches)$('#code').focus();
}

function importCards(){
  sheet('Pair cards',`<p>Paste a private setup link or a comma-separated list of card serial numbers in player order.</p><input aria-label="Card list" id="list" autocomplete="off" placeholder="Paste link or serial numbers"><button id="review" class="primary">Review cards</button>`);
  $('#review').onclick=()=>{
    const val=$('#list').value.trim();
    openTag(val.includes('#pair=')?'#pair='+val.split('#pair=').pop():'#pair='+val.replace(/[ :\-]/g,'').replace(/,/g,'.'));
  };
}
function openTag(input){
 const hash=typeof input==='string'?input:location.hash;
 if(ios&&hash.startsWith('#player=')){
   const player=find(hash.slice(8));
   window.history.replaceState(null,'',location.pathname);
   if(player)showPlayer(player);
   else toast('Player unavailable. Open this link in the Safari game that created it.');
   return;
 }
 if(hash.startsWith('#pair=')){
   const ids=hash.slice(6).toUpperCase().split('.');
   if(typeof input!=='string')window.history.replaceState(null,'',location.pathname);
   if(ids.length>6||new Set(ids).size!==ids.length||!ids.every(id=>/^(?:[A-F0-9]{8}|[A-F0-9]{14}|[A-F0-9]{20})$/.test(id)))return error('Enter up to six unique card IDs of 4, 7 or 10 bytes.');
   if(state.players.slice(0,ids.length).some((p,i)=>p.card&&canonical(p.card)!=='nfc:'+ids[i])||ids.some((v,i)=>cardOwner('nfc:'+v)&&cardOwner('nfc:'+v)!==state.players[i]))return error('Existing links protected. Unlink those players first.');
   const roster=state.players.slice();
   while(roster.length<ids.length){
     const t=tokens.findIndex((_,i)=>!roster.some(a=>a.t===i));
     roster.push(player(t,state.start));
   }
   sheet('Pair cards?',`<p>${roster.length>state.players.length?'New players start at '+money(state.start)+'. ':''}Review the player order. This saves card IDs on this device. It does not change balances or write to cards.</p><div class="panel">${ids.map((v,i)=>`<div class="line">${token(roster[i].t)}<b class="grow">${esc(roster[i].name)}</b>…${v.slice(-4)}</div>`).join('')}</div><button class="primary" id="pairList">Pair ${ids.length} cards</button>`);
   $('#pairList').onclick=()=>{screen='cards';save(s=>{s.players=JSON.parse(JSON.stringify(roster));ids.forEach((v,i)=>s.players[i].card='nfc:'+v)},'Cards paired','link')};
   return;
 }
 if(!location.hash.startsWith('#card='))return;
 const c='url:'+location.hash.slice(6);
 window.history.replaceState(null,'',location.pathname);
 if(cardOwner(c))routeCard(c);else toast('Card not linked in this browser.');
}
window.addEventListener('hashchange',openTag);
function help(){
 if(ios)return ios.help();
 sheet('Card guide',`<h3>Android reader app</h3><p>For ISO-DEP and MIFARE Classic cards with NFC-A, use the offline Android edition. Tap a card while the app is open to bring up the player. During a transfer, tap the recipient’s card. To link a new card, choose a player and tap again. If the ID changes each time, use a stable tag or a fixed manual code. Browser and installed Android edition save separate games.</p><h3>Android browser</h3><p>Enable NFC and open this app in Chrome. In Cards, choose a player and scan a dedicated NDEF tag with a stable serial number. Enable NFC once to keep listening while the app is visible. Direct scans don’t write to the tag.</p><h3>iPhone</h3><p>Keep the game in Safari. In Cards, choose a player and create a link. Use an NFC writer app to write that URL to a blank tag. Tap the tag and open the notification in the same browser. Home Screen apps may have separate storage.</p><h3>External RFID reader</h3><p>Use a keyboard-style USB or Bluetooth reader. Focus Card ID and scan, or enter a unique code manually. Use the same input method each time.</p><p>Use game tags only. IDs and links identify players and can be copied. They do not authenticate payments. Original game cards may lack NFC.</p>`);
}
function offlineText(){return ready?'Ready for offline play':'Offline files not ready · connect to finish'}
if(native)ready=true;
else if('serviceWorker' in navigator){
 navigator.serviceWorker.register(new URL('sw.js',document.baseURI),{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>{
  ready=true;if($('#offline'))$('#offline').textContent=offlineText();
 }).catch(()=>toast('Offline setup failed. Reconnect and reload.'));
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e});
function install(){
 if(ios)return ios.install();
 if(promptEvent){promptEvent.prompt();promptEvent=null;return}
 sheet('Install app',`<p>${matchMedia('(display-mode: standalone)').matches?'Already running as a standalone app.':'In Android Chrome, open the ⋮ menu and choose Add to Home screen, then Install. In Safari, use Share → Add to Home Screen.'}</p><p>Wait for “Ready for offline play” in Settings before disconnecting.</p>`);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;
 const {act,id}=b.dataset,p=find(id);
 if(['bank','cards','history','settings'].includes(act)){closeBox();screen=act;render();window.scrollTo(0,0)}
 else if(act==='go'&&p)postPayment({kind:'go',from:'',to:p.id,amount:state.go,note:'',at:Date.now()});
 else if(ops[act])transact(act,p);
 else ({camera:()=>ios?.camera(),printQR:()=>ios?.labels(),close:closeBox,add:()=>editPlayer(),edit:()=>editPlayer(p),player:()=>showPlayer(p),new:newGame,undo,card:()=>card(p),scan:()=>readCard(),help,install,importCards})[act]?.();
});
if(native)document.querySelector('.new').title='Offline Android edition';
render();
ios?.setup();
if(native)startReader();
else if(webNfc&&navigator.permissions){
  navigator.permissions.query({name:'nfc'}).then(permission=>{
    if(permission.state==='granted')startReader();
  }).catch(()=>{});
}
openTag();
