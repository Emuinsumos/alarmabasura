firebase.initializeApp({
  apiKey:"AIzaSyBd4mcfZH98-unKXxUKj81jnl8NK0QrDaE",
  authDomain:"dulce-benjamin.firebaseapp.com",
  databaseURL:"https://dulce-benjamin-default-rtdb.firebaseio.com",
  projectId:"dulce-benjamin",
  appId:"1:5815785466:web:e64da2dfb68424d45d3643"
});
const $=id=>document.getElementById(id), c=$('c'), x=c.getContext('2d');
const HORA=firebase.database.ServerValue.TIMESTAMP;
const DEFECTO={armada:true,seg:6,sen:7,msg:'Atención. Usted está siendo grabado.',consirena:true,antirrobo:false,personas:true,apagar:5,franjas:[{d:'22:00',h:'06:00'}]};
let raiz, cfg={...DEFECTO}, rol=null, desfase=0, estadoRemoto=null;
const guardado=k=>{try{return localStorage[k]}catch(e){return null}};
const guardar=(k,v)=>{try{localStorage[k]=v}catch(e){}};
const servidor=()=>Date.now()+desfase;
const cambiar=datos=>raiz.child('config').update(datos).catch(aviso);
const aviso=e=>$('estado').textContent='Error: '+e.message;

// ---------- sesión ----------
$('login').onsubmit=e=>{
  e.preventDefault(); $('error').textContent='Entrando...';
  firebase.auth().signInWithEmailAndPassword($('mail').value.trim(),$('clave').value)
    .catch(()=>$('error').textContent='No pude entrar. Revisá correo, contraseña e internet.');
};
let entro=false;
firebase.auth().onAuthStateChanged(u=>{
  if(!u){if(entro)return location.reload(); $('login').hidden=false; return}
  entro=true; $('login').hidden=true;
  raiz=firebase.database().ref('guardia/'+u.uid);
  rol=guardado('rol');
  if(rol==='camara'||rol==='panel')abrir(); else $('elegir').hidden=false;
});
document.querySelectorAll('[data-rol]').forEach(b=>b.onclick=()=>{rol=b.dataset.rol;guardar('rol',rol);$('elegir').hidden=true;abrir()});
$('rol').onclick=()=>{guardar('rol','');location.reload()};
$('salir').onclick=()=>firebase.auth().signOut();

function abrir(){
  $('app').hidden=false;
  const cam=rol==='camara';
  c.hidden=!cam; $('iniciar').hidden=!cam; $('hablar').hidden=cam;
  $('estado').textContent=cam?'Tocá "Iniciar cámara" y dibujá la zona':'Buscando la cámara...';
  firebase.database().ref('.info/serverTimeOffset').on('value',s=>desfase=s.val()||0);
  raiz.child('config').on('value',s=>{
    const v=s.val();
    if(!v)return raiz.child('config').set(DEFECTO).catch(aviso);
    cfg={...DEFECTO,...v,franjas:v.franjas?Object.values(v.franjas):[]};
    if(!cfg.antirrobo&&robando)callar();
    if(!cfg.armada&&sonando&&!probando)callar();
    mostrar();
  },aviso);
  raiz.child('eventos').limitToLast(20).on('value',s=>{
    $('fotos').textContent='';
    s.forEach(n=>{
      const e=n.val(), d=document.createElement('div'), p=document.createElement('p'), i=document.createElement('img');
      p.textContent=new Date(e.ts).toLocaleString('es-AR')+' · '+e.motivo; d.append(p);
      Object.values(e.fotos||{a:e.foto}).forEach(f=>{const i=document.createElement('img'); i.src=f; d.append(i)}); $('fotos').prepend(d);
    });
  },aviso);
  if(!cam){
    raiz.child('estado').on('value',s=>{estadoRemoto=s.val();pintarPanel()},aviso);
    setInterval(pintarPanel,3000);
  }
}
function pintarPanel(){
  const e=estadoRemoto, viva=e&&servidor()-e.ts<30000;
  $('estado').textContent=!viva?'⚠️ Cámara desconectada'+(e?' (última señal '+new Date(e.ts).toLocaleTimeString('es-AR')+')':''):'🟢 '+e.texto;
  document.body.classList.toggle('alerta',!!(viva&&e.sonando));
}

// ---------- ajustes (se comparten entre dispositivos) ----------
function mostrar(){
  $('armar').textContent=cfg.armada?'Pausar vigilancia':'Activar vigilancia';
  ['seg','sen','apagar','msg'].forEach(k=>{if(document.activeElement!==$(k))$(k).value=cfg[k]});
  $('vseg').textContent=cfg.seg; $('vsen').textContent=cfg.sen; $('vapagar').textContent=cfg.apagar; $('personas').checked=cfg.personas;
  $('consirena').checked=cfg.consirena; $('antirrobo').checked=cfg.antirrobo;
  $('franjas').textContent='';
  cfg.franjas.forEach((f,i)=>{
    const b=document.createElement('button'); b.textContent=f.d+' a '+f.h+'  ✕ borrar'; b.className='gris';
    b.onclick=()=>cambiar({franjas:cfg.franjas.filter((_,j)=>j!==i)}); $('franjas').append(b);
  });
}
$('armar').onclick=()=>cambiar({armada:!cfg.armada});
['seg','sen','apagar'].forEach(k=>{$(k).oninput=()=>$('v'+k).textContent=$(k).value;$(k).onchange=()=>cambiar({[k]:+$(k).value})});
$('msg').onchange=()=>cambiar({msg:$('msg').value});
['consirena','antirrobo','personas'].forEach(k=>$(k).onchange=()=>cambiar({[k]:$(k).checked}));
$('agregar').onclick=()=>{const d=$('hd').value,h=$('hh').value;if(d&&h&&d!==h)cambiar({franjas:[...cfg.franjas,{d,h}]})};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('nav button').forEach(o=>o.classList.toggle('act',o===b));
  document.querySelectorAll('.tab').forEach(o=>o.classList.toggle('ver',o.id===b.dataset.t));
});
const orden=tipo=>raiz.child('comando').set({tipo,ts:HORA}).catch(aviso);
$('parar').onclick=()=>rol==='camara'?parar():orden('parar');
$('probar').onclick=()=>rol==='camara'?probar():orden('probar');
function mandarVoz(texto){
  if(!texto)return;
  if(!estadoRemoto||servidor()-estadoRemoto.ts>30000)return $('enviado').textContent='La cámara está desconectada.';
  raiz.child('comando').set({tipo:'decir',texto,ts:HORA}).then(()=>$('enviado').textContent='Enviado: '+texto).catch(aviso);
}
$('enviar').onclick=()=>{mandarVoz($('decir').value.trim());$('decir').value=''};
document.querySelectorAll('.rapida').forEach(b=>b.onclick=()=>mandarVoz(b.textContent));
setInterval(()=>$('reloj').textContent=new Date().toTimeString().slice(0,8),1000);

// ---------- alarma ----------
let audio, osc=null, sonando=false, robando=false, probando=false, turno=0, ultima=0, pausa=0;
function tono(){
  const o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime;
  o.type='square'; o.connect(g); g.connect(audio.destination);
  for(let i=0;i<2;i++){o.frequency.setValueAtTime(900,t+i*.5);o.frequency.linearRampToValueAtTime(1800,t+i*.5+.45)}
  o.start(t); o.stop(t+1); return o;
}
function hablar(fin){
  if(!window.speechSynthesis)return setTimeout(fin,0);
  const u=new SpeechSynthesisUtterance(robando?'Alerta. Intento de robo. Usted está siendo grabado.':cfg.msg);
  u.lang='es-AR'; u.rate=.9;
  let hecho=false; const seguir=()=>{if(!hecho){hecho=true;clearTimeout(limite);fin()}};
  const limite=setTimeout(seguir,12000);
  u.onend=u.onerror=seguir;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
function sirena(){
  audio=audio||new AudioContext(); audio.resume();
  if(sonando)return;
  sonando=true; const mio=++turno, inicio=Date.now(), sigue=()=>mio===turno;
  const vuelta=()=>{
    if(!sigue())return;
    if(Date.now()-inicio>30000)return callar();
    hablar(()=>{
      if(!sigue())return;
      if(!cfg.consirena)return setTimeout(vuelta,1500);
      let n=0; const pitar=()=>{if(!sigue())return; if(n++<4){osc=tono();setTimeout(pitar,1000)}else vuelta()}; pitar();
    });
  };
  vuelta(); publicar();
}
function callar(){
  turno++; sonando=robando=probando=false;
  if(window.speechSynthesis)speechSynthesis.cancel();
  if(osc){try{osc.stop()}catch(e){}osc=null}
  ultima=Date.now(); publicar();
}
function decir(texto){
  if(!activo||!window.speechSynthesis)return;
  if(sonando)callar();
  pausa=Date.now()+10000; // que la alarma no tape el mensaje
  const u=new SpeechSynthesisUtterance(String(texto).slice(0,150)); u.lang='es-AR'; u.rate=.9;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
function parar(){callar();pausa=Date.now()+20000;acum=0;armarEn=Date.now()+20000;base=null}
function probar(){if(!activo)return; probando=true; sirena()}

// ---------- cámara ----------
const video=document.createElement('video'); video.muted=true; video.playsInline=true;
const chico=document.createElement('canvas'), ix=chico.getContext('2d',{willReadFrequently:true});
chico.width=160; chico.height=120;
let zona={x:160,y:200,w:320,h:240}, ini=null, activo=false, previo=null, nivel=false, acum=0, antes=0, visto=0, armarEn=0, base=null, texto='Iniciando';
try{zona=JSON.parse(guardado('zona'))||zona}catch(e){}
const punto=e=>{const r=c.getBoundingClientRect();return{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}};
c.onpointerdown=e=>{ini=punto(e);c.setPointerCapture(e.pointerId)};
c.onpointermove=e=>{if(!ini)return;const p=punto(e);
  if(Math.abs(p.x-ini.x)>20&&Math.abs(p.y-ini.y)>20)zona={x:Math.min(p.x,ini.x),y:Math.min(p.y,ini.y),w:Math.abs(p.x-ini.x),h:Math.abs(p.y-ini.y)}};
c.onpointerup=()=>{ini=null;guardar('zona',JSON.stringify(zona))};

function enHorario(){
  if(!cfg.franjas.length)return true;
  const n=new Date().toTimeString().slice(0,5);
  return cfg.franjas.some(f=>f.d<f.h?n>=f.d&&n<f.h:n>=f.d||n<f.h);
}
function dibujar(){
  x.drawImage(video,0,0,c.width,c.height);
  x.lineWidth=4; x.strokeStyle=nivel?'red':'yellow'; x.strokeRect(zona.x,zona.y,zona.w,zona.h);
  requestAnimationFrame(dibujar);
}
function medir(){
  ix.drawImage(video,0,0,160,120);
  const d=ix.getImageData(0,0,160,120).data, gris=new Float32Array(19200);
  let media=0;
  for(let i=0;i<19200;i++){gris[i]=(d[i*4]+d[i*4+1]+d[i*4+2])/3;media+=gris[i]/19200}
  for(let i=0;i<19200;i++)gris[i]-=media;
  let cambio=0,total=0;
  if(previo){
    const zx=zona.x*160/c.width, zy=zona.y*120/c.height, zw=zona.w*160/c.width, zh=zona.h*120/c.height;
    for(let py=0;py<120;py++)for(let px=0;px<160;px++){
      if(px<zx||px>zx+zw||py<zy||py>zy+zh)continue;
      total++; if(Math.abs(gris[py*160+px]-previo[py*160+px])>18)cambio++;
    }
  }
  previo=gris;
  return total?cambio*100/total:0;
}
let modelo=null, detector='';
const grande=document.createElement('canvas'); grande.width=640; grande.height=480;
async function cargarDetector(){
  try{detector=' · cargando detector'; modelo=await cocoSsd.load({base:'lite_mobilenet_v2'}); detector=''}
  catch(e){detector=' · sin detector: uso movimiento'}
}
async function hayPersona(){
  grande.getContext('2d').drawImage(video,0,0,640,480);
  const zx=zona.x*640/c.width, zy=zona.y*480/c.height, zw=zona.w*640/c.width, zh=zona.h*480/c.height;
  return (await modelo.detect(grande,10,.45)).some(d=>{
    if(d.class!=='person')return false;
    const [bx,by,bw,bh]=d.bbox;
    const w=Math.max(0,Math.min(bx+bw,zx+zw)-Math.max(bx,zx)), h=Math.max(0,Math.min(by+bh,zy+zh)-Math.max(by,zy));
    return w*h>.25*Math.min(bw*bh,zw*zh);
  });
}
async function ciclo(){
 try{
  const pct=medir(), activa=cfg.armada&&enHorario(), espera=Date.now()<pausa;
  const mueve=activa&&!espera&&pct>=11-cfg.sen;
  const porPersona=cfg.personas&&modelo;
  let presente=mueve;
  if(porPersona){
    // el detector solo trabaja si algo se movió, ya había alguien o está sonando
    presente=activa&&!espera&&(mueve||sonando||Date.now()-visto<5000)&&await hayPersona();
  }
  const ahora=Date.now(), dt=antes?Math.min(ahora-antes,2000)/1000:0; antes=ahora;
  nivel=presente;
  if(presente){acum+=dt;visto=ahora}else if(ahora-visto>2000||!activa)acum=0;
  if(sonando&&!robando&&!probando&&ahora-visto>cfg.apagar*1000){callar();acum=0}
  texto=sonando?'ALARMA SONANDO':!cfg.armada?'Vigilancia pausada':!activa?'Fuera de horario':espera?'En pausa...':'Vigilando';
  $('estado').textContent=texto+(activa&&!espera&&!sonando?' · '+(porPersona?(presente?'persona':'sin personas'):pct.toFixed(0)+'%')+' · '+acum.toFixed(0)+' de '+cfg.seg+' s':'')+detector;
  if(presente&&!sonando&&acum>=cfg.seg&&ahora-ultima>10000){
    visto=ahora; sirena(); evento(porPersona?'persona en la zona':'movimiento en la zona'); acum=0;
  }
  document.body.classList.toggle('alerta',sonando);
 }catch(e){aviso(e)}
  setTimeout(ciclo,250);
}
// secuencia de 3 fotos; cada una se sube apenas se saca
function foto(){
  const f=document.createElement('canvas'); f.width=480; f.height=Math.round(480*c.height/c.width);
  f.getContext('2d').drawImage(video,0,0,f.width,f.height);
  return f.toDataURL('image/jpeg',.6);
}
function evento(motivo){
  const lista=raiz.child('eventos'), nuevo=lista.push();
  nuevo.set({ts:HORA,motivo,fotos:{a:foto()}}).catch(aviso);
  ['b','c'].forEach((k,i)=>setTimeout(()=>nuevo.child('fotos/'+k).set(foto()).catch(aviso),2000*(i+1)));
  lista.once('value').then(s=>{
    const claves=[]; s.forEach(n=>{claves.push(n.key)});
    claves.slice(0,-30).forEach(k=>lista.child(k).remove());
  }).catch(aviso);
}
function publicar(){if(activo)raiz.child('estado').set({ts:HORA,texto:sonando?'ALARMA SONANDO':texto,sonando}).catch(aviso)}

// ---------- antirrobo ----------
function robo(motivo){
  if(!activo||!cfg.antirrobo||Date.now()<armarEn||robando)return;
  callar(); robando=true; sirena(); evento(motivo);
}
window.addEventListener('devicemotion',e=>{
  const a=e.accelerationIncludingGravity;
  if(!a||a.x===null)return;
  if(!activo||Date.now()<armarEn){base=null;return}
  if(!base){base=[a.x,a.y,a.z];return}
  if(Math.hypot(a.x-base[0],a.y-base[1],a.z-base[2])>2.5)robo('movieron la cámara');
});
if(navigator.getBattery)navigator.getBattery().then(b=>b.addEventListener('chargingchange',()=>{if(!b.charging)robo('desenchufaron la cámara')}));

async function pantalla(){try{await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&activo)pantalla()});
$('iniciar').onclick=async()=>{
  $('iniciar').disabled=true;
  try{
    audio=audio||new AudioContext();
    if(window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(''));
    video.srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:960}}});
    await video.play();
    c.width=video.videoWidth; c.height=video.videoHeight;
    if(zona.x+zona.w>c.width||zona.y+zona.h>c.height)zona={x:c.width/4,y:c.height/3,w:c.width/2,h:c.height/2};
    await audio.resume();
    activo=true; armarEn=Date.now()+20000; $('iniciar').textContent='Cámara encendida';
    pantalla(); dibujar(); cargarDetector(); ciclo(); publicar(); setInterval(publicar,5000);
    // órdenes del control remoto: se ignoran las anteriores al arranque
    const desde=servidor();
    raiz.child('comando').on('value',s=>{
      const o=s.val(); if(!o||o.ts<desde)return;
      if(o.tipo==='parar')parar(); if(o.tipo==='probar')probar(); if(o.tipo==='decir')decir(o.texto);
    },aviso);
  }catch(e){aviso(e);$('iniciar').disabled=false}
};
