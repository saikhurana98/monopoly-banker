'use strict';
const soundFX=(()=>{
  const nativeAudio=typeof window.BankerReader?.sound==='function';
  const labels={card:'Card read',key:'Keypad',link:'Card linked',receive:'Receive',pay:'Pay Bank',transfer:'Transfer',go:'Pass GO',undo:'Undo',error:'Error',reset:'New game'};
  const prefKey='monopoly-banker:volume';
  let level=50,ctx,clips={},lastKey;
  try{
    const value=localStorage.getItem(prefKey);
    if(value!==null && /^\d{1,3}$/.test(value))level=Math.min(100,+value);
  }catch{}
  function warmup(){
    if(nativeAudio||!window.AudioContext)return;
    try{
      if(!ctx){
        ctx=new AudioContext();
        for(const id of Object.keys(labels)){
          clips[id]=fetch('assets/'+id+'.wav').then(r=>r.arrayBuffer())
            .then(data=>ctx.decodeAudioData(data)).catch(()=>null);
        }
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    }catch{}
  }
  for(const event of ['pointerdown','keydown','click'])document.addEventListener(event,warmup,{capture:true});
  function play(id){
    if(!level||!labels[id]||document.hidden)return;
    if(nativeAudio){
      try{window.BankerReader.sound(id,level)}catch{}
      return;
    }
    warmup();
    if(!clips[id])return;
    const started=performance.now();
    clips[id].then(buffer=>{
      if(!buffer||ctx.state!=='running'||document.hidden||!level||performance.now()-started>380)return;
      const source=ctx.createBufferSource(),volume=ctx.createGain();
      source.buffer=buffer;
      volume.gain.value=level/100;
      source.connect(volume).connect(ctx.destination);
      if(id==='key'){lastKey?.stop();lastKey=source}
      source.start();
    }).catch(()=>{});
  }
  function prefs(){
    return `<h3>Banker sounds</h3><div class="panel audioPanel">
    <div class="soundLevel"><button id="mute" aria-label="Toggle sound">${level?'Mute':'Unmute'}</button>
    <input id="volume" aria-label="Sound volume" type="range" min="0" max="100" step="5" value="${level}"><output id="level">${level}%</output></div>
    <details><summary>Preview sounds</summary><div class="clips">${Object.entries(labels).map(([id,label])=>`<button data-sound="${id}"><span aria-hidden="true">▶</span> ${label}</button>`).join('')}</div></details></div>`;
  }
  function set(value){
    level=value;
    try{localStorage.setItem(prefKey,String(level))}catch{}
    document.querySelector('#volume').value=level;
    document.querySelector('#level').textContent=level+'%';
    document.querySelector('#mute').textContent=level?'Mute':'Unmute';
  }
  function bind(){
    const slider=document.querySelector('#volume');
    if(!slider)return;
    let before=level||50;
    slider.oninput=()=>set(+slider.value);
    slider.onchange=()=>play('card');
    document.querySelector('#mute').onclick=()=>{
      if(level)before=level;
      set(level?0:before);
      play('card');
    };
    for(const button of document.querySelectorAll('[data-sound]'))button.onclick=()=>{
      if(!level)return toast('Unmute to preview the sounds.');
      play(button.dataset.sound);
    };
  }
  return {play,prefs,bind};
})();
