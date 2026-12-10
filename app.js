const $=id=>document.getElementById(id);
const profiles={
 daily:{title:"2.0L Inline-4",sub:"Naturally aspirated · Petrol",speeds:6,torque:190,idle:850,redline:6500,ratio:1,induction:"Naturally aspirated",fuel:"Petrol",cyl:4,layout:"Inline"},
 diesel:{title:"3.0L Inline-6",sub:"Turbocharged · Diesel",speeds:8,torque:520,idle:750,redline:4800,ratio:1.3,induction:"Turbocharged",fuel:"Diesel",cyl:6,layout:"Inline"},
 v8:{title:"4.0L V8",sub:"Turbocharged · Petrol (98 RON)",speeds:7,torque:650,idle:850,redline:8000,ratio:1.65,induction:"Turbocharged",fuel:"Petrol",cyl:8,layout:"V"}
};
let engine={...profiles.daily},gear=-1,speed=0,rpm=850,pedals={clutch:0,brake:0,gas:0},dragPedal=null,dragShifter=false;
const positions={1:[.254,.315],2:[.254,.74],3:[.5,.315],4:[.5,.74],5:[.746,.315],6:[.746,.74],7:[.93,.315],8:[.93,.74],9:[.07,.315],R:[.07,.74],N:[.5,.52]};
function makeGauge(ticksId,labelsId,max,step,redFrom){
 const ticks=$(ticksId),labels=$(labelsId);ticks.innerHTML="";labels.innerHTML="";
 for(let v=0;v<=max;v+=step){
  const a=(-135+270*v/max)*Math.PI/180,r1=119,r2=v% (step*2)===0?105:112;
  const x1=150+Math.cos(a)*r1,y1=150+Math.sin(a)*r1,x2=150+Math.cos(a)*r2,y2=150+Math.sin(a)*r2;
  const line=document.createElementNS("http://www.w3.org/2000/svg","line");
  line.setAttribute("x1",x1);line.setAttribute("y1",y1);line.setAttribute("x2",x2);line.setAttribute("y2",y2);line.setAttribute("class","tick"+(v>=redFrom?" red":"")+(v% (step*2)===0?" major":""));ticks.appendChild(line);
  if(v%(step*2)===0){const tx=150+Math.cos(a)*88,ty=150+Math.sin(a)*88+5;const t=document.createElementNS("http://www.w3.org/2000/svg","text");t.setAttribute("x",tx);t.setAttribute("y",ty);t.setAttribute("class","gauge-number");t.textContent=String(v);labels.appendChild(t);}
 }
}
makeGauge("speedTicks","speedLabels",320,20,280);makeGauge("rpmTicks","rpmLabels",9,1,7);
function gearLabel(){return gear===-1?"N":gear===0?"R":String(gear)}
function updateGear(){const g=gearLabel();["gearDigital","teleGear","buttonGear"].forEach(id=>$(id).textContent=g);$("shifterHint").textContent=g==="N"?"N · Neutral":g==="R"?"R · Reverse":`${g} · ${g}${g==="1"?"st":g==="2"?"nd":g==="3"?"rd":"th"} gear`;positionKnob();}
function maxForward(){return engine.speeds}
function selectGear(g){
 if(g < -1 || g>maxForward())return;
 if(g!==gear&&pedals.clutch<75){$("shifterHint").textContent="Press clutch 75%+ to change gear";positionKnob();return;}
 if(g===0&&speed>2){$("shifterHint").textContent="Stop before selecting reverse";positionKnob();return;}
 gear=g;updateGear();
}
function currentPosition(){return positions[gear===-1?"N":gear===0?"R":gear]||positions.N}
function positionKnob(){const p=currentPosition();$("shiftKnob").style.left=`calc(${p[0]*100}% - 22px)`;$("shiftKnob").style.top=`calc(${p[1]*100}% - 22px)`;}
function updatePedal(id,v){v=Math.max(0,Math.min(100,v));pedals[id]=v;$(`${id}Value`).textContent=Math.round(v)+"%";const el=document.querySelector(`[data-pedal="${id}"] .pedal-metal`);el.style.top=`${100-65-(v*.72)}%`;if(id==="clutch"){$("clutchMarker").style.left=v+"%";$("clutchFeedback").textContent=v>=40&&v<=55?"BITING POINT":v>55?"CLUTCH PRESSED":v>0?"CLUTCH PARTLY RELEASED":"CLUTCH RELEASED";$("biteText").textContent=v>=40&&v<=55?"● Biting point reached": "Biting point zone: approximately 40–55%";}}
document.querySelectorAll(".pedal-control").forEach(card=>{
 const id=card.dataset.pedal;
 const move=e=>{if(!dragPedal||dragPedal!==id)return;const r=card.querySelector(".pedal-track").getBoundingClientRect();const val=(r.bottom-e.clientY)/r.height*100;updatePedal(id,val);};
 card.addEventListener("pointerdown",e=>{dragPedal=id;card.setPointerCapture(e.pointerId);move(e);});
 card.addEventListener("pointermove",move);
 card.addEventListener("pointerup",()=>dragPedal=null);
 card.addEventListener("pointercancel",()=>dragPedal=null);
});
function knobMove(e){
 const board=$("shifterBoard")||$("shiftGate").parentElement;
 const r=board.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
 let nearest="N",dist=Infinity;
 for(const [k,p] of Object.entries(positions)){if(k!=="N"&&Number(k)>maxForward())continue;const d=Math.hypot((p[0]-x)*1.1,p[1]-y);if(d<dist){dist=d;nearest=k;}}
 if(dist<.25){const g=nearest==="N"?-1:nearest==="R"?0:Number(nearest);selectGear(g);}
}
$("shiftKnob").addEventListener("pointerdown",e=>{dragShifter=true;$("shiftKnob").setPointerCapture(e.pointerId);});
$("shiftKnob").addEventListener("pointermove",e=>{if(dragShifter)knobMove(e);});
$("shiftKnob").addEventListener("pointerup",()=>{dragShifter=false;positionKnob();});
$("shiftKnob").addEventListener("pointercancel",()=>{dragShifter=false;positionKnob();});
$("shiftKnob").addEventListener("keydown",e=>{if(e.key==="ArrowUp")selectGear(Math.min(maxForward(),gear+1));if(e.key==="ArrowDown")selectGear(Math.max(-1,gear-1));});
function setEngine(e){engine={...e};$("engineTitle").textContent=engine.title;$("engineSubtitle").textContent=engine.sub;$("engineGearbox").textContent=engine.speeds+"-speed manual";$("teleTorque").textContent=engine.torque+" Nm";if(gear>engine.speeds)gear=-1;updateGear();}
function customEngine(){
 const layout=$("layout").value,cyl=+$("cylinders").value,speeds=+$("speeds").value,fuel=$("fuel").value,induction=$("induction").value;
 const mult={"Naturally aspirated":1,"Turbocharged":1.35,"Twin-turbocharged":1.55,"Supercharged":1.4}[induction],fuelMult={Petrol:1,Diesel:1.12,Ethanol:1.05,Methanol:1.1,LPG:.9,CNG:.88}[fuel],torque=Math.round(cyl*48*mult*fuelMult),redline=fuel==="Diesel"?4800:fuel==="Methanol"?7800:7000;
 $("builderResult").textContent=`${layout} ${cyl} · ${induction} · ${fuel} · ${speeds}-speed`;
 setEngine({title:`${layout} ${cyl}-cylinder`,sub:`${induction} · ${fuel}`,speeds,torque,idle:fuel==="Diesel"?750:850,redline});
 $("engineArt").textContent=layout==="Inline"?"I"+cyl:layout==="Boxer"?"B"+cyl:layout+cyl;
}
$("profile").addEventListener("change",()=>{const v=$("profile").value;$("builder").classList.toggle("hidden",v!=="custom");if(v==="custom")customEngine();else{$("engineArt").textContent=v==="v8"?"V8":v==="diesel"?"I6":"I4";setEngine(profiles[v]);}});
["layout","cylinders","speeds","fuel","induction"].forEach(id=>$(id).addEventListener("change",customEngine));
$("settingsOpen").onclick=$("settingsOpen2").onclick=()=>$("settings").showModal();$("settingsClose").onclick=()=>$("settings").close();
$("buttonMode").addEventListener("change",e=>$("buttonGearControls").classList.toggle("hidden",!e.target.checked));
$("up").onclick=()=>selectGear(Math.min(maxForward(),gear+1));$("down").onclick=()=>selectGear(Math.max(-1,gear-1));
$("reset").onclick=()=>{speed=0;rpm=engine.idle;gear=-1;Object.keys(pedals).forEach(k=>updatePedal(k,0));updateGear();};
function tick(){
 const dt=.05,c=pedals.clutch/100,b=pedals.brake/100,t=pedals.gas/100;
 let drive=gear>0?t*(engine.torque/190)*(.9+2.6/gear)*(1-c)*engine.ratio:gear===0?-t*1.1*(1-c):0;
 speed=Math.max(0,Math.min(320,speed+(drive-b*8-.035-speed*.008)*dt*2.6));
 const ratio=gear>0?Math.max(.55,3.7*Math.pow(.79,gear-1)):0;
 rpm=gear>0&&c<.95?Math.max(engine.idle,Math.min(engine.redline,(engine.idle+speed*ratio*30)*(1-c)+(engine.idle+t*(engine.redline-engine.idle)*.8)*c)):Math.max(engine.idle,Math.min(engine.redline,engine.idle+t*(engine.redline-engine.idle)*.8));
 const speedAngle=-45+270*Math.min(speed/320,1),rpmAngle=-45+270*Math.min(rpm/engine.redline,1);
 $("speedNeedle").style.transform=`rotate(${speedAngle}deg)`;$("rpmNeedle").style.transform=`rotate(${rpmAngle}deg)`;
 $("digitalSpeed").textContent=Math.round(speed);$("teleSpeed").textContent=Math.round(speed);$("teleRpm").textContent=Math.round(rpm).toLocaleString();
 const hp=Math.round(engine.torque*rpm/7127);$("telePower").textContent=hp+" hp";
 $("driveState").textContent=speed>1?"VEHICLE MOVING":pedals.gas>5?"ENGINE RUNNING":"IGNITION ON";
}
function clock(){const d=new Date();$("clock").textContent=d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});$("timeRead").textContent=$("clock").textContent;}
setEngine(engine);updateGear();clock();setInterval(clock,1000);setInterval(tick,50);
