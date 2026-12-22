// Only the iPhone entry point loads this module and the two QR codecs.
const phone={
  installed:window.navigator.standalone===true||matchMedia('(display-mode: standalone)').matches,
  stopCamera:null,
  setup(){
    if(!this.installed){
      const banner=document.createElement('button');
      banner.className='iosInstall';
      banner.dataset.act='install';
      banner.innerHTML=`<img src="assets/banker-180.png" width="40" height="40" alt=""><span><b>Get Banker on iPhone</b><small>Install for offline play</small></span>${icon('chevron-right',20)}`;
      document.querySelector('header').after(banner);
    }
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&this.stopCamera)closeBox();
    });
    window.addEventListener('pagehide',()=>{if(this.stopCamera)closeBox()});
  },
  install(){
    sheet('Banker for iPhone',`<div class="phoneIcon"><img src="assets/banker-180.png" alt="" width="82" height="82"><b>Banker</b></div>
    ${this.installed?'<p>Banker is installed on this iPhone.</p>':`<ol class="steps"><li>Open this page in <b>Safari</b>.</li><li>Tap <b>Share</b>, then <b>Add to Home Screen</b>. Share may be under the ••• menu.</li><li>Turn on <b>Open as Web App</b> if available and tap <b>Add</b>.</li></ol>`}
    <p>Launch Banker from the Home Screen while online. Wait for “Ready for offline play” in Settings before disconnecting.</p>
    <p>Start the game in the installed app. Safari and Home Screen games can be stored separately.</p>
    <button class="primary" data-act="close">Done</button>`);
  },
  cardTools(){
    return `<button class="primary" data-act="camera">${icon('scan-line')} Scan player QR</button>
      <button class="secondary" data-act="printQR">${icon('credit-card')} Show player QR cards</button>
      <button class="secondary" data-act="scan">${icon('tap')} Enter reader ID</button>
      <button class="text centered" data-act="help">NFC with Apple Shortcuts</button>`;
  },
  instructions(){
    return `<p>The Home Screen app uses the camera or a connected reader. For NFC, play in Safari and use a compatible tag recognized by Shortcuts.</p>
      <ol class="steps"><li>In Safari, go to <b>Cards</b>, select the player and copy their shortcut link.</li>
      <li>In Apple Shortcuts, open <b>Automation</b> and add an <b>NFC</b> trigger. Scan and name that player’s tag.</li>
      <li>Choose <b>Run Immediately</b> if available. Add <b>Open URLs</b>, paste the link and save.</li>
      <li>Tap the tag and check that the link opens in the same Safari profile as the game.</li></ol>
      <p>Repeat for each player. Shortcuts pairs the tag without writing to it. If iOS can’t recognize the tag, use its player QR instead.</p>`;
  },
  help(){sheet('iPhone cards',this.instructions())},
  shortcut(p){
    const url=base+'#player='+encodeURIComponent(p.id);
    sheet('Apple Shortcuts',`<div class="line">${token(p.t)}<strong class="grow">${esc(p.name)}</strong></div>
      <input readonly aria-label="Player shortcut" id="shortcutUrl" value="${esc(url)}">
      <button class="primary" id="copyShortcut">${icon('copy')} Copy player link</button>${this.instructions()}`);
    $('#copyShortcut').onclick=async()=>{
      try{await navigator.clipboard.writeText(url);if($('#copyShortcut'))$('#copyShortcut').textContent='Copied'}
      catch{$('#shortcutUrl')?.select();error('Select and copy the player link.')}
    };
  },
  labels(){
    sheet('Player QR cards',`<p class="noPrint">Print or screenshot these cards. Scan them with this game on this device. Each code identifies one player and contains no balance or card serial number.</p>
    <div class="qrSheet">${state.players.map(p=>{
      const qr=bankerQR.encode(0,'M');
      qr.addData('BANKER/1/'+p.id);qr.make();
      return `<div style="--stripe:${colors[p.t]}">${qr.createSvgTag({cellSize:6,margin:24,scalable:true})}<b>${esc(p.name)}</b></div>`;
    }).join('')}</div>
    <button class="primary noPrint" id="printCards">Print cards</button>`);
    $('#printCards').onclick=()=>window.print();
  },
  async camera(onRead=showPlayer,back=closeBox){
    sheet('Scan player QR',`<div class="camera"><video muted autoplay playsinline></video></div>
      <p role="status" id="aim">Allow camera access and center the card in the frame.</p>
      <button class="secondary" id="cancelCamera">Cancel</button>`);
    const video=$('.camera video'),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
    let active=true,stream,timer;
    const stop=()=>{
      active=false;
      clearTimeout(timer);
      stream?.getTracks().forEach(track=>track.stop());
      video.srcObject=null;
      if(this.stopCamera===stop)this.stopCamera=null;
    };
    this.stopCamera=stop;
    $('#cancelCamera').onclick=()=>{stop();back()};
    const tick=()=>{
      if(!active)return;
      if(video.readyState>=2&&video.videoWidth){
        const side=Math.min(video.videoWidth,video.videoHeight);
        canvas.width=canvas.height=Math.min(560,side);
        ctx.drawImage(video,(video.videoWidth-side)/2,(video.videoHeight-side)/2,side,side,0,0,canvas.width,canvas.height);
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
        const code=bankerQR.decode(pixels.data,pixels.width,pixels.height,{inversionAttempts:'dontInvert'});
        if(code){
          const p=code.data.startsWith('BANKER/1/')&&find(code.data.slice(9));
          if(p){stop();onRead(p);return}
          $('#aim').textContent='This code is outside the current game. Try a player QR from Cards.';
        }
      }
      timer=setTimeout(tick,160);
    };
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
      if(!active){stop();return}
      video.srcObject=stream;await video.play();
      if(!active)return;
      $('#aim').textContent='Hold a player QR inside the frame.';
      tick();
    }catch{
      if(!active)return;
      stop();
      $('.camera').hidden=true;
      $('#aim').textContent='Camera unavailable. Allow camera access in iPhone settings, or select a player by name.';
    }
  }
};
