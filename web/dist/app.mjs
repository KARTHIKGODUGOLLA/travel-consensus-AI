import {AREAS,BY_ID,THEMES} from "./catalog.mjs";
import {allStops,clock,defaultBrief,dollars,generate,goodTrip,newId,newTraveler,sorted,stopFromPlace,tripText} from "./planner.mjs";
import {e,icon,dl} from "./ui.mjs";
import {home,setup,itinerary,savedTrips,stopForm} from "./views.mjs";

import {worldPlanner} from "./world.mjs";
const world=worldPlanner({go,paint,message,modal});
const prefix="triageable.trip.v1.", sessionKey="triageable.current.v1";
const main=document.querySelector("main"), dialog=document.querySelector("#dialog"), toast=document.querySelector("#toast");
let trip=null, brief=defaultBrief(), day=0, editing=false, toastTimer, modalTrigger, transientSaved=false;
let pendingImport=null;
try {
  const stored=JSON.parse(sessionStorage.getItem(sessionKey)||"null");
  if(stored) {
    if(goodTrip(stored.trip)) trip=stored.trip;
    if(stored.brief?.travelers?.length>=1 && stored.brief.travelers.length<=6 && typeof stored.brief.start==="string") brief=stored.brief;
    day=Number.isInteger(stored.day)?stored.day:0; editing=Boolean(stored.editing && trip);
  }
} catch {}
function keep() {
  try {sessionStorage.setItem(sessionKey,JSON.stringify({trip,brief,day,editing}));} catch {}
}
function message(s) {
  clearTimeout(toastTimer);toast.textContent=s;toast.classList.add("visible");
  toastTimer=setTimeout(()=>toast.classList.remove("visible"),3800);
}
function listTrips() {
  const records=[];
  try {for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k?.startsWith(prefix)) continue;
    try {const record=JSON.parse(localStorage.getItem(k));if(goodTrip(record.trip)) records.push(record);} catch {}
  }} catch {}
  return records.sort((a,b)=>(b.updated||0)-(a.updated||0)).map(r=>r.trip);
}
function isSaved(id=trip?.id) {
  try{return Boolean(id && localStorage.getItem(prefix+id));} catch{return false;}
}
function save() {
  if(!trip || !goodTrip(trip)) {message("This trip could not be saved. Check its details.");return false;}
  try {localStorage.setItem(prefix+trip.id,JSON.stringify({updated:Date.now(),trip}));transientSaved=true;return true;}
  catch {message("This browser could not save the trip. Use Export to keep a copy.");return false;}
}
function changed(note) {
  let savedOkay=true;
  if(isSaved() || transientSaved) savedOkay=save();
  keep();paint();if(note && savedOkay) message(note);
}
function go(hash) {
  if(location.hash==="#"+hash){paint();main.focus();window.scrollTo(0,0);}else location.hash=hash;
}
function route() {
  const route=location.hash.slice(1);
  return ["setup","plan","saved","journey"].includes(route)?route:"home";
}
function paint() {
  world.unmount();
  if(dialog.open) dialog.close();
  const r=route(), validPlan=r==="plan" && trip;
  if((r==="journey"&&!world.current)||(r==="plan"&&!trip)){location.replace("#home");return;}
  if(trip) day=Math.min(Math.max(day,0),trip.days.length-1);
  const journeys=world.saved();
  main.innerHTML=r==="journey"?world.view():r==="setup"?setup(brief,editing):validPlan?itinerary(trip,day,isSaved()):r==="saved"?savedTrips(listTrips(),world.rows(journeys)):home(defaultBrief());
  world.mount(r);
  const count=listTrips().length+journeys.length, counter=document.querySelector("#saved-count");
  counter.textContent=count?String(count):"";counter.hidden=!count;
  const planNav=document.querySelector("#nav-plan"),savedNav=document.querySelector("#nav-saved");
  planNav.toggleAttribute("data-current",r!=="saved");savedNav.toggleAttribute("data-current",r==="saved");
  if(r==="saved"){savedNav.setAttribute("aria-current","page");planNav.removeAttribute("aria-current");}
  else{planNav.setAttribute("aria-current","page");savedNav.removeAttribute("aria-current");}
  document.title=(validPlan?trip.brief.title:r==="saved"?"Saved trips":r==="setup"?"Trip details":r==="journey"?(world.current.origin?world.current.origin+" to ":"")+world.current.destination+" itinerary":"Travel planner")+" · Triageable";
}
function modal(title,body) {
  if(!dialog.open) modalTrigger=document.activeElement;
  dialog.innerHTML=`<div class="modal-inner"><div class="modal-head"><h2 id="dialog-title">${e(title)}</h2><button type="button" class="icon-btn" data-act="close-dialog" aria-label="Close dialog">${icon("close",20)}</button></div>${body}</div>`;
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
}
dialog.addEventListener("close",()=>{if(dialog.open)return;dialog.replaceChildren();if(modalTrigger?.isConnected) modalTrigger.focus({preventScroll:true});});
dialog.addEventListener("click",ev=>{if(ev.target===dialog){const r=dialog.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom) dialog.close();}});
window.addEventListener("hashchange",()=>{paint();main.focus({preventScroll:true});window.scrollTo(0,0);});
window.addEventListener("storage",ev=>{if((ev.key?.startsWith(prefix)||ev.key?.startsWith("triageable.destination.")) && route()==="saved")paint();});
document.addEventListener("click",event=>{
  if(event.target.closest(".skip")){event.preventDefault();main.focus();return;}
  const button=event.target.closest("[data-act]");if(!button || button.disabled)return;
  const act=button.dataset.act,id=button.dataset.id ?? "";
  if(act==="close-dialog"){dialog.close();return;}
  if(act==="help") {
    modal("How Triageable works",`<ol class="guide-steps"><li><b>Set up your trip.</b><p>Choose where you’re starting, where you’re headed, and how you’ll travel. You can leave the end date open.</p></li><li><b>Review your first plan.</b><p>We’ll suggest stops based on your route, timing and notes. Check the details, swap suggestions or add your own. Save ideas to your wishlist. Drag stops to reorder or move them between days. On mobile, use Edit.</p></li><li><b>Make it yours.</b><p>Save your trip in this browser or download an itinerary to send to your group.</p></li></ol><div class="dialog-actions"><button class="primary" data-act="close-dialog">Got it</button></div>`);return;
  }
  if(act==="sample") {
    const t=THEMES.find(t=>t.id===id);if(!t)return;
    brief=defaultBrief(t.id);trip=generate(brief);day=0;editing=false;transientSaved=false;keep();go("plan");return;
  }
  if(act==="add-person" || act==="remove-person") {
    readSetup();let keepOpen="";
    if(act==="add-person" && brief.travelers.length<6){const m=newTraveler(brief.travelers.length+1);brief.travelers.push(m);keepOpen=m.id;}
    if(act==="remove-person" && brief.travelers.length>1) brief.travelers=brief.travelers.filter(m=>m.id!==id);
    keep();paint();if(keepOpen){const el=[...main.querySelectorAll("[data-person]")].find(d=>d.dataset.person===keepOpen);el.open=true;el.querySelector("input").focus();}
    return;
  }
  if(act==="import"){openImport();return;}
  if(act==="confirm-import"){
    if(pendingImport){trip=pendingImport;trip.id=newId();brief=structuredClone(trip.brief);transientSaved=false;editing=false;day=0;pendingImport=null;keep();dialog.close();go("plan");message("Imported. Choose Save trip to keep this copy.");}return;
  }
  if(act==="open" || act==="delete-trip" || act==="confirm-delete"){
    const selected=listTrips().find(t=>t.id===id);if(!selected){message("This trip is no longer available.");paint();return;}
    if(act==="open"){trip=selected;brief=structuredClone(trip.brief);day=0;editing=false;transientSaved=true;keep();go("plan");}
    else if(act==="delete-trip"){modal("Delete this saved trip?",`<p>“${e(selected.brief.title)}” will be removed from this browser.</p><div class="dialog-actions"><button class="secondary" data-act="close-dialog">Keep trip</button><button class="danger" data-act="confirm-delete" data-id="${e(id)}">Delete trip</button></div>`);}
    else{try{localStorage.removeItem(prefix+id);if(trip?.id===id){trip=null;brief=defaultBrief();transientSaved=false;editing=false;}keep();paint();message("Trip deleted.");}catch{message("This browser could not delete the saved trip.");}}
    return;
  }
  if(!trip)return;
  if(act==="save") {if(save()){keep();paint();message("Saved in this browser. Future edits save automatically.");}return;}
  if(act==="map-copy"){world.fromGuide(trip);return;}
  if(act==="export"){showExport();return;}
  if(act==="download-text"||act==="download-backup"){
    const name=trip.brief.title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"boston-trip";
    if(act==="download-text")dl(name+".txt",tripText(trip),"text/plain;charset=utf-8");
    else dl(name+".triageable.json",JSON.stringify(trip,null,2),"application/json");
    dialog.close();message("Download prepared.");return;
  }
  if(act==="copy"){copyTrip();return;}
  if(act==="day"){day=Number(button.dataset.i);keep();paint();document.querySelector(".day-tabs .active")?.focus({preventScroll:true});return;}
  if(act==="edit-trip"){brief=structuredClone(trip.brief);editing=true;keep();go("setup");return;}
  if(act==="replan"){
    modal("Replan flexible stops?",'<p>Your dates and locked stops stay fixed. The planner can replace or reschedule the other stops using your current preferences.</p><div class="dialog-actions"><button class="secondary" data-act="close-dialog">Cancel</button><button class="primary" data-act="confirm-replan">Replan</button></div>');return;
  }
  if(act==="confirm-replan"){trip=generate(trip.brief,trip);changed("Itinerary checked and flexible stops replanned.");return;}
  const today=trip.days[day], stops=sorted(today.stops), index=stops.findIndex(s=>s.id===id),stop=stops[index];
  if(act==="add-stop"){if(stops.length>=64){message("This day is full.");return;}modal("Add a stop",stopForm(today));return;}
  if(!stop)return;
  if(act==="stop-options"){showStopOptions(stop,index,stops);return;}
  if(act==="lock"){stop.locked=!stop.locked;changed(stop.locked?"Stop locked. Replanning will keep it here.":"Stop unlocked.");return;}
  if(stop.locked){message("Unlock this stop to change it.");return;}
  if(act==="edit-stop"||act==="replace-stop"){modal(act==="edit-stop"?"Edit stop":"Replace stop",stopForm(today,stop,act==="replace-stop"));return;}
  if(act==="remove-stop"){modal("Remove this stop?",`<p>${e(stop.name)} will be removed from day ${day+1}.</p><div class="dialog-actions"><button class="secondary" data-act="close-dialog">Keep stop</button><button class="danger" data-act="confirm-remove" data-id="${e(id)}">Remove stop</button></div>`);return;}
  if(act==="confirm-remove"){today.stops=today.stops.filter(s=>s.id!==id);changed("Stop removed.");return;}
  if(act==="earlier"||act==="later"){
    const neighbor=stops[index+(act==="earlier"?-1:1)];if(!neighbor||neighbor.locked)return;
    const [early,late]=act==="earlier"?[neighbor,stop]:[stop,neighbor];
    const gap=Math.max(0,late.start-early.start-early.duration),base=early.start;
    if(base+late.duration+gap>1439){message("Edit the times to fit this change within the day.");return;}
    late.start=base;early.start=base+late.duration+gap;today.stops=sorted(stops);changed("Stop order updated.");return;
  }
  if(act==="move-day"){
    const target=Number(document.querySelector("#move-day").value);
    if(!Number.isInteger(target)||target===day||!trip.days[target])return;
    if(trip.days[target].stops.length>=64){message("That day is full.");return;}
    today.stops=today.stops.filter(s=>s.id!==id);trip.days[target].stops.push(stop);day=target;changed("Stop moved. Check the timing on its new day.");return;
  }
});
function showStopOptions(stop,index,stops) {
  const btn=(act,label,sym,disabled=false)=>`<button class="option" data-act="${act}" data-id="${e(stop.id)}"${disabled?" disabled":""}>${icon(sym,17)}${label}</button>`;
  let contents=`<p class="modal-intro">Day ${day+1} · ${clock(stop.start)} · ${stop.duration} minutes</p><div class="option-list">${btn("lock",stop.locked?"Unlock stop":"Lock date and time","lock")}`;
  if(!stop.locked) contents+=btn("edit-stop","Edit time or details","edit")+btn("replace-stop","Replace with another stop","compass")
    +btn("earlier","Move earlier in the day","clock",!index || stops[index-1]?.locked)
    +btn("later","Move later in the day","clock",index===stops.length-1 || stops[index+1]?.locked)+btn("remove-stop","Remove stop","trash");
  contents+="</div>";
  if(!stop.locked && trip.days.length>1)contents+=`<div class="move-day"><label class="field"><span>Move to another day</span><select id="move-day">${trip.days.map((d,i)=>i===day?"":`<option value="${i}">Day ${i+1} · ${e(d.date)}</option>`).join("")}</select></label><button class="secondary" data-act="move-day" data-id="${e(stop.id)}">Move</button></div>`;
  modal(stop.name,contents);
}
function readSetup() {
  const form=document.querySelector("#setup-form");if(!form)return;
  const f=new FormData(form);
  Object.assign(brief,{title:String(f.get("title")||"").trim(),start:String(f.get("start")||""),days:Number(f.get("days")),budget:Number(f.get("budget")),pace:f.get("pace"),mode:f.get("mode"),area:f.get("area")});
  for(const m of brief.travelers){m.name=String(f.get("name-"+m.id)||"").trim();m.must=f.get("must-"+m.id)||"";m.notes=String(f.get("notes-"+m.id)||"").trim();m.interests=f.getAll("tags-"+m.id);}
}
document.addEventListener("change",event=>{
  const target=event.target;
  if(target.closest("#setup-form")){
    readSetup();keep();
    const person=target.closest("[data-person]"),member=brief.travelers.find(m=>m.id===person?.dataset.person);
    if(member){person.querySelector(".person-title").textContent=member.name || "Traveler";person.querySelector(".person-hint").textContent=member.interests.length?member.interests.length+" interest"+(member.interests.length===1?"":"s"):"Add interests";}
  }
  if(target.matches("#stop-form select[name=place]")){
    const form=target.form,p=BY_ID[target.value], custom=target.value==="_custom";
    const fields=form.querySelector("#custom-fields");fields.hidden=!custom;
    form.elements["custom-name"].required=custom;
    if(p){form.elements.duration.value=p.duration;form.elements.cost.value=p.cost;}
    if(custom){form.elements.duration.value=60;form.elements.cost.value=0;form.elements["custom-name"].focus();}
  }
  if(target.matches("#import-file")) readImport(target.files[0]);
});
document.addEventListener("invalid",event=>{const holder=event.target.closest("details");if(holder)holder.open=true;},true);
document.addEventListener("submit",event=>{
  const form=event.target;if(!["quick-form","setup-form","stop-form"].includes(form.id))return;
  event.preventDefault();const f=new FormData(form);
  if(form.id==="quick-form"){
    world.start(form);return;
  }
  if(form.id==="setup-form"){
    try {readSetup();const prior=editing?trip:null;trip=generate(brief,prior);if(!prior)transientSaved=false;editing=false;day=0;let ok=true;if(isSaved())ok=save();keep();go("plan");if(ok)message("Your itinerary is ready.");}
    catch(err){document.querySelector("#form-error").textContent=err.message;}return;
  }
  const today=trip.days[day],id=form.dataset.id,old=today.stops.find(s=>s.id===id);
  if(old?.locked){message("Unlock this stop first.");return;}
  const place=f.get("place"),p=BY_ID[place],isMeal=place==="_meal",name=String(f.get("custom-name")||"").trim();
  if(!p&&!isMeal&&!name){const field=form.elements["custom-name"];field.required=true;field.setCustomValidity("Enter a stop name.");field.reportValidity();field.setCustomValidity("");return;}
  const [h,m]=String(f.get("time")).split(":").map(Number);
  const stop=p?stopFromPlace(p.id):{id:newId(),kind:isMeal?"meal":"custom",place:"",name:isMeal?(old?.name||"Lunch break"):name,area:isMeal?old.area:f.get("area")};
  Object.assign(stop,{start:h*60+m,duration:Number(f.get("duration")),cost:Number(f.get("cost")),locked:f.has("locked")});
  if(old){stop.id=old.id;today.stops=today.stops.map(s=>s.id===id?stop:s);}else today.stops.push(stop);
  today.stops=sorted(today.stops);changed(old?"Stop updated.":"Stop added.");
});
function showExport(){
  modal("Take your itinerary with you",`<div class="option-list"><button class="option" data-act="copy">${icon("share")} Copy itinerary text</button><button class="option" data-act="download-text">${icon("download")} Download readable itinerary (.txt)</button><button class="option" data-act="download-backup">${icon("bookmark")} Download editable trip (.json)</button></div><p class="fine">The editable file includes traveler preferences and notes. Import it from Saved trips to continue on another device.</p>`);
}
async function copyTrip(){
  const string=tripText(trip);
  try{await navigator.clipboard.writeText(string);dialog.close();message("Itinerary copied.");}
  catch{modal("Copy your itinerary",`<label class="field"><span>Select and copy the itinerary text.</span><textarea id="copy-text" readonly rows="10">${e(string)}</textarea></label>`);dialog.querySelector("textarea").select();}
}
function openImport(){
  pendingImport=null;modal("Import a trip",'<p>Choose a Triageable editable trip (.json) to open a new copy.</p><label class="field"><span>Trip file</span><input type="file" id="import-file" accept=".json,application/json"></label><p id="import-status" role="status"></p><div class="dialog-actions"><button class="primary" data-act="confirm-import" disabled>Open copy</button></div>');
}
async function readImport(file){
  pendingImport=null;const status=dialog.querySelector("#import-status"),btn=dialog.querySelector("[data-act=confirm-import]");btn.disabled=true;
  try{if(!file||file.size>1000000)throw Error();const candidate=JSON.parse(await file.text());if(!goodTrip(candidate)) throw Error();pendingImport=candidate;status.textContent=candidate.brief.title+" · "+candidate.brief.days+" day"+(candidate.brief.days===1?"":"s");btn.disabled=false;}
  catch{status.textContent="Choose a valid Triageable trip export smaller than 1 MB.";}
}
paint();
