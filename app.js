const $ = id => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const profiles = {
 standard:{name:"2.0L Inline-4",layout:"Inline",cyl:4,litres:2.0,induction:"Naturally aspirated",fuel:"Petrol · 95 RON",fuelType:"Petrol",gears:6,torque:190,idle:850,redline:6500,mass:1420,art:"I4"},
 sport:{name:"4.0L V8",layout:"V",cyl:8,litres:4.0,induction:"Twin-turbocharged",fuel:"Petrol · 98 RON",fuelType:"Petrol",gears:7,torque:650,idle:850,redline:7800,mass:1580,art:"V8"}
};
let engine={...profiles.standard},gear=-1,speed=0,rpm=850,odo=158.0;
let coolant=88,engineTemp=90,oilTemp=94,oilPressure=2.2,engineDamage=0,stalled=false;
let pedalValues={clutch:0,brake:0,gas:0};
const activePedals=new Map();
let draggingShifter=false,shifterPointer=null,shiftPositions={};
let lastTick=performance.now();
function svgEl(tag,attrs={},txt=""){const el=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));if(txt)el.textContent=txt;return el;}
function drawGauge(tickId,labelId,max,step,redFrom){
 const ticks=$(tickId),labels=$(labelId);ticks.replaceChildren();labels.replaceChildren();
 for(let value=0;value<=max+.001;value+=step){
  const a=(135+270*value/max)*Math.PI/180,major=Math.abs(value/step%2)<.01;
  const r1=133,r2=major?116:123,x1=160+Math.cos(a)*r1,y1=160+Math.sin(a)*r1,x2=160+Math.cos(a)*r2,y2=160+Math.sin(a)*r2;
  ticks.appendChild(svgEl("line",{x1,y1,x2,y2,class:"gauge-tick"+(major?" major":"")+(value>=redFrom?" red":"")}));
  if(major){const tx=160+Math.cos(a)*96,ty=160+Math.sin(a)*96+5;labels.appendChild(svgEl("text",{x:tx,y:ty,class:"gauge-number"},String(Math.round(value))));}
 }
}
drawGauge("speedTicks","speedNumbers",320,10,280);drawGauge("rpmTicks","rpmNumbers",8,.5,6.5);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function setNeedle(id,v,max){$(id).style.transform=`rotate(${-135+270*clamp(v/max,0,1)}deg)`;}
const gearLabel=()=>gear===-1?"N":gear===0?"R":String(gear);
const maxGear=()=>engine.gears;
function ordinal(n){return n===1?"1st":n===2?"2nd":n===3?"3rd":n+"th";}
function gearRatios(){
 const n=engine.gears;
 if(n===1)return [3.20];
 const first=engine.fuelType==="Diesel"?3.45:3.60;
 const last=n>=8?.68:.62;
 return Array.from({length:n},(_,i)=>first*Math.pow(last/first,i/(n-1)));
}
function gearRatio(g){return g>0?gearRatios()[g-1]:0;}

function updatePedal(id,value){
 value=clamp(value,0,100);pedalValues[id]=value;$(id+"Value").textContent=Math.round(value)+"%";
 const unit=document.querySelector(`[data-pedal="${id}"]`);
 unit.querySelector(".pedal-plate").style.top=`${8+value*.82}px`;
 unit.querySelector(".pedal-arm").style.transform=`scaleY(${1+value*.003})`;
 if(id==="clutch"){
  $("clutchIndicator").style.left=value+"%";
  const bite=value>=40&&value<=55;
  $("clutchStatus").textContent=bite?"BITING POINT":value>55?"CLUTCH PRESSED":value>0?"PARTIALLY RELEASED":"CLUTCH OUT";
  $("biteMessage").textContent=bite?"● Biting point reached — clutch is transferring torque.":"Biting point zone: approximately 40–55% pedal travel.";
 }
}
function pedalValueFromPointer(card,e){
 const r=card.querySelector(".pedal-well").getBoundingClientRect();
 updatePedal(card.dataset.pedal,clamp((e.clientY-r.top)/r.height*100,0,100));
}
// Independent pointer tracking: a pedal and the shifter (or two pedals) can be held simultaneously.
document.querySelectorAll(".pedal-unit").forEach(card=>{
 card.addEventListener("pointerdown",e=>{activePedals.set(e.pointerId,card);card.setPointerCapture(e.pointerId);pedalValueFromPointer(card,e);});
 card.addEventListener("pointermove",e=>{if(activePedals.get(e.pointerId)===card)pedalValueFromPointer(card,e);});
 const end=e=>{if(activePedals.get(e.pointerId)===card){updatePedal(card.dataset.pedal,0);activePedals.delete(e.pointerId);}};
 card.addEventListener("pointerup",end);card.addEventListener("pointercancel",end);card.addEventListener("lostpointercapture",end);
});

function buildGate(){
 const rails=$("shiftRails"),grid=$("gearGrid");
 rails.replaceChildren();grid.replaceChildren();
 const cols=Math.ceil((engine.gears+1)/2);
 grid.style.gridTemplateColumns=`repeat(${cols},1fr)`;
 grid.style.gridTemplateRows="1fr 1fr";
 grid.style.gridAutoFlow="column";
 shiftPositions={N:{x:50,y:50}};
 for(let col=0;col<cols;col++){
  const topGear=1+2*col;
  const bottomGear=2+2*col;
  const topLabel=topGear<=engine.gears?String(topGear):"";
  const bottomLabel=bottomGear<=engine.gears?String(bottomGear):(col===cols-1?"R":"");
  const top=document.createElement("div");
  top.className="gear-slot"+(!topLabel?" empty":"");
  top.textContent=topLabel;
  const bottom=document.createElement("div");
  bottom.className="gear-slot bottom"+(!bottomLabel?" empty":"");
  bottom.textContent=bottomLabel;
  grid.append(top,bottom);
  const x=(col+.5)*100/cols;
  if(topLabel)shiftPositions[topLabel]={x,y:22};
  if(bottomLabel)shiftPositions[bottomLabel]={x,y:78};
 }
 const svg=svgEl("svg",{viewBox:"0 0 400 218",preserveAspectRatio:"none"});
 const paths=[];
 for(let col=0;col<cols;col++)paths.push(`M ${(col+.5)*400/cols} 48 V 170`);
 paths.push("M 24 109 H 376");
 svg.appendChild(svgEl("path",{d:paths.join(" "),class:"rail-path"}));
 rails.appendChild(svg);
 $("shifterPattern").textContent=`${engine.gears}-SPEED H-PATTERN`;
 positionShifter();
}
function positionShifter(){
 const key=gear===-1?"N":gear===0?"R":String(gear),p=shiftPositions[key]||shiftPositions.N;
 $("shifterStick").style.left=`calc(${p.x}% - 30px)`;$("shifterStick").style.top=`calc(${p.y}% - 30px)`;$("ballGear").textContent=key;
}
function projectToHPath(clientX,clientY){
 const r=$("shifterFrame").getBoundingClientRect(),x=clamp((clientX-r.left)/r.width*100,0,100),y=clamp((clientY-r.top)/r.height*100,0,100);
 const cols=Math.ceil((engine.gears+1)/2),lanes=Array.from({length:cols},(_,i)=>(i+.5)*100/cols);
 let best={x:50,y:50,d:Infinity};
 for(const lane of lanes){const py=clamp(y,22,78),d=Math.hypot((x-lane)*.9,y-py);if(d<best.d)best={x:lane,y:py,d};}
 const hx=clamp(x,4,96),hd=Math.hypot((x-hx)*.9,y-50);if(hd<best.d)best={x:hx,y:50,d:hd};
 return best;
}
function nearestGateAtPosition(x,y){
 let best="N",dist=Infinity;
 for(const [key,p] of Object.entries(shiftPositions)){
  const d=Math.hypot((p.x-x)*.9,(p.y-y)*.9);
  if(d<dist){dist=d;best=key;}
 }
 return dist<27?best:null;
}
function setGear(next){
 if(next===gear)return true;
 if(pedalValues.clutch<75){$("shifterInstruction").textContent="SHIFT BLOCKED — press the clutch at least 75%."; $("clutchRequired").textContent="CLUTCH NOT PRESSED"; positionShifter(); return false;}
 if(next===0&&speed>1){$("shifterInstruction").textContent="Stop before selecting reverse.";positionShifter();return false;}
 if(next>maxGear())return false;
 if(next>0&&gear>0){
  const predicted=rpm*gearRatio(next)/gearRatio(gear);
  if(predicted>engine.redline*1.08){engineDamage=clamp(engineDamage+(predicted-engine.redline)/engine.redline*18,0,100);$("engineWarning").classList.remove("hidden");$("engineWarning").textContent="DOWNSHIFT OVER-REV — ENGINE DAMAGE";}
 }
 gear=next;stalled=false;updateGearUI();$("clutchRequired").textContent="CLUTCH REQUIRED";return true;
}
function updateGearUI(){
 const g=gearLabel();["currentGear","teleGear","buttonGear"].forEach(id=>$(id).textContent=g);
 $("shifterInstruction").textContent=g==="N"?"N · Neutral — move sideways, then forward for odd gears or backward for even gears.":g==="R"?"R · Reverse selected.":`${g} · ${ordinal(gear)} gear selected.`;
 positionShifter();
}
$("shifterStick").addEventListener("pointerdown",e=>{
 e.preventDefault();
 draggingShifter=true;
 shifterPointer=e.pointerId;
 $("shifterStick").classList.add("dragging");
 $("shifterStick").setPointerCapture(e.pointerId);
});
$("shifterStick").addEventListener("pointermove",e=>{
 if(!draggingShifter||e.pointerId!==shifterPointer)return;
 const p=projectToHPath(e.clientX,e.clientY);
 $("shifterStick").style.left=`calc(${p.x}% - 30px)`;
 $("shifterStick").style.top=`calc(${p.y}% - 30px)`;
});
function finishShifterDrag(e){
 if(!draggingShifter||e.pointerId!==shifterPointer)return;
 draggingShifter=false;
 $("shifterStick").classList.remove("dragging");
 const rect=$("shifterFrame").getBoundingClientRect();
 const x=clamp((e.clientX-rect.left)/rect.width*100,0,100);
 const y=clamp((e.clientY-rect.top)/rect.height*100,0,100);
 const projected=projectToHPath(e.clientX,e.clientY);
 const found=nearestGateAtPosition(projected.x,projected.y);
 if(found!==null){
  const next=found==="N"?-1:found==="R"?0:Number(found);
  setGear(next);
 }else{
  positionShifter();
 }
 shifterPointer=null;
}
$("shifterStick").addEventListener("pointerup",finishShifterDrag);
$("shifterStick").addEventListener("pointercancel",e=>{
 if(e.pointerId!==shifterPointer)return;
 draggingShifter=false;shifterPointer=null;
 $("shifterStick").classList.remove("dragging");
 positionShifter();
});
$("shifterStick").addEventListener("keydown",e=>{if(e.key==="ArrowUp")setGear(Math.min(maxGear(),gear+1));if(e.key==="ArrowDown")setGear(Math.max(-1,gear-1));if(e.key==="ArrowLeft")setGear(Math.max(-1,gear-2));if(e.key==="ArrowRight")setGear(Math.min(maxGear(),gear+2));});

function applyEngine(c){
 engine={...c};$("engineName").textContent=engine.name;$("engineInduction").textContent=engine.induction;$("engineFuel").textContent=engine.fuel;$("engineGears").textContent=engine.gears+"-speed manual";
 $("engineIllustration").querySelector("span").textContent=engine.art;$("teleTorque").textContent=engine.torque+" Nm";
 if(gear>engine.gears)gear=-1;buildGate();updateGearUI();
}
function makeCustom(){
 const layout=$("layout").value,cyl=+$("cylinders").value,gears=+$("gearCount").value,fuelType=$("fuel").value,induction=$("induction").value;
 const im={"Naturally aspirated":1,"Turbocharged":1.34,"Twin-turbocharged":1.52,"Supercharged":1.42}[induction];
 const fm={Petrol:1,Diesel:1.13,Ethanol:1.04,Methanol:1.08,LPG:.91,CNG:.88}[fuelType];
 const litres=+(cyl*.5).toFixed(1),torque=Math.round(litres*95*im*fm*(fuelType==="Diesel"?1.12:1));
 const redline=fuelType==="Diesel"?4800:fuelType==="Methanol"?8200:fuelType==="Ethanol"?7200:6800;
 const mass=1300+litres*75+(cyl-4)*16+(induction!=="Naturally aspirated"?35:0);
 const name=`${litres.toFixed(1)}L ${layout}-${cyl}`,fuel=fuelType+(fuelType==="Petrol"?" · 98 RON":"");
 $("builderSummary").textContent=`${layout} ${cyl} · ${induction} · ${fuelType} · ${gears}-speed`;
 applyEngine({name,art:layout==="Inline"?"I"+cyl:layout==="Boxer"?"B"+cyl:layout+cyl,induction,fuel,fuelType,gears,torque,idle:fuelType==="Diesel"?750:850,redline,mass,litres});
}
function chooseProfile(which){
 document.querySelectorAll(".profile-tab").forEach(b=>b.classList.toggle("active",b.dataset.profile===which));
 $("customBuilder").classList.toggle("hidden",which!=="custom");if(which==="custom")makeCustom();else applyEngine(profiles[which]);
}
document.querySelectorAll(".profile-tab").forEach(b=>b.addEventListener("click",()=>chooseProfile(b.dataset.profile)));
["layout","cylinders","gearCount","fuel","induction"].forEach(id=>$(id).addEventListener("change",makeCustom));
$("openSettings").addEventListener("click",()=>$("settingsDialog").showModal());$("closeSettings").addEventListener("click",()=>$("settingsDialog").close());
document.querySelectorAll(".nav-item").forEach(btn=>btn.addEventListener("click",()=>{
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b===btn));
 if(btn.dataset.tab==="engine")$("enginePanel").scrollIntoView({behavior:"smooth",block:"center"});
 else if(btn.dataset.tab==="settings")$("settingsDialog").showModal();else window.scrollTo({top:0,behavior:"smooth"});
}));
$("buttonMode").addEventListener("change",e=>{$("buttonShifter").classList.toggle("hidden",!e.target.checked);$("shifterFrame").classList.toggle("hidden",e.target.checked);});
$("hintsMode").addEventListener("change",e=>{$("shifterInstruction").classList.toggle("hidden",!e.target.checked);$("biteMessage").classList.toggle("hidden",!e.target.checked);});
$("gearUp").addEventListener("click",()=>setGear(Math.min(maxGear(),gear+1)));$("gearDown").addEventListener("click",()=>setGear(Math.max(-1,gear-1)));
function resetVehicle(){speed=0;rpm=engine.idle;gear=-1;stalled=false;engineDamage=0;odo=158;coolant=88;engineTemp=90;oilTemp=94;oilPressure=2.2;Object.keys(pedalValues).forEach(id=>updatePedal(id,0));$("engineWarning").classList.add("hidden");updateGearUI();}
$("reset").addEventListener("click",resetVehicle);

function torqueAt(r){
 const x=clamp(r/engine.redline,0,1);
 // Broad midrange torque plateau: an upshift should reduce RPM, not kill acceleration.
 const low=0.76+0.24*clamp(x/.30,0,1);
 const high=1.0-0.18*clamp((x-.62)/.38,0,1);
 return engine.torque*Math.min(low,high)*(1-engineDamage/140);
}
function simulate(now){
 const dt=clamp((now-lastTick)/1000,.01,.08);lastTick=now;
 const clutch=pedalValues.clutch/100,brake=pedalValues.brake/100,throttle=pedalValues.gas/100;
 const engagement=clamp((55-pedalValues.clutch)/15,0,1),ratio=gear>0?gearRatio(gear):0;
 const wheelRPM=speed/3.6/(2*Math.PI*.32)*60,linkedRPM=gear>0?wheelRPM*ratio*3.9:engine.idle;
 const freeRPM=engine.idle+throttle*(engine.redline*1.03-engine.idle);
 if(stalled&&clutch>.8&&throttle>.12){stalled=false;rpm=engine.idle;}
 if(gear>0&&engagement>.85&&speed<4&&throttle<.08&&rpm<650)stalled=true;
 if(gear>0&&!stalled&&engagement>.04)rpm=linkedRPM*engagement+freeRPM*(1-engagement);
 else if(!stalled)rpm=freeRPM;else rpm=0;
 let torque=stalled?0:torqueAt(rpm),driveForce=0;
 if(gear>0&&!stalled&&rpm<engine.redline*1.015){
  const usable=throttle*(rpm>engine.redline*.985?.12:1);
  driveForce=torque*usable*ratio*4.05*.90/.32*engagement;
 }else if(gear===0&&!stalled)driveForce=-torque*throttle*3*.88/.32*engagement;
 const rolling=95+speed*1.65,aero=.30*speed*speed,brakeForce=brake*engine.mass*8.5;
 const accel=(driveForce-Math.sign(speed||1)*(rolling+aero)-Math.sign(speed||1)*brakeForce)/engine.mass;
 speed=clamp(speed+accel*dt*3.6,0,320);
 if(gear>0&&!stalled&&engagement>.8){
  rpm=linkedRPM;
  if(rpm>engine.redline){engineDamage=clamp(engineDamage+(rpm-engine.redline)/engine.redline*dt*3,0,100);$("engineWarning").classList.remove("hidden");$("engineWarning").textContent="OVER-REV — ENGINE DAMAGE INCREASING";torque=0;}
 }
 if(rpm>=engine.redline){
  rpm=engine.redline;
  torque=0;
  engineTemp+=.35*dt;
 }
 const load=throttle*(rpm/Math.max(1,engine.redline));
 // A working radiator/thermostat regulates coolant around 88–96°C in normal driving.
 const targetEngine=90+load*24+(engineDamage*.08);
 const targetCoolant=88+load*8-Math.min(speed,140)*.025;
 const targetOil=94+load*30;
 engineTemp+=(targetEngine-engineTemp)*(1-Math.exp(-dt/24));
 coolant+=(targetCoolant-coolant)*(1-Math.exp(-dt/34));
 oilTemp+=(targetOil-oilTemp)*(1-Math.exp(-dt/42));
 oilPressure=clamp(1.15+(rpm/1000)*.58-(oilTemp-90)*.008-engineDamage*.012,.45,6.2);
 let warningText="";
 if(coolant>108)warningText="COOLANT OVERHEATING";
 else if(oilTemp>135)warningText="ENGINE OIL OVERHEATING";
 else if(rpm>=engine.redline*.995)warningText="REV LIMITER ACTIVE";
 else if(engineDamage>1)warningText="ENGINE DAMAGE DETECTED";
 $("engineWarning").textContent=warningText;
 $("engineWarning").classList.toggle("hidden",!warningText);
 odo+=speed*dt/3600;
 setNeedle("speedNeedle",speed,320);setNeedle("rpmNeedle",rpm,engine.redline);
 $("digitalSpeed").textContent=Math.round(speed);$("teleSpeed").textContent=Math.round(speed);$("teleRpm").textContent=Math.round(rpm).toLocaleString();
 $("telePower").textContent=Math.round(torque*rpm/7127)+" hp";
 $("coolantTemp").textContent=Math.round(coolant)+"°C";$("oilPressure").textContent=oilPressure.toFixed(1)+" bar";$("oilPressureSmall").textContent=oilPressure.toFixed(1)+" bar";
 $("engineTemp").textContent=Math.round(engineTemp)+" °C";$("oilTemp").textContent=Math.round(oilTemp)+" °C";$("odometer").textContent=odo.toFixed(1).padStart(9,"0");
 $("driveState").textContent=stalled?"ENGINE STALLED":brake>.08?"BRAKING":rpm>=engine.redline?"REV LIMITER":speed>1?"VEHICLE MOVING":throttle>.04?"ENGINE REVVING":"READY";
}
function updateClock(){const t=new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});$("clock").textContent=t;$("dashClock").textContent=t;}
updateClock();setInterval(updateClock,1000);applyEngine(engine);updateGearUI();
function frame(now){simulate(now);requestAnimationFrame(frame);}requestAnimationFrame(frame);
