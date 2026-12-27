'use strict';
const W=window.wedding,$=q=>document.querySelector(q),list=q=>Array.from(document.querySelectorAll(q));
const {min,max,abs,sin,cos,PI}=Math,clamp=(v,a=0,b=1)=>min(max(v,a),b),mix=(x,y,k)=>x+(y-x)*k;
const ease=k=>k*k*(3-2*k),s=(a,b,n)=>ease(clamp((n-a)/(b-a)));
const ids=Object.fromEntries(list('[id]').map(el=>[el.id,el])),E=ids;
const duo=W.names.join(' & '),firstEvent=3,boothScene=firstEvent+W.events.length,last=boothScene+1;
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const txt=(el,v)=>el.textContent=v;
document.title=duo+' — '+W.dates;
list('[data-w]').forEach(el=>txt(el,W[el.dataset.w]));
list('[data-i]').forEach(el=>txt(el,W.initials[+el.dataset.i]));
list('[data-name]').forEach(el=>txt(el,W.names[+el.dataset.name].toUpperCase()));
E.title.setAttribute('aria-label',duo);
txt(E.deadline,duo+'  ·  '+W.dates);
function addText(parent,tag,value){
 const el=document.createElement(tag);txt(el,value);parent.append(el);return el
}
W.note.message.forEach(line=>addText(E.noteBody,'p',line));
txt(E.signOff,W.note.signOff);
txt(E.welcome,W.note.welcome);
function palette(event){
 txt(E.wearTitle,event.tab);txt(E.paletteTitle,event.theme);txt(E.styleTip,event.tip);
 E.palette.replaceChildren();
 for(const [name,tint] of event.colours){
  const swatch=addText(E.palette,'div',name);swatch.style.setProperty('--shade',tint)
 }
}
list('[data-map]').forEach(link=>link.href=W.map);
const indiaTime=t=>new Date(t.slice(0,4)+'-'+t.slice(4,6)+'-'+t.slice(6,11)+':'+t.slice(11,13)+':'+t.slice(13,15)+'+05:30');
const icsTime=t=>indiaTime(t).toISOString().replace(/[-:]/g,'').replace('.000','');
const epoch=indiaTime(W.events[0].start);
const eventLine=e=>e.baraat
 ?'Join the baraat at '+eventWhen({start:e.baraat}).hour+'. Pheras begin at '+eventWhen(e).hour+'.'
 :e.line;
function clock(){
 const a=max(0,Math.ceil((epoch-Date.now())/60000));
 txt(E.count,a?Math.floor(a/1440)+' days  ·  '+Math.floor(a/60)%24+' hrs  ·  '+a%60+' min':duo)
}
clock();setInterval(clock,30000);
// The local track begins at 0:13 of the original. No seek or playback delay is needed.
const audio=E.soundtrack;
audio.volume=.82;
const firstPlay=new AbortController();
const listen={capture:true,passive:true,signal:firstPlay.signal};
function soundUI(){
 const active=!audio.paused;
 document.body.classList.toggle('playing',active);txt(E.state,active?'Sound on':'Sound off');
 E.record.setAttribute('aria-label',(active?'Pause':'Play')+' Jalsa');
 E.sound.setAttribute('aria-label',active?'Mute music':'Play music');E.sound.setAttribute('aria-pressed',String(active))
}
function stopRetries(){
 firstPlay.abort();
 // An explicit pause must survive later gestures and tab changes.
 audio.autoplay=false
}
function trySound(e){
 if(document.hidden||!audio.paused||e?.target?.closest?.('#sound,#record'))return;
 if(e?.type==='scroll'&&!navigator.userActivation?.isActive)return;
 audio.play().catch(soundUI)
}
audio.addEventListener('playing',()=>{stopRetries();soundUI()});
audio.addEventListener('pause',soundUI);
audio.addEventListener('error',soundUI);
for(const type of ['pointerdown','pointerup','touchend','click','keydown','scroll','visibilitychange']){
 document.addEventListener(type,trySound,listen)
}
window.addEventListener('pageshow',trySound,listen);
E.sound.onclick=E.record.onclick=()=>{
 stopRetries();
 if(audio.paused)audio.play().catch(soundUI);else audio.pause()
};
soundUI();
if(!audio.paused&&audio.readyState>=3)stopRetries();
else trySound();
const scheduler=(events)=>{
 const clean=v=>v.replace(/([\\,;])/g,'\\$1').replace(/\n/g,'\\n');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//After Hours//Utkarsh & Nishi//EN','CALSCALE:GREGORIAN'];
 for(const e of events){
  lines.push('BEGIN:VEVENT','UID:'+e.start+duo.replace(/\W/g,'')+'@after-hours.invite','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,''),
   'DTSTART:'+icsTime(e.start),'SUMMARY:'+clean(duo+' · '+e.name),
   'LOCATION:'+clean([W.venue,W.address].join(', ')),'DESCRIPTION:'+clean(eventLine(e)+(e.baraat?' All times IST.':'')+'\n'+e.theme+'\n'+W.map),'URL:'+W.map,'END:VEVENT')
 }
 lines.push('END:VCALENDAR','');
 const encoder=new TextEncoder();
 const data=lines.map(line=>{let size=0,out='';for(const char of line){let n=encoder.encode(char).length;if(size+n>73){out+='\r\n ';size=1}size+=n;out+=char}return out}).join('\r\n');
 return URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}))
};

const tabs=[],walls=[],checks=[],events=[];
// Show the same local event time in Ambala even for guests viewing from Canada.
const displayDate = new Intl.DateTimeFormat('en-GB',{
 timeZone:'Asia/Kolkata',weekday:'long',year:'numeric',month:'long',day:'2-digit',hour:'numeric',minute:'2-digit',hour12:true
});
function eventWhen(event){
 const start=indiaTime(event.start);
 const parts=Object.fromEntries(displayDate.formatToParts(start).map(part=>[part.type,part.value]));
 const hour=Number(parts.hour)+(parts.minute==='00'?'':':'+parts.minute)+' '+parts.dayPeriod.toUpperCase();
 return {iso:start.toISOString(),day:parts.day,weekday:parts.weekday,month:parts.month+' '+parts.year,hour}
}
const schedule=W.events.map(eventWhen);
E.calendar.href=scheduler(W.events);
let chosen=-1;
function showTrack(i){
 if(chosen===i)return;chosen=i;
 tabs.forEach((btn,j)=>{if(i===j)btn.setAttribute('aria-current','step');else btn.removeAttribute('aria-current')});
 const e=W.events[i],when=schedule[i];
 walls.forEach((el,n)=>el.setAttribute('aria-hidden',String(i!==n)));
 E.stamp.dateTime=when.iso;
 E.stamp.setAttribute('aria-label',when.weekday+', '+when.day+' '+when.month+' at '+when.hour+' India Standard Time');
 txt(E.eventDate,when.weekday+', '+Number(when.day)+' '+when.month.split(' ')[0]);
 txt(E.eventTime,when.hour);
 txt(E.event,e.name);E.track.dataset.title=e.tab;
 txt(E.eventLine,eventLine(e));palette(e);
 E.single.setAttribute('aria-label','Add '+e.tab+' to calendar');
 E.single.href=events[i];E.single.download='Utkarsh-Nishi-'+e.tab+'.ics';
}
W.events.forEach((e,i)=>{
 const btn=document.createElement('button');txt(btn,e.tab);btn.title=e.tab;btn.setAttribute('aria-label',e.name);E.setlist.append(btn);tabs.push(btn);btn.onclick=()=>go(firstEvent+i);
 const layer=E.walls.querySelector('[data-scene="'+e.photo+'"]');
 layer.stage=layer.querySelector('.frame');
 layer.setAttribute('aria-hidden',String(i!==0));
 walls.push(layer);events.push(scheduler([e]));
 const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.name='slots';input.checked=true;input.value=e.name;
 label.append(input,document.createTextNode(e.name));E.parties.append(label);checks.push(input);
});
showTrack(0);
let modal=false;
function openSheet(id){
 if($('dialog[open]'))$('dialog[open]').close();
 const d=E[id];modal=true;
 document.documentElement.style.overflow='hidden';d.showModal();d.scrollTop=0;
 if(id==='studio'){
  loadScene(boothScene);
  if(!stripReady)drawStrip()
 }
}
list('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom)d.close()}});
 d.onclose=()=>{if(!$('dialog[open]')){modal=false;document.documentElement.style.overflow='';resize()}}
});
list('[data-for]').forEach(b=>b.onclick=()=>openSheet(b.dataset.for));
list('[data-go]').forEach(b=>b.onclick=()=>go(+b.dataset.go));
const F=E.reply;
function validate(){
 const yes=F.elements.joining.value==='yes';E.coming.hidden=!yes;
 E.coming.querySelectorAll('input').forEach(el=>el.disabled=!yes);
 checks[0].setCustomValidity(yes&&!checks.some(el=>el.checked)?'Please choose at least one event.':'')
}
F.onchange=validate;
F.elements.person.oninput=()=>F.elements.person.setCustomValidity('');
F.onsubmit=ev=>{
 ev.preventDefault();validate();
 const form=new FormData(F),name=form.get('person').trim(),n=+form.get('number'),song=form.get('song')?.trim();
 if(!name){F.elements.person.setCustomValidity('Please tell us your name.');F.reportValidity();return}
 const msg='Hi '+duo+'!\n\n'+(form.get('joining')==='yes'?'Count '+(n===1?'me':'us')+' in for '+form.getAll('slots').join(', ')+'.\nParty size: '+n+'.'+(song?'\nFor the DJ: '+song:''):'I won’t be able to make it. Sending you both lots of love!')+'\n\n'+name;
 txt(E.draft,msg);txt(E.hint,W.whatsapp?'Send in WhatsApp to confirm.':'Choose the couple’s contact in WhatsApp to send your reply.');
 E.wa.href='https://wa.me/'+W.whatsapp.replace(/\D/g,'')+'?text='+encodeURIComponent(msg);F.hidden=true;E.review.hidden=false;E.rsvp.scrollTop=0
};
E.edit.onclick=()=>{E.review.hidden=true;F.hidden=false;F.elements.person.focus()};
// Share the same tonal curve between the four display photos and B&W prints.
const boothTones=[0,10,20,33,47,65,86,109,132,154,175,194,211,225,237,247,255];
const boothTable=boothTones.map(v=>v/255).join(' ');
for(const channel of E.boothCurve.firstElementChild.children){
 channel.setAttribute('tableValues',boothTable)
}
const printTones=Uint8ClampedArray.from({length:256},(_,v)=>{
 const x=v*(boothTones.length-1)/255;
 const i=Math.floor(x);
 return mix(boothTones[i],boothTones[Math.ceil(x)],x-i)
});
const pics=[];
W.photos.forEach((photo,i)=>{
 const image=new Image();image.decoding='async';image.dataset.src='media/'+photo.file+'.webp';image.alt=photo.alt;
 const b=document.createElement('div');b.className='boothFrame';
 b.style.filter='url(#boothCurve)';
 image.style.width=(100/photo.scale)+'%';image.style.transform='translate('+(-100*photo.x)+'%,'+(-100*photo.y)+'%)';
 pics.push(image);b.append(image);(i<2?E.stripA:E.stripB).append(b)
});
for(const [frame,t] of [[E.stripA,W.initials.join(' & ')],[E.stripB,W.shortDate]]){
 const cap=document.createElement('figcaption');txt(cap,t);frame.append(cap)
}
let personal=[],job=0,download,rendered=0,stripReady=false;
// Let taps and rendering run between crops without waiting for a display refresh.
const yieldPhotoWork=()=>window.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));
// Convert only the photos, leaving the white paper and typography untouched.
// This works on phones without support for CanvasRenderingContext2D.filter.
function developBW(ctx,x,y,size){
 const frame=ctx.getImageData(x,y,size,size);
 const data=frame.data;
 for(let i=0;i<data.length;i+=4){
  const grey=Math.round((2126*data[i]+7152*data[i+1]+722*data[i+2])/10000);
  data[i]=data[i+1]=data[i+2]=printTones[grey]
 }
 ctx.putImageData(frame,x,y)
}
async function drawStrip(){
 const token=++rendered;
 const isCustom=personal.length>0;
 const images=isCustom?personal:pics.slice(0,3);
 const inColour=isCustom&&E.stripColour.checked;
 stripReady=false;
 E.stripTone.hidden=!isCustom;
 E.download.hidden=true;
 if(!isCustom)await Promise.all(images.map(img=>img.decode().catch(()=>{})));
 await document.fonts.ready;
 if(token!==rendered)return;
 // Only the non-downloadable sample is smaller. All guest exports remain 900 × 2880.
 const paper=E.print,scale=isCustom?1:.5;
 paper.width=900*scale;paper.height=2880*scale;
 const p=paper.getContext('2d',{willReadFrequently:true});
 p.scale(scale,scale);
 let convertPhotos=!inColour;
 paper.style.filter='none';
 p.fillStyle='#fafafa';p.fillRect(0,0,900,2880);
 for(let i=0;i<3;i++){
  if(i&&isCustom){await yieldPhotoWork();if(token!==rendered)return}
  const img=images[i%images.length],y=Math.round((48+i*837)*scale)/scale;
  if(isCustom)p.drawImage(img,48,y,804,804);
  else{
   if(!img.naturalWidth)continue;
   const crop=W.photos[i],side=min(img.naturalWidth*crop.scale,img.naturalHeight);
   const left=clamp(img.naturalWidth*crop.x-side/2,0,img.naturalWidth-side);
   const top=clamp(img.naturalHeight*crop.y-side/2,0,img.naturalHeight-side);
   p.drawImage(img,left,top,side,side,48,y,804,804)
  }
  if(convertPhotos){
   try{developBW(p,48*scale,y*scale,804*scale)}catch(error){
    // Browsers may block pixel access to neighbouring files in file:// previews.
    if(error.name!=='SecurityError'||isCustom)throw error;
    convertPhotos=false;
    paper.style.filter='grayscale(1) url(#boothCurve)';
   }
  }
 }
 p.fillStyle='#141414';p.textAlign='center';p.font='146px Poster';p.fillText(duo.toUpperCase(),450,2675,790);
 p.font='62px Love';p.fillText(W.shortDate+'    /    '+W.city.split(',')[0],450,2797,790);
 paper.setAttribute('aria-label',inColour?'Your colour photo strip preview':'Your black-and-white photo strip preview');
 stripReady=isCustom||images.every(img=>img.naturalWidth);
 if(!isCustom)return;
 paper.toBlob(blob=>{if(token!==rendered||!blob)return;if(download)URL.revokeObjectURL(download);download=URL.createObjectURL(blob);E.download.href=download;E.download.hidden=false},'image/jpeg',.96);
}
E.upload.onclick=()=>E.photos.click();
E.stripTone.onchange=drawStrip;
// Retain only the centre crop used in the strip. Release each camera original
// before decoding the next one, even if the picker returns an unsupported file.
async function stripPhoto(file){
 const img=new Image(),url=URL.createObjectURL(file);
 img.decoding='async';img.src=url;
 try{
  await img.decode();
  const side=min(img.naturalWidth,img.naturalHeight);
  if(!side)return null;
  const tile=document.createElement('canvas');
  tile.width=tile.height=804;
  const c=tile.getContext('2d');
  c.imageSmoothingQuality='high';
  c.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,804,804);
  return tile
 }finally{img.removeAttribute('src');URL.revokeObjectURL(url)}
}
E.photos.onchange=async()=>{
 const files=Array.from(E.photos.files).slice(0,3);if(!files.length)return;
 E.photos.value='';const serial=++job;txt(E.labNote,'Developing…');const result=[];
 for(const f of files){
  const tile=await stripPhoto(f).catch(()=>null);
  if(serial!==job)return;
  if(tile)result.push(tile);
  await yieldPhotoWork()
 }
 if(serial!==job)return;
 if(!result.length){txt(E.labNote,'Try a JPEG, PNG or WebP photo.');return}
 personal=result;
 txt(E.labNote,personal.length===3?'':'The strip repeats your selection. Choose 3 photos for 3 different frames.');
 txt(E.upload,'Choose again');await drawStrip()
};

// Viewport-sized shots share one scroll axis. Positions remain reversible.
let w,h,unit,mobile,active=-1,p=0,tx=0,ty=0,dx=0,dy=0,clockTime=0,prev=0,dirty=true,frame=0;
// Measure only active movement. A background tab or a stationary finger
// should never count as a slow frame.
let movingAt=0,slowFrames=0,lightEffects=false;
function checkMotion(now){
 if(lightEffects||reduced||!phoneLayout.matches)return;
 const gap=now-movingAt;
 if(movingAt&&gap>0&&gap<240){
  slowFrames=gap>41?slowFrames+1:max(0,slowFrames-1);
  if(slowFrames>=4){
   lightEffects=true;
   document.documentElement.classList.add('lightEffects');
   sparks.length=0;
   ctx.clearRect(0,0,w,h)
  }
 }
 movingAt=landing||drag?.moving?now:0
}
// Reserve the opening download for the cover. Queue nearby scenes in both directions.
const chapters=[E.roof,E.sleeve,E.dj,...walls,E.booth,E.walk];
const loaded=new Set(),limitedData=navigator.connection?.saveData||/^(slow-)?2g$/.test(navigator.connection?.effectiveType);
function loadScene(i){
 if(!chapters[i]||loaded.has(i))return;
 loaded.add(i);
 const scene=chapters[i];
 const images=Array.from(scene.querySelectorAll('[data-src]'));
 if(i===1){
  E.deck.classList.add('ready');
  images.unshift(E.record.querySelector('[data-src]'))
 }
 if((i===firstEvent||i===firstEvent+2)&&!petals.length&&!reduced)loadPetals();
 if(i===boothScene){
  E.booth.classList.add('ready');
  const curtain=new Image();curtain.src='media/drape.webp';
  curtain.decode?.().catch(()=>{})
 }
 for(const image of images){
  image.decoding='async';image.src=image.dataset.src;
  image.decode?.().catch(()=>{});
 }
}
function prepare(i){
 loadScene(i);
 if(i===0)return;
 loadScene(i+1);loadScene(i-1);
 if(!limitedData)loadScene(i+2)
}
const stops=chapters.map(()=>{
 const el=document.createElement('div');E.runway.append(el);return el
});
const nextLabel=['Scroll to enter','The invitation','The line-up',...W.events.slice(1).map(e=>e.tab),'Photo booth','See you there?','Back to the top'];
const ctx=E.confetti.getContext('2d');
// In the two floral scenes the near petals drift past the lens faster than the fabric.
const petals=[];
function loadPetals(){
 for(const k of ['pink','jasmine','marigold','rose']){
  const p=new Image();p.fetchPriority='low';p.src='media/petal-'+k+'.webp';petals.push(p)
 }
}
let detailTop=0;
function overArtwork(x,y){
 // Fade before the event text and keep the navigation clear on phones.
 if(mobile)return s(40,82,y)*(1-s((detailTop||h*.4)-64,(detailTop||h*.4)-20,y));
 return s(w*.48,w*.57,x)
}
function flowerFall(scene){
 const event=Math.round(scene);
 if(event!==3 && event!==5)return;
 const depth=scene-event, strength=1-s(.15,.43,abs(depth));
 if(!strength)return;
 const n=mobile?4:8,t=clockTime;
 for(let j=0;j<n;j++){
  const petal=petals[event===3 ? 2 : [0,1,3,3][j%4]];
  if(!petal?.naturalWidth)continue;
  const z=.28+.72*((j*.618+.12)%1),phase=j*2.4+event;
  const x=w*((j*.382+.052)%1)+sin(phase+t*.56)*w*.037+dx*z*47;
  const y=h*((j*.517+t*(.010+.028*z))%1*1.16-.08)+cos(phase+.67*t)*8+dy*z*48;
  const zoom=1+depth*z*.86;
  const px=(x-.5*w)*zoom+.5*w,py=(y-.44*h)*zoom+.44*h;
  const weight=overArtwork(px,py);if(!weight)continue;
  const width=(mobile?26:38)*zoom*z*z+4;
  const height=width*petal.naturalHeight/petal.naturalWidth;
  ctx.save();
  ctx.translate(px,py);ctx.rotate(phase+sin(t*.62+phase)*1.12+depth);
  ctx.scale(.74+.26*cos(phase+t*.91),1);
  const centre=mobile?py<h*.33&&px>w*.22&&px<w*.86:py<h*.59&&px>w*.56&&px<w*.95;
  ctx.globalAlpha=strength*weight*(centre?.16:.48+.46*z);
  ctx.drawImage(petal,-width*.5,-height*.5,width,height);ctx.restore()
 }
}
const pose=(el,x,y,scale=1,angle=0,before='')=>{el.style.transform=before+' translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0) scale('+scale.toFixed(4)+') rotate('+angle.toFixed(2)+'deg)'};
function fade(el,alpha){
 const v=alpha>.001;
 if(v){if(el.style.visibility!=='visible'){el.classList.remove('offstage');el.style.visibility='visible'}const str=String(clamp(alpha).toFixed(3));if(el.style.opacity!==str)el.style.opacity=str}
 else if(el.style.visibility!=='hidden'){el.classList.add('offstage');el.style.visibility='hidden';el.style.opacity='0'}
 return v
}
function setStop(i){
 if(active===i)return;
 active=i;prepare(i);
 const current=[E.roof,E.deck,E.deck][i]||(i===boothScene?E.booth:i===last?E.walk:E.floor);
 [E.roof,E.deck,E.booth,E.floor,E.walk].forEach(el=>el.inert=el!==current);
 E.sleeve.inert=i!==1;E.invite.inert=i!==2;
 E.booth.classList.toggle('arrived',i===boothScene);
 txt(E.next.firstElementChild,nextLabel[i]);E.next.setAttribute('aria-label',i===last?nextLabel[i]:'Continue · '+nextLabel[i]);
}
const foil=Array.from({length:43},(_,i)=>{
 const fraction=v=>Math.abs(Math.sin(v*99.45))%1;
 return {x:(i*.61804+.015)%1,y:(i*.3613+.061)%1,d:.15+.85*fraction(i+7),z:i*48.7}
});
let sparks=[];
function pop(x,y,n){
 if(reduced||lightEffects)return;
 for(let i=0;i<n;i++){
  const a=Math.random()*2*PI,r=45+Math.random()*min(w,h)*.57;
  sparks.push([clockTime,x,y,cos(a)*r,sin(a)*r,i%3])
 }
}
E.walk.addEventListener('pointerdown',e=>{if(!e.target.closest('button,a')){pop(e.clientX,e.clientY,18);invalidate()}});
let lastDraw=-1,hadParticles=false;
function confetti(raw){
 const v=raw;
 if(reduced||lightEffects)return;
 if(mobile&&clockTime-lastDraw<.035&&hadParticles&&
    (raw<.67||(raw>2.55&&raw<6.7)||sparks.length))return;
 lastDraw=clockTime;
 if(!sparks.length&&raw>.7&&(v<2.55||v>6.7)){
  if(hadParticles)ctx.clearRect(0,0,w,h);
  hadParticles=false;return
 }
 hadParticles=true;ctx.clearRect(0,0,w,h);
 const a=1-s(.11,.67,raw),c=1-s(.14,.9,abs(v-4)),f=1-s(.03,.66,abs(v-6));
 flowerFall(v);
 const strength=max(a,c,f);
 if(strength>.01){
  const fly=clockTime;
  for(let j=0;j<foil.length;j+=mobile?2:1){
   const item=foil[j];
   const {x,y,d:dep,z}=item;
   const q=1+(a?raw*3.1:v-Math.round(v))*dep;
   const xx=(x-.5)*w*q+w/2+dx*dep*49+sin(fly*.56+z)*w*.021;
   const yy=(((y+fly*(.013+.022*dep)*(f?-.75:1))%1+1)%1-.5)*h*q+h/2+dy*dep*36;
   if(xx<0||xx>w||yy<0||yy>h)continue;
   const density=a?strength:strength*.36*overArtwork(xx,yy);if(!density)continue;
   const o=sin(fly*1.65+z);
   if(c>0&&(mobile?yy<h*.32&&xx>w*.23&&xx<w*.86:yy<h*.63&&xx>w*.56&&xx<w*.95))continue;
   ctx.save();ctx.translate(xx,yy);ctx.rotate(z+sin(fly*.83+z)*1.55);
   if(f){
    ctx.globalAlpha=clamp(density*(.62+o*.3)*max(0,yy/h));ctx.fillStyle='#ffb55e';ctx.beginPath();ctx.arc(0,0,dep*3,0,PI*2);ctx.fill();
   }else{
    let nearName=a&&yy<h*.52&&xx>.09*w&&xx<.91*w,cover=a&&xx>w*.29&&xx<w*.71&&yy>h*.34;
    const size=(mobile?10:14)*dep*max(.25,q);
    ctx.globalAlpha=clamp(density*(nearName||cover?.12:.85)*(.6+dep*.36));
    const tint=z%5<1.8?'#f398c8':'#ccd2ef';
    const grad=ctx.createLinearGradient(0,-size/2,0,size/2);grad.addColorStop(0,tint);grad.addColorStop(.42,'#fffde5');grad.addColorStop(1,'#9e7396');ctx.fillStyle=grad;ctx.fillRect(-size*.22*o,-size*.52,size*.44*o,size)
   }
   ctx.restore()
  }
 }
 sparks=sparks.filter(([stamp])=>clockTime-stamp<1.2);
 for(const [stamp,x,y,a,b,colour] of sparks){
  const age=(clockTime-stamp)/1.2;ctx.save();ctx.globalAlpha=(1-age)**1.1;ctx.fillStyle=['#ff93c9','#ffe990','#fff6eb'][colour];
  ctx.translate(x+a*age,y+b*age+155*age*age);ctx.rotate(age*12+a);ctx.fillRect(-3,-6,6,12);ctx.restore()
 }
}
// Sample only the flight positions actually drawn. Cache them for a return swipe.
const routes=[[E.flyLeft,E.inkL,E.fromLeft],[E.flyRight,E.inkR,E.fromRight]].map(([curve,stroke,plane])=>{
 return {curve,stroke,plane,samples:[],length:0}
});
function flightTransform(route,i){
 const {samples,curve,length}=route;
 if(samples[i])return samples[i];
 const d=length*i/180,at=curve.getPointAtLength(d),ahead=curve.getPointAtLength(min(d+1,length));
 return samples[i]='translate('+at.x.toFixed(2)+' '+at.y.toFixed(2)+') rotate('+(Math.atan2(ahead.y-at.y,ahead.x-at.x)*180/PI).toFixed(2)+')';
}
let startedAt=-1,routeTime=-1;
function tellStory(raw){
 if(raw<.76){startedAt=-1}
 else if(startedAt<0)startedAt=performance.now()-(raw>1.26?2650:0);
 const t=reduced?1:max(startedAt<0?0:clamp((performance.now()-startedAt)/2650),s(1.02,1.24,raw));
 if(t===routeTime)return;
 routeTime=t;
 routes.forEach((route,j)=>{
  const {curve,stroke,plane}=route;
  if(!route.length){
   route.length=curve.getTotalLength();
   stroke.setAttribute('stroke-dasharray',route.length+' '+route.length)
  }
  const k=s(.105+j*.067,.804,t);
  const transform=flightTransform(route,Math.round(180*k));
  stroke.setAttribute('stroke-dashoffset',(route.length*(1-k)).toFixed(2));
  plane.setAttribute('transform',transform);
  plane.setAttribute('opacity',s(.002,.044,k)*(1-s(.81,.979,k)));
 });
 const together=s(.707,.865,t);
 E.meet.setAttribute('transform','scale('+(together*(1+.17*sin(PI*together))).toFixed(4)+')');
 E.destination.style.opacity=s(.775,.965,t);
 E.destination.style.transform='translate3d(0,'+((1-s(.765,1,t))*20)+'%,0)';
}
// Both record scenes share the area between the header and the next button.
// Work in untransformed layout coordinates so animations never feed back into sizing.
function fitRecordScenes(width,height,headerEnd,footerStart,copyHeight){
 const inset=clamp(height*.017,9,17);
 const top=headerEnd+inset,bottom=footerStart-inset;
 const space=bottom-top;
 // The rotating jacket extends .54 of its width below centre. The vinyl
 // extends 1.19 above it (a .70 offset and .49 radius).
 const cover=min(width*.8,height*.445,space/1.77);
 const sleeveY=(top+bottom)/2+.325*cover;
 // In deck.webp, the visible player and shadow occupy .49 of the image
 // width vertically, with the spindle .21 from the top of that area.
 const gap=clamp(height*.027,12,27);
 const player=min(width*1.49,height*.615,max(0,space-copyHeight-gap)/.49);
 const extra=max(0,space-copyHeight-gap-player*.49);
 const centerY=top+extra*.32+player*.21;
 const textTop=bottom-extra*.4-copyHeight;
 return {cover,sleeveY,player,centerY,textTop}
}
const stageHeader=E.show.querySelector('header');
let platterX,platterY,djSize,br,bx,by,jacket,sleeveCenter;
function resize(){
 const oldUnit=unit,oldWidth=w,oldHeight=h,wasMobile=mobile;
 mobile=matchMedia('(max-aspect-ratio:9/10),(max-width:630px) and (orientation:portrait)').matches;
 // Chrome on iOS can redraw its bars without firing a window resize.
 // Ignore pinch-zoom changes so enlarged content can still be panned.
 const viewport=window.visualViewport;
 if(!mobile)E.show.style.removeProperty('--visible-height');
 else if(!viewport||viewport.scale<=1.01){
  const visible=viewport?.height||window.innerHeight;
  if(visible>0)E.show.style.setProperty('--visible-height',Math.floor(visible)+'px')
 }
 w=E.show.clientWidth;h=E.show.clientHeight;
 // Keep each step independent of the expanding browser toolbar.
 const stable=E.screenUnit.clientHeight||h;
 if(!mobile||!wasMobile||w!==oldWidth)unit=Math.round(clamp(stable*(mobile?.44:.52),200,580));
 if(oldUnit!==unit)E.runway.style.setProperty('--step',unit+'px');
 if(oldWidth!==w||!oldHeight||oldHeight!==h){
  const ratio=min(devicePixelRatio,mobile?1:1.15);
  const height=Math.round((mobile?stable:h)*ratio),width=Math.round(w*ratio);
  if(E.confetti.width!==width||E.confetti.height!==height){
   E.confetti.width=width;E.confetti.height=height
  }
  ctx.setTransform(width/w,0,0,height/h,0,0)
 }
 if(mobile){
  E.show.style.setProperty('--footroom',Math.ceil(h-E.next.offsetTop)+'px');
  // Follow the unobscured space, including changes from browser toolbars.
  const cap=stageHeader.offsetTop+stageHeader.offsetHeight;
  const footer=E.next.offsetTop;
  const height=E.partyPic.offsetHeight;
  if(height){
   const center=min(h*.7,footer-height/2-13);
   const start=cap+10, end=center-height/2-8;
   const stripHeight=max(40,min(.39*h,.69*w,(end-start)/1.24));
   E.booth.style.setProperty('--paper-height',stripHeight+'px');
   E.booth.style.setProperty('--paper-y',((start+end)*.5)+'px');
   E.booth.style.setProperty('--foiltop',(start+10)+'px');
   E.booth.style.setProperty('--prompt-y',center+'px')
  }
  if(E.details.offsetHeight){
   detailTop=E.details.offsetTop;E.floor.style.setProperty('--fold',detailTop+'px')
  }
  const copy=E.invite.offsetHeight;
  const fit=fitRecordScenes(w,h,stageHeader.offsetTop+stageHeader.offsetHeight,E.next.offsetTop,copy);
  jacket=fit.cover;sleeveCenter=fit.sleeveY;
  djSize=fit.player;platterX=w*.5-djSize*.049;platterY=fit.centerY;
  E.invite.style.top=(fit.textTop+copy*.5)+'px'
 }else{
  E.invite.style.removeProperty('top');
  jacket=min(w*.52,h*.676);sleeveCenter=h*.491;
  djSize=min(w*1.023,h*2.13);platterX=w*.222;platterY=h*.485
 }
 E.dj.style.width=djSize+'px';E.dj.style.left=platterX-djSize*.218+'px';E.dj.style.top=platterY-djSize*.47/1.5+'px';
 const diameter=max(1,djSize*.363);
 E.record.style.width=diameter+'px';
 E.record.style.left=platterX-diameter/2+'px';E.record.style.top=platterY-diameter/2+'px';
 E.sleeve.style.width=jacket+'px';
 br=E.ball.offsetWidth/2;bx=E.ball.offsetLeft+br;by=E.ball.offsetTop+br;
 phoneMode();
 if(oldUnit&&oldUnit!==unit){
  focusMove=null;anchor=null;drag=null;landing=null;
  if(pendingStop!==null){p=pendingStop;clearStop()}
  if(oldWidth!==w||!mobile)window.scrollTo(0,Math.round((phoneLayout.matches?Math.round(p):p)*unit))
 }
 invalidate()
}
function portal(el,x,y,r){
 const far=Math.hypot(max(x,w-x),max(y,h-y));
 el.style.clipPath=r>=far?'none':'circle('+max(0,r).toFixed(1)+'px at '+x.toFixed(1)+'px '+y.toFixed(1)+'px)'
}
function poster(v){
 const zoom=s(.01,.86,v),drift=reduced?0:sin(clockTime*.69);
 pose(E.sky,-dx*11,-dy*10,1.035+zoom*.58);
 pose(E.covercopy,dx*12,dy*7-h*.34*zoom,1+zoom*.78);
 pose(E.us,dx*22+w*zoom*.055,dy*10+zoom*h*.55,1+1.97*zoom,0,'translateX(-50%)');
 E.when.style.opacity=1-s(.05,.31,v);
 const k=s(.04,.43,v),mx=mix(bx,w*.5,k),my=mix(by,h*.5,k),scale=1+s(.105,.62,v)*(min(mobile?5.5:10,Math.hypot(w,h)/br*.79)-1);
 pose(E.ball,mx-bx+drift*3,my-by+drift*5,scale,k*42);
 E.ball.querySelector('svg').style.opacity=1-s(.06,.34,v);
}

function paint(scroll){
 const raw=reduced?Math.round(scroll):scroll,i=Math.round(raw);
 if(raw>0&&raw<1&&!loaded.has(1))loadScene(1);
 setStop(i);
 const diagonal=Math.hypot(w,h);
 if(raw<.56||raw>1.88)startedAt=-1;
 if(fade(E.roof,raw<.70?1:0))poster(raw);
 // The record stays on the deck as the invitation recedes.
 if(fade(E.deck,raw>.31&&raw<2.91?1:0)){
  const open=s(.315,.69,raw),pull=s(.38,1,raw),reveal=s(.5,.998,raw);
  const place=s(1.03,1.955,raw),leave=s(1.045,1.78,raw),zoom=s(2.015,2.86,raw);
  portal(E.deck,w*.5,h*.5,diagonal*.55*open);
  const sx=w*.5+(mobile?-.038:-.36)*jacket;
  const sy=sleeveCenter;
  const lx=mobile?w*.5+.068*jacket:w*.5+.34*jacket;
  const ly=mobile?sy-.70*jacket:h*.49;
  const albumX=mix(w*.5,lx,pull),albumY=mix(h*.5,ly,pull);
  const retreatX=mobile?0:-w*.052*zoom,retreatY=-h*(mobile?.085:.04)*zoom;
  const recordX=mix(albumX,platterX,place)+retreatX;
  const recordY=mix(albumY,platterY,place)+retreatY;
  const scale=mix(mix(mobile?jacket*1.94:diagonal*1.12,jacket*.977,pull)/max(1,djSize*.363),1.023,place);
  // Keep a single velvet surface and a separate, opaque LP throughout the move.
  // Only the player underneath it is revealed. No full-screen wipe or mask on the LP.
  pose(E.velvet,-dx*7,-dy*7,1.05+.29*(1-pull)+.04*place,-3*(1-pull));
  const shrink=.09*zoom;
  pose(E.dj,retreatX-dx*8-(1-place)*.09*w,retreatY-dy*7+(1-place)*.04*h,1.023-shrink);
  E.dj.style.opacity=s(1.135,1.825,raw);
  pose(E.record,recordX-platterX-dx*8,recordY-platterY-dy*7,scale-shrink,(pull-1)*-57+(place-1)*13);
  if(fade(E.sleeve,s(.5,.7,raw)*(1-s(1.57,1.79,raw)))){
   tellStory(raw);
   const sway=reduced?0:sin(clockTime*.79)*.38;
   pose(E.sleeve,sx-jacket*.5-(1-reveal)*w*.59-leave*(mobile?.93:.78)*w+dx*14,
    sy-jacket*.5+(1-reveal)*h*.67+leave*h*.61+dy*13,1+.25*(1-reveal)+leave*.06,
    (mobile?-4:-5.5)-26*(1-reveal)-17*leave+sway);
  }
  if(fade(E.invite,s(mobile?1.53:1.29,1.88,raw)*(1-s(2.04,2.47,raw)))){
   pose(E.invite,(1-place)*w*.31+zoom*.6*w,h*.18*(1-place),.78+.22*place+zoom*.4,0,'translateY(-50%)')
  }
 }
 // Use a full-frame dissolve. The outgoing surface remains opaque until
 // the next one has completely covered it, in either scroll direction.
 const entrance=s(2.1,2.86,raw);
 if(fade(E.floor,raw<boothScene?entrance:0)){
  const exit=s(boothScene-1,boothScene-.48,raw);
  const pos=raw-firstEvent,index=clamp(Math.round(pos),0,W.events.length-1);showTrack(index);
  walls.forEach((el,j)=>{
   const rel=pos-j,r=j===0?1:s(-.78,-.18,rel);
   const visible=j===walls.length-1||rel<.84;
   if(!fade(el,visible?r:0))return;
   const advance=s(.01,.84,rel),arrive=1-r*entrance;
   // Pan inside the fixed vignette as one detail dissolves into the next.
   if(reduced)pose(el.stage,0,0);
   else pose(el.stage,dx*12+(j%2?1:-1)*w*.024*arrive,dy*9+(arrive-advance)*h*.05,1.045+advance*.18+arrive*.14);
  });
  const distance=clamp(pos,0,walls.length-1)-index,strong=1-s(.29,.5,abs(distance));
  pose(E.details,0,h*.082*(1-entrance),1,0,mobile?'':'translateY(-50%)');
  E.details.style.opacity=s(2.43,2.92,raw)*(1-exit);
  // Keep the date below the active tab even halfway through a swipe.
  const travel=reduced?0:min(26,h * (mobile && h <= 600 ? .021 : .032));
  pose(E.track,0,-distance*travel,1);E.track.style.opacity=strong;
 }
 // The curtains close over Reception. They part again to reveal the last photograph.
 // At the Photo Booth stop the curtains cover the entire underlying scene.
 const t=raw-boothScene;
 if(fade(E.walk,t>=0?1:0)){
  const reveal=s(.13,.96,t);
  pose(E.walk.firstElementChild,dx*12,dy*10,1.045+(1-reveal)*.135);
  pose(E.bye,0,h*.065*(1-reveal),.94+.06*reveal,0,mobile?'':'translateY(-50%)');
  E.bye.style.opacity=s(.49,.96,t);
  E.footer.style.opacity=s(.62,.98,t)
 }
 const part=s(.15,.97,t),curtain=s(-.96,-.29,t)*(1-part);
 if(fade(E.booth,curtain>0?1:0)){
  const appear=s(-.57,-.015,t),depart=s(.04,.58,t),offset=1-appear+depart;
  E.curtL.style.transform='scaleX('+curtain+')';E.curtR.style.transform=E.curtL.style.transform;
  pose(E.photoSet,dx*5,dy*4,.83+.17*appear+.07*depart);
  E.photoSet.style.opacity=appear*(1-depart);
  pose(E.partyPic,-offset*w*.26,0,1,-5*offset,'translateY(-50%)');
  pose(E.strips,offset*w*.36+16*dx,dy*14,1,-18*offset,'translate(-50%,-50%)');
  pose(E.foil,dx*36+w*.22*depart,dy*26+sin(clockTime*1.1)*6,1,-17+sin(clockTime)*6);
  pose(E.glasses,w*.12*dx-w*.22*depart,(dy*34)+cos(clockTime)*5,1,-14);
 }
 E.next.style.opacity=.3+.7*s(.27,.48,.5-abs(i-raw));confetti(raw)
}
history.scrollRestoration='manual';
// Only the phone layout uses chapter stops. A swipe has one origin and
// at most one adjacent destination, even if the finger crosses the screen.
const phoneLayout=matchMedia('(orientation:portrait) and (max-width:600px), (pointer:coarse) and (orientation:landscape) and (max-height:540px) and (max-width:1024px)');
const canDrag=!!window.PointerEvent&&CSS.supports('touch-action','pinch-zoom');
let drag=null,landing=null,ignoreTapUntil=0,pendingStop=null,settleTimer=0;
function clearStop(){
 clearTimeout(settleTimer);settleTimer=0;pendingStop=null
}
function destination(){return pendingStop??active}
function phoneMode(){
 const root=document.documentElement,enabled=phoneLayout.matches;
 root.classList.toggle('phoneSteps',enabled);
 root.classList.toggle('phoneSwipe',enabled&&canDrag&&(window.visualViewport?.scale??1)<=1.01)
}
function landAt(index,released=false){
 const to=clamp(index,0,last);
 // A second gesture may arrive before the browser draws the first one.
 // Keep the requested stop independent of the last painted frame.
 clearStop();pendingStop=to;
 prepare(to);anchor=null;focusMove=null;clearTimeout(endTimer);
 // Move the document once, without kinetic scrolling. Animate only the artwork.
 const distance=abs(to-p);
 landing=reduced||distance<.001||distance>(released?2.05:1.55)?null:{
  from:p,to,released,start:performance.now(),duration:released?105+min(distance,1)*210:140+min(distance,1)*225
 };
 window.scrollTo({top:to*unit,behavior:'instant'});invalidate();
 // A busy or low-power browser can skip the final animation frame entirely.
 // Settle once in that case, and cancel this timer on normal completion.
 settleTimer=setTimeout(()=>{
  if(pendingStop!==to||drag?.moving||document.hidden||modal)return;
  landing=null;clearStop();p=to;paint(to)
 },(landing?.duration??0)+48)
}
function endDrag(cancelled){
 const d=drag;drag=null;
 if(!d?.moving)return;
 ignoreTapUntil=performance.now()+420;
 const threshold=clamp(h*.055,32,52);
 const flick=abs(d.dy)>19&&performance.now()-d.time<185;
 const change=!cancelled&&(abs(d.dy)>=threshold||flick)?Math.sign(d.dy):0;
 landAt(d.index+change,true)
}
function startDrag(e){
 ignoreTapUntil=0;
 if(e.pointerType!=='touch'||modal||!document.documentElement.classList.contains('phoneSwipe'))return;
 if(!e.isPrimary){endDrag(true);return}
 drag={id:e.pointerId,index:destination(),x:e.clientX,y:e.clientY,time:performance.now(),moving:false}
}
function moveDrag(e){
 if(!drag||e.pointerId!==drag.id)return;
 const dy=drag.y-e.clientY;
 if(!drag.moving){
  if(abs(dy)<8)return;
  if(abs(dy)<abs(e.clientX-drag.x)){drag=null;return}
  drag.moving=true;drag.from=p;landing=null;clearStop();focusMove=null;anchor=null;
  loadScene(drag.index+Math.sign(dy));
  // Capture on the stable stage before a moving link or scene becomes inert.
  if(e.buttons&&!E.show.hasPointerCapture(e.pointerId)){
   try{E.show.setPointerCapture(e.pointerId)}catch{/* A cancelled touch may already have ended. */}
  }
 }
 drag.dy=dy;
 const travel=clamp(dy/unit,-1,1);
 const end=clamp(drag.index+Math.sign(travel),0,last);
 drag.value=reduced?drag.index:mix(drag.from,end,abs(travel));
 invalidate()
}
E.show.addEventListener('pointerdown',startDrag,{passive:true});
window.addEventListener('pointermove',moveDrag,{passive:true});
window.addEventListener('pointerup',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 moveDrag(e);endDrag(false)
},{passive:true});
window.addEventListener('pointercancel',e=>{if(e.pointerId===drag?.id)endDrag(true)},{passive:true});
E.show.addEventListener('click',e=>{
 if(e.detail&&performance.now()<ignoreTapUntil){e.preventDefault();e.stopImmediatePropagation()}
},true);

// A phone can also receive wheel-style deltas from an attached touchpad
// or an embedded browser. Treat its momentum tail as part of the same gesture.
let wheelSum=0,wheelTime=-Infinity,wheelDir=0,wheelDone=false;
function phoneWheel(e){
 if(modal||!phoneLayout.matches||e.ctrlKey||e.metaKey||!e.cancelable||
    (window.visualViewport?.scale??1)>1.01||abs(e.deltaY)<=abs(e.deltaX))return;
 e.preventDefault();
 if(drag?.moving)return;
 const now=performance.now(),direction=Math.sign(e.deltaY);
 if(now-wheelTime>160||direction!==wheelDir){
  wheelDone=false;wheelSum=0
 }
 wheelTime=now;wheelDir=direction;
 if(wheelDone)return;
 wheelSum+=abs(e.deltaY)*(e.deltaMode===1?16:e.deltaMode===2?h:1);
 if(wheelSum<18)return;
 wheelDone=true;landAt(destination()+direction)
}
function bindPhoneWheel(){
 E.show.removeEventListener('wheel',phoneWheel);
 if(phoneLayout.matches)E.show.addEventListener('wheel',phoneWheel,{passive:false})
}
phoneLayout.addEventListener('change',bindPhoneWheel);
bindPhoneWheel();
function phoneFrame(now){
 if(drag?.moving)return drag.value;
 if(!landing){
  const target=pendingStop;
  if(target!==null)clearStop();
  return target
 }
 const t=clamp((now-landing.start)/landing.duration);
 // Keep moving after release rather than starting a second acceleration.
 const value=mix(landing.from,landing.to,landing.released?1-(1-t)**3:ease(t));
 if(t===1){landing=null;clearStop()}
 return value
}

function go(n){
 n=clamp(n,0,last);
 const dialog=$('dialog[open]');
 if(dialog){dialog.close();modal=false;document.documentElement.style.overflow=''}
 if(phoneLayout.matches){drag=null;landAt(n);return}
 prepare(n);
 focusMove=null;
 if(reduced||abs(n-p)>1.5||n===active)anchor=null;
 stops[n].scrollIntoView({block:'start',behavior:reduced||abs(n-p)>1.5?'instant':'smooth'});
 invalidate()
}
E.next.onclick=()=>go(destination()===last?0:destination()+1);
// Larger screens keep their original continuous scroll behavior.
// At rest, finish the artwork only. Never reposition the scroll bar or fight
// momentum. A new gesture continues from the current frame in either direction.
let anchor=null,focusMove=null,endTimer;
const position=()=>clamp(scrollY/unit,0,last);
function visualPosition(y){
 if(!anchor)return y;
 const delta=y-anchor.y;
 const edge=delta>0?min(last,Math.floor(max(anchor.y,anchor.p))+1):max(0,Math.ceil(min(anchor.y,anchor.p))-1);
 if(!delta)return anchor.p;
 if(abs(delta)>=abs(edge-anchor.y)){anchor=null;return y}
 return mix(anchor.p,edge,delta/(edge-anchor.y))
}
function finishArtwork(){
 if(phoneLayout.matches||modal||reduced||!unit)return;
 const y=position(),to=Math.round(y);
 if(abs(y-to)<.002){anchor=null;focusMove=null;invalidate();return}
 focusMove={y,to,start:performance.now(),from:visualPosition(y)};
 invalidate()
}
window.addEventListener('scroll',()=>{
 if(focusMove&&abs(focusMove.y-position())>.0001)focusMove=null;
 invalidate()
},{passive:true});
if('onscrollend' in document)document.addEventListener('scrollend',finishArtwork,{passive:true});
else window.addEventListener('scroll',()=>{
 clearTimeout(endTimer);endTimer=setTimeout(finishArtwork,145)
},{passive:true});
window.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||reduced||modal)return;
 tx=e.clientX/w-.5;ty=e.clientY/h-.5;invalidate()
},{passive:true});
window.addEventListener('keydown',e=>{
 if(modal||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key===' '&&e.target.closest('button,a'))return;
 const actions={PageDown:1,PageUp:-1,ArrowDown:1,ArrowUp:-1,ArrowRight:1,ArrowLeft:-1,' ':1,Home:-last,End:last};
 if(e.key in actions){e.preventDefault();go(active+actions[e.key])}
});
// Full frame rate during movement. Park the animation loop between decorative frames.
let effectTimer=0;
function requestFrame(){
 if(effectTimer){clearTimeout(effectTimer);effectTimer=0}
 if(!frame&&!document.hidden&&!modal)frame=requestAnimationFrame(tick)
}
function invalidate(){dirty=true;requestFrame()}
function tick(now){
 frame=0;if(document.hidden||modal)return;
 checkMotion(now);
 const dt=min(.08,(now-prev)/1000);
 const pointer=abs(dx-tx)+abs(dy-ty)>.002;
 prev=now;if(!reduced)clockTime+=dt;
 if(dirty||pointer||focusMove||landing){
  dirty=false;
  const y=position();
  let progress=visualPosition(y);
  if(focusMove){
   const t=clamp((now-focusMove.start)/185);
   progress=mix(focusMove.from,focusMove.to,ease(t));
   anchor={y,p:progress};
   if(t===1)focusMove=null
  }
  const base=Math.floor(progress);
  p=phoneFrame(now)??(base+mix(progress-base,ease(progress-base),.56));
  dx+=(tx-dx)*min(1,dt*9);dy+=(ty-dy)*min(1,dt*9);paint(p)
 }else if(active===1&&startedAt>=0&&routeTime<1)tellStory(p);
 else confetti(p);
 if(landing||focusMove||pointer||(!reduced&&active===1&&startedAt>=0&&routeTime<1))requestFrame();
 else if(!reduced&&!lightEffects&&(active===0||(active>=firstEvent&&active<boothScene)||sparks.length)){
  effectTimer=setTimeout(requestFrame,mobile?42:35)
 }
}
let resizeFrame=0;
function queueLayout(){
 if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;if(!modal)resize()})
}
window.addEventListener('resize',queueLayout);
window.visualViewport?.addEventListener('resize',queueLayout,{passive:true});
window.addEventListener('pageshow',queueLayout);
document.fonts?.ready.then(queueLayout);
if(window.ResizeObserver){
 const heights=new WeakMap();
 const observer=new ResizeObserver(entries=>{
  for(const entry of entries){
   const size=entry.contentRect.height;
   if(heights.get(entry.target)===size)continue;
   heights.set(entry.target,size);
   if(mobile)queueLayout()
  }
 });
 [E.show,stageHeader,E.invite,E.next,E.partyPic,E.details].forEach(el=>observer.observe(el))
}
document.addEventListener('visibilitychange',invalidate);
window.addEventListener('pageshow',invalidate);
resize();paint(0);
// A direct preview link can open the last scene. The normal URL starts at the cover.
function openFooter(){if(location.hash==='#footer')go(last)}
window.addEventListener('hashchange',openFooter);
openFooter();
// Let the cover finish before loading the next artwork, unless the guest swipes first.
const coverReady=[...document.querySelectorAll('#roof img,#roof image')].map(img=>img.decode?.().catch(()=>{}));
Promise.all(coverReady).then(()=>{
 const warmStory=()=>{
  if(active!==0||document.hidden)return;
  loadScene(1);
  if(!limitedData)loadScene(2)
 };
 if(window.requestIdleCallback)requestIdleCallback(warmStory,{timeout:450});
 else setTimeout(warmStory,60)
});
