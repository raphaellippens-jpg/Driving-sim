const $=id=>document.getElementById(id);
const profiles={
 daily:{name:"2.0L Inline-4",layout:"Inline",cyl:4,fuel:"Petrol",induction:"Naturally aspirated",speeds:6,idle:850,redline:6500,torque:190,desc:"Balanced everyday engine with smooth power delivery and a six-speed manual."},
 diesel:{name:"3.0L Inline-6",layout:"Inline",cyl:6,fuel:"Diesel",induction:"Turbocharged",speeds:8,idle:750,redline:4800,torque:520,desc:"Turbo-diesel profile: strong low-RPM torque, lower redline and an eight-speed gearbox."},
 muscle:{name:"6.2L V8",layout:"V",cyl:8,fuel:"Petrol",induction:"Supercharged",speeds:7,idle:850,redline:6800,torque:750,desc:"Supercharged V8 profile: high torque, quick acceleration and a seven-speed manual."}
};
let engine={...profiles.daily},gear=-1,speed=0,rpm=850,last=performance.now(),values={clutch:0,brake:0,gas:0};
const maxGear=()=>engine.speeds;
const gearName=g=>g===-1?"N":g===0?"R":String(g);
function updateGearUI(){let n=gearName(gear);$("gearDisplay").textContent=n;$("gearLarge").textContent=n;$("shifterValue").textContent=n;$("shifter").min=-1;$("shifter").max=maxGear();$("shifter").value=gear;$("shifter").step=1;}
function selectGear(g){
 if(g < -1 || g > maxGear())return;
 if(values.clutch<75 && g!==gear){$("gearNote").textContent="Press the clutch at least 75% before changing gear.";return;}
 if(g===0&&speed>2){$("gearNote").textContent="Reverse is locked while moving.";return;}
 gear=g;updateGearUI();
 $("gearNote").textContent=g===-1?"Neutral selected. Select 1st gear to move.":g===0?"Reverse selected. Keep the clutch pressed before moving.":`Gear ${g} selected. Release the clutch smoothly.`;
}
function applyEngine(e){
 engine={...e};$("engineName").textContent=`${engine.name} · ${engine.fuel}`;
 $("redline").textContent=engine.redline.toLocaleString();$("engineDescription").textContent=engine.desc;
 if(gear>engine.speeds)gear=-1;
 updateGearUI();updateBuilderSummary();
}
function updateBuilderSummary(){
 const l=$("layout").value,c=Number($("cylinders").value),f=$("fuel").value,i=$("induction").value,s=Number($("speeds").value);
 $("builderSummary").textContent=`${l==="Inline"?"Inline":l} ${c} · ${i} · ${f} · ${s}-speed`;
}
function buildCustom(){
 const layout=$("layout").value,cyl=Number($("cylinders").value),fuel=$("fuel").value,induction=$("induction").value,speeds=Number($("speeds").value);
 const fuelFactor={Petrol:1,Diesel:1.12,Ethanol:1.04,Methanol:1.08,LPG:.9,CNG:.88}[fuel];
 const inductionFactor={"Naturally aspirated":1,Turbocharged:1.35,"Twin-turbocharged":1.55,Supercharged:1.4}[induction];
 const layoutName=layout==="Inline"?"Inline":layout;
 const torque=Math.round((cyl/4)*185*fuelFactor*inductionFactor);
 const redline=fuel==="Diesel"?4800:fuel==="Methanol"?7600:6800;
 const idle=fuel==="Diesel"?750:850;
 const desc=`Custom ${layoutName.toLowerCase()} ${cyl}-cylinder engine running on ${fuel.toLowerCase()}, ${induction.toLowerCase()}, paired with a ${speeds}-speed gearbox. Estimated torque: ${torque} Nm.`;
 applyEngine({name:`${layoutName}-${cyl}`,layout,cyl,fuel,induction,speeds,idle,redline,torque,desc});
}
function changeProfile(){
 const v=$("profileSelect").value;
 $("builder").classList.toggle("hidden",v!=="custom");
 if(v==="custom"){buildCustom();return;}
 applyEngine(profiles[v]);
}
["clutch","brake","gas"].forEach(id=>$(id).addEventListener("input",()=>{values[id]=Number($(id).value);$(id+"Pct").textContent=values[id]+"%";}));
$("gearUp").addEventListener("click",()=>selectGear(gear+1));$("gearDown").addEventListener("click",()=>selectGear(gear-1));
$("shifter").addEventListener("input",e=>selectGear(Number(e.target.value)));
$("profileSelect").addEventListener("change",changeProfile);
["layout","cylinders","fuel","induction","speeds"].forEach(id=>$(id).addEventListener("change",buildCustom));
$("settingsBtn").addEventListener("click",()=>$("settings").showModal());$("closeSettings").addEventListener("click",()=>$("settings").close());
$("shifterToggle").addEventListener("change",e=>{$("buttonControls").classList.toggle("hidden",e.target.checked);$("shifterWrap").classList.toggle("hidden",!e.target.checked);});
$("hintsToggle").addEventListener("change",e=>$("gearNote").classList.toggle("hidden",!e.target.checked));
$("resetBtn").addEventListener("click",()=>{speed=0;rpm=engine.idle;gear=-1;["clutch","brake","gas"].forEach(id=>{$(id).value=0;values[id]=0;$(id+"Pct").textContent="0%";});updateGearUI();$("status").textContent="READY";$("gearNote").textContent="Reset complete. Select a gear with the clutch pressed.";});
function ratio(g){return 3.7*Math.pow(.79,g-1);}
function tick(now){
 const dt=Math.min((now-last)/1000,.05);last=now;
 const c=values.clutch/100,b=values.brake/100,t=values.gas/100;
 const bite=.43,engagement=Math.max(0,Math.min(1,(bite-c)/.28));
 let drive=0;
 if(gear>0){const lowGearBoost=ratio(gear);drive=t*(engine.torque/200)*lowGearBoost*.55*(1-c);}
 else if(gear===0)drive=-t*1.1*(1-c);
 const brakeForce=b*9,drag=.04+speed*.009;
 speed=Math.max(0,Math.min(300,speed+(drive-brakeForce-drag)*dt*2.7));
 if(gear>0&&c<.95){const linked=engine.idle+speed*ratio(gear)*30;const free=engine.idle+t*(engine.redline-engine.idle)*.82;rpm=Math.max(engine.idle,Math.min(engine.redline,linked*(1-c)+free*c));}
 else rpm=Math.max(engine.idle,Math.min(engine.redline,engine.idle+t*(engine.redline-engine.idle)*.82));
 $("speed").textContent=Math.round(speed);$("speedFill").style.width=(speed/300*100)+"%";$("rpm").textContent=Math.round(rpm).toLocaleString();
 const biting=gear>0&&c>=.34&&c<=.55;$("bite").classList.toggle("hidden",!biting);
 $("status").textContent=b>.05?"BRAKING":biting?"BITING POINT":speed>1?"MOVING":t>.05?"REVVING":"READY";
 requestAnimationFrame(tick);
}
applyEngine(engine);requestAnimationFrame(tick);
