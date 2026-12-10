const $ = id => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const profiles = {
  standard:{name:"2.0L Inline-4",layout:"Inline",cyl:4,induction:"Naturally aspirated",fuel:"Petrol · 95 RON",fuelType:"Petrol",gears:6,torque:190,idle:850,redline:6500,boost:1,art:"I4"},
  sport:{name:"4.0L V8",layout:"V",cyl:8,induction:"Turbocharged",fuel:"Petrol · 98 RON",fuelType:"Petrol",gears:7,torque:650,idle:850,redline:8000,boost:1.6,art:"V8"}
};
let engine={...profiles.standard}, gear=-1, speed=0, rpm=850;
let pedalValues={clutch:0,brake:0,gas:0}, activePedal=null, activePointer=null, draggingShifter=false;
let shiftPositions = {};
const gearLabel = () => gear===-1 ? "N" : gear===0 ? "R" : String(gear);
const maxGear = () => engine.gears;

function svgEl(tag,attrs={},textValue=""){const el=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));if(textValue)el.textContent=textValue;return el;}
function drawGauge(tickId,labelId,max,step,redFrom){
 const ticks=$(tickId),labels=$(labelId);ticks.replaceChildren();labels.replaceChildren();
 for(let value=0;value<=max+0.001;value+=step){
  const angle=(135+270*value/max)*Math.PI/180;
  const major=Math.abs(value/step%2)<.01;
  const rOuter=133,rInner=major?116:123;
  const x1=160+Math.cos(angle)*rOuter,y1=160+Math.sin(angle)*rOuter;
  const x2=160+Math.cos(angle)*rInner,y2=160+Math.sin(angle)*rInner;
  ticks.appendChild(svgEl("line",{x1,y1,x2,y2,class:"gauge-tick"+(major?" major":"")+(value>=redFrom?" red":"")}));
  if(major){const tx=160+Math.cos(angle)*96,ty=160+Math.sin(angle)*96+5;labels.appendChild(svgEl("text",{x:tx,y:ty,class:"gauge-number"},String(Math.round(value))));}
 }
}
drawGauge("speedTicks","speedNumbers",320,10,280);
drawGauge("rpmTicks","rpmNumbers",8,0.5,6.5);

function setNeedle(id,value,max){
 const angle=-135+270*Math.max(0,Math.min(1,value/max));
 $(id).style.transform=`rotate(${angle}deg)`;
}
function updatePedal(id,value){
 value=Math.max(0,Math.min(100,value));
 pedalValues[id]=value;
 $(id+"Value").textContent=Math.round(value)+"%";
 const plate=document.querySelector(`[data-pedal="${id}"] .pedal-plate`);
 const arm=document.querySelector(`[data-pedal="${id}"] .pedal-arm`);
 // A downward thumb movement presses the pedal; releasing the pointer returns it to rest.
 plate.style.top=`${8+value*.72}px`;
 arm.style.transform=`scaleY(${1+value*.003})`;
 if(id==="clutch"){
  $("clutchIndicator").style.left=value+"%";
  const inBite=value>=40&&value<=55;
  $("clutchStatus").textContent=inBite?"BITING POINT":value>55?"CLUTCH PRESSED":value>0?"PARTIALLY RELEASED":"CLUTCH OUT";
  $("biteMessage").textContent=inBite?"● Biting point reached — friction zone active.":"Biting point zone: approximately 40–55% pedal travel.";
 }
}
function pedalFromPointer(card,e){
 const well=card.querySelector(".pedal-well"),r=well.getBoundingClientRect();
 const value=((e.clientY-r.top)/r.height)*100;
 updatePedal(card.dataset.pedal,value);
}
document.querySelectorAll(".pedal-unit").forEach(card=>{
 card.addEventListener("pointerdown",e=>{
  activePedal=card;activePointer=e.pointerId;card.setPointerCapture(e.pointerId);pedalFromPointer(card,e);
 });
 card.addEventListener("pointermove",e=>{if(activePedal===card&&activePointer===e.pointerId)pedalFromPointer(card,e);});
 const release=e=>{if(activePedal===card&&activePointer===e.pointerId){updatePedal(card.dataset.pedal,0);activePedal=null;activePointer=null;}};
 card.addEventListener("pointerup",release);card.addEventListener("pointercancel",release);card.addEventListener("lostpointercapture",()=>{if(activePedal===card){updatePedal(card.dataset.pedal,0);activePedal=null;activePointer=null;}});
});

function buildGate(){
 const frame=$("shifterFrame"),rails=$("shiftRails"),grid=$("gearGrid");
 rails.replaceChildren();grid.replaceChildren();
 const count=engine.gears, columns=Math.ceil(count/2);
 // The H gate uses pairs: 1/2, 3/4, 5/6, 7/8, 9/R. The final lower slot is reverse.
 const totalCols=Math.max(3,columns);
 grid.style.gridTemplateColumns=`repeat(${totalCols},1fr)`;
 const width=100/totalCols;
 shiftPositions={N:{x:50,y:50}};
 for(let col=0;col<totalCols;col++){
   const forward=col*2+1,back=col*2+2;
   const topSlot=forward<=count?String(forward):null;
   const bottomSlot=back<=count?String(back):(col===columns-1?"R":null);
   const top=document.createElement("div");top.className="gear-slot"+(!topSlot?" empty":"");top.textContent=topSlot||"";
   const bottom=document.createElement("div");bottom.className="gear-slot bottom"+(!bottomSlot?" empty":"");bottom.textContent=bottomSlot||"";
   grid.append(top,bottom);
   const x=(col+.5)*width;
   if(topSlot)shiftPositions[topSlot]={x,y:24};
   if(bottomSlot)shiftPositions[bottomSlot]={x,y:76};
 }
 const svg=svgEl("svg",{viewBox:"0 0 400 196",preserveAspectRatio:"none"});
 const path=[];
 for(let col=0;col<totalCols;col++){
  const x=(col+.5)*400/totalCols;
  path.push(`M ${x} 24 V 172`);
  if(col<totalCols-1)path.push(`M ${x} 98 H ${(col+1.5)*400/totalCols}`);
 }
 svg.appendChild(svgEl("path",{d:path.join(" "),class:"rail-path"}));
 rails.appendChild(svg);
 $("shifterFrame").style.setProperty("--cols",totalCols);
 positionShifter();
}
function positionShifter(){
 const key=gear===-1?"N":gear===0?"R":String(gear);
 const p=shiftPositions[key]||shiftPositions.N;
 $("shifterStick").style.left=`calc(${p.x}% - 26px)`;
 $("shifterStick").style.top=`calc(${p.y}% - 39px)`;
 $("ballGear").textContent=key;
}
function nearestGate(clientX,clientY){
 const rect=$("shifterFrame").getBoundingClientRect();
 const x=(clientX-rect.left)/rect.width*100,y=(clientY-rect.top)/rect.height*100;
 let best="N",bestDist=Infinity;
 for(const [key,p] of Object.entries(shiftPositions)){
  const dx=(p.x-x)*.85,dy=(p.y-y)*.72,d=Math.hypot(dx,dy);
  if(d<bestDist){bestDist=d;best=key;}
 }
 return bestDist<46?best:null;
}
function setGear(next){
 if(next===gear)return true;
 if(pedalValues.clutch<75){$("shifterInstruction").textContent="Press the clutch at least 75% to move the gear lever.";positionShifter();return false;}
 if(next===0&&speed>1){$("shifterInstruction").textContent="Stop the vehicle before selecting reverse.";positionShifter();return false;}
 if(next>0&&next>maxGear())return false;
 gear=next;updateGearUI();return true;
}
function updateGearUI(){
 const g=gearLabel();
 $("currentGear").textContent=g;$("teleGear").textContent=g;$("buttonGear").textContent=g;
 $("shifterInstruction").textContent=g==="N"?"N · Neutral — move the lever left/right, then forward for 1st.":g==="R"?"R · Reverse selected.":`${g} · ${ordinal(g)} gear selected.`;
 positionShifter();
}
function ordinal(n){return n===1?"1st":n===2?"2nd":n===3?"3rd":n+"th";}
$("shifterStick").addEventListener("pointerdown",e=>{
 draggingShifter=true;$("shifterStick").classList.add("dragging");$("shifterStick").setPointerCapture(e.pointerId);
});
$("shifterStick").addEventListener("pointermove",e=>{
 if(!draggingShifter)return;
 const rect=$("shifterFrame").getBoundingClientRect();
 const x=Math.max(0,Math.min(100,(e.clientX-rect.left)/rect.width*100));
 const y=Math.max(0,Math.min(100,(e.clientY-rect.top)/rect.height*100));
 $("shifterStick").style.left=`calc(${x}% - 26px)`;$("shifterStick").style.top=`calc(${y}% - 39px)`;
});
function finishShifter(e){
 if(!draggingShifter)return;
 draggingShifter=false;$("shifterStick").classList.remove("dragging");
 const nearest=nearestGate(e.clientX,e.clientY);
 if(nearest!==null){const next=nearest==="N"?-1:nearest==="R"?0:Number(nearest);setGear(next);}
 else positionShifter();
}
$("shifterStick").addEventListener("pointerup",finishShifter);
$("shifterStick").addEventListener("pointercancel",()=>{draggingShifter=false;$("shifterStick").classList.remove("dragging");positionShifter();});
$("shifterStick").addEventListener("keydown",e=>{
 if(e.key==="ArrowLeft")setGear(Math.max(-1,gear-2));
 if(e.key==="ArrowRight")setGear(Math.min(maxGear(),gear+2));
 if(e.key==="ArrowUp")setGear(Math.min(maxGear(),gear+1));
 if(e.key==="ArrowDown")setGear(Math.max(-1,gear-1));
});

function applyEngine(config){
 engine={...config};
 $("engineName").textContent=engine.name;$("engineInduction").textContent=engine.induction;
 $("engineFuel").textContent=engine.fuel;$("engineGears").textContent=engine.gears+"-speed manual";
 $("engineIllustration").querySelector("span").textContent=engine.art;
 $("teleTorque").textContent=engine.torque+" Nm";
 if(gear>engine.gears)gear=-1;
 buildGate();updateGearUI();
}
function makeCustom(){
 const layout=$("layout").value,cyl=Number($("cylinders").value),gears=Number($("gearCount").value);
 const fuelType=$("fuel").value,induction=$("induction").value;
 const inductionFactor={"Naturally aspirated":1,"Turbocharged":1.35,"Twin-turbocharged":1.55,"Supercharged":1.4}[induction];
 const fuelFactor={Petrol:1,Diesel:1.12,Ethanol:1.05,Methanol:1.1,LPG:.9,CNG:.88}[fuelType];
 const torque=Math.round(cyl*48*inductionFactor*fuelFactor);
 const redline=fuelType==="Diesel"?4800:fuelType==="Methanol"?7800:7000;
 const name=`${layout} ${cyl}-cylinder`;
 const fuel=fuelType+(fuelType==="Petrol"?" · 98 RON":"");
 $("builderSummary").textContent=`${layout} ${cyl} · ${induction} · ${fuelType} · ${gears}-speed`;
 applyEngine({name,art:layout==="Inline"?"I"+cyl:layout==="Boxer"?"B"+cyl:layout+cyl,induction,fuel,gears,torque,idle:fuelType==="Diesel"?750:850,redline,boost:inductionFactor});
}
function chooseProfile(which){
 document.querySelectorAll(".profile-tab").forEach(b=>b.classList.toggle("active",b.dataset.profile===which));
 $("customBuilder").classList.toggle("hidden",which!=="custom");
 if(which==="custom"){makeCustom();return;}
 applyEngine(profiles[which]);
}
document.querySelectorAll(".profile-tab").forEach(b=>b.addEventListener("click",()=>chooseProfile(b.dataset.profile)));
["layout","cylinders","gearCount","fuel","induction"].forEach(id=>$(id).addEventListener("change",makeCustom));

$("openSettings").addEventListener("click",()=>$("settingsDialog").showModal());
$("closeSettings").addEventListener("click",()=>$("settingsDialog").close());
document.querySelectorAll(".nav-item").forEach(btn=>btn.addEventListener("click",()=>{
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b===btn));
 const tab=btn.dataset.tab;
 if(tab==="engine")$("enginePanel").scrollIntoView({behavior:"smooth",block:"center"});
 else if(tab==="settings")$("settingsDialog").showModal();
 else window.scrollTo({top:0,behavior:"smooth"});
}));
$("buttonMode").addEventListener("change",e=>{
 $("buttonShifter").classList.toggle("hidden",!e.target.checked);
 $("shifterFrame").classList.toggle("hidden",e.target.checked);
});
$("hintsMode").addEventListener("change",e=>{$("shifterInstruction").classList.toggle("hidden",!e.target.checked);$("biteMessage").classList.toggle("hidden",!e.target.checked);});
$("gearUp").addEventListener("click",()=>setGear(Math.min(maxGear(),gear+1)));
$("gearDown").addEventListener("click",()=>setGear(Math.max(-1,gear-1)));
$("reset").addEventListener("click",()=>{
 speed=0;rpm=engine.idle;gear=-1;Object.keys(pedalValues).forEach(id=>updatePedal(id,0));updateGearUI();
});

function simulate(){
 const c=pedalValues.clutch/100,b=pedalValues.brake/100,t=pedalValues.gas/100;
 const ratio=gear>0?Math.max(.55,3.8*Math.pow(.78,gear-1)):0;
 let drive=0;
 if(gear>0)drive=t*(engine.torque/190)*ratio*.42*(1-c)*engine.boost;
 else if(gear===0)drive=-t*1.1*(1-c);
 const dt=.05;
 speed=Math.max(0,Math.min(320,speed+(drive-b*8-.035-speed*.007)*dt*2.7));
 const linked=engine.idle+speed*ratio*30;
 const free=engine.idle+t*(engine.redline-engine.idle)*.82;
 rpm=gear>0&&c<.95?Math.max(engine.idle,Math.min(engine.redline,linked*(1-c)+free*c)):Math.max(engine.idle,Math.min(engine.redline,free));
 setNeedle("speedNeedle",speed,320);setNeedle("rpmNeedle",rpm,engine.redline);
 $("digitalSpeed").textContent=Math.round(speed);$("teleSpeed").textContent=Math.round(speed);
 $("teleRpm").textContent=Math.round(rpm).toLocaleString();
 $("telePower").textContent=Math.round(engine.torque*rpm/7127)+" hp";
 $("driveState").textContent=b>0.04?"BRAKING":speed>1?"VEHICLE MOVING":t>0.04?"ENGINE REVVING":"READY";
}
function updateClock(){const now=new Date();const time=now.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});$("clock").textContent=time;$("dashClock").textContent=time;}
updateClock();setInterval(updateClock,1000);
applyEngine(engine);updateGearUI();setInterval(simulate,50);
