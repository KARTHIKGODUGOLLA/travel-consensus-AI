import {getRoute,discoveryForDraft,curated} from "./corridor.mjs";
import {recommend,makeSlots,searchAreas,withDetours} from "./recommend.mjs";
import {preferencesFor,inferInterests} from "./interests.mjs";
import {draftChoices} from "./draft-ui.mjs";
import {setupRouteForm,readRoute} from "./route-form.mjs";
import {BY_ID} from "./catalog.mjs";
import {dateLabel,newId} from "./planner.mjs";
import {e,icon,dl} from "./ui.mjs";
import {guidePhotos,initialPlaces,localDestination,located,nearby,search,wikiPlaces,unique,normalize,isFood} from "./discovery.mjs";
import {addPlace,createJourney,dayCount,journeyText,maxDays,moveStop,nextTime,routeTitle,samePlace,seed,validJourney} from "./itinerary.mjs";
import {workspace,navigation,schedule,explore,placeRows,stopForm,preferences} from "./trip-views.mjs";
import {createAtlas} from "./atlas.mjs";

const key="triageable.destination.v1.";
const draftKey="triageable.destination.draft";
function read(store,key){
  try{
    const t=JSON.parse(store.getItem(key));
    if(!validJourney(t))return null;
    t.wishlist??=[];
    t.interests??=[];
    t.mode??="walk";
    t.center??=localDestination(t.destination);
    return t;
  }catch{return null;}
}
function group(p){
  if(isFood(p))return "Food";
  if(/park|garden|beach|viewpoint|forest|trail/i.test(p.category))return "Outdoors";
  return "Sights";
}
function saved(){
  try{return Object.keys(localStorage).filter(k=>k.startsWith(key)).map(k=>read(localStorage,k)).filter(Boolean).sort((a,b)=>(b.updated||0)-(a.updated||0));}
  catch{return [];}
}
function rows(items){
  return items.map(t=>`<div class="saved-item"><div class="saved-symbol">${icon("compass",26)}</div><div><span class="eyebrow">ITINERARY</span><h2>${e(routeTitle(t))}</h2><p>${dateLabel(t.start)} · ${t.openEnded?"End date open":t.days.length+(t.days.length===1?" day":" days")}</p></div><div class="saved-buttons"><button class="secondary" data-w="open" data-id="${e(t.id)}">Open trip</button><button class="icon-btn" data-w="delete" data-id="${e(t.id)}" aria-label="Delete ${e(t.destination)}">${icon("trash",17)}</button></div></div>`).join("");
}
export function worldPlanner({go,paint,message,modal}){
  let cleanupForm;
  let current,atlas,day=0,tab="day",all=false,query="",category="All",pin=null;
  let catalog=[],places=[],matches=[],loading=false,searching=false,foodLoading=false;
  let stopTimer,stopMatches=[];
  let generation=0,queryId=0,timer,drag;
  try{current=read(sessionStorage,draftKey);}catch{}

  function persist(force=false){
    current.updated=Date.now();
    try{sessionStorage.setItem(draftKey,JSON.stringify(current));}catch{}
    try{
      if(force||localStorage.getItem(key+current.id))localStorage.setItem(key+current.id,JSON.stringify(current));
      return true;
    }catch{message("Browser storage is unavailable. Download your itinerary to keep a copy.");return false;}
  }
  function open(t){
    current=t;
    day=0;tab="day";all=Boolean(t.origin);query="";category="All";matches=[];
    persist();
    go("journey");
  }
  function start(form){
    const f=new FormData(form);
    const route=readRoute(form);
    const days=dayCount(f.get("start"),f.get("end"));
    if(!(days>=1&&days<=maxDays)){message("Choose a trip of 1 to 30 days.");return;}
    const t=createJourney(route.destination,f.get("start"),days,Number(f.get("people")),route.center);
    Object.assign(t,route,{pending:true});
    t.mode=["car","rental","taxi","motorcycle"].includes(route.transport)?"drive":"walk";
    open(t);
  }
  function fromGuide(trip){
    const b=trip.brief;
    const t=createJourney("Boston",b.start,b.days,b.travelers.length,localDestination("Boston"));
    trip.days.forEach((day,i)=>{
      for(const stop of day.stops){
        const [lat,lng]=BY_ID[stop.place]?.coords||[];
        const time=String(Math.floor(stop.start/60)).padStart(2,"0")+":"+String(stop.start%60).padStart(2,"0");
        addPlace(t,i,{name:stop.name,lat,lng},time);
      }
    });
    open(t);
  }
  function view(){
    return workspace(current,saved().some(t=>t.id===current.id));
  }
  function unmount(){
    generation++;
    cleanupForm?.();
    cleanupForm=null;
    endDrag();
    clearTimeout(timer);
    clearTimeout(stopTimer);
    queryId++;
    atlas?.destroy();
    atlas=null;
    loading=searching=foodLoading=false;
  }
  function mount(route){
    if(route==="home"){
      cleanupForm=setupRouteForm(document.getElementById("quick-form"));
      return;
    }
    if(route!=="journey")return;
    day=Math.min(day,current.days.length-1);
    const area=document.querySelector("#trip-map");
    if(window.L){
      atlas=createAtlas(area,position=>{
        if(!current.center){
          current.center=position;
          catalog=[];
          persist();
          refresh();
          loadPlaces();
        }
        showStop(day,null,position);
      });
    }else area.textContent="Map unavailable. Open a stop in Google Maps for directions.";
    catalog=initialPlaces(current.center).map(p=>({...p,curated:true}));
    refresh();
    loadPlaces();
  }
  async function buildDraft(t,id){
    const interestTask=inferInterests(t.notes);
    const wiki=located(t.center)?wikiPlaces(t.center).catch(()=>[]):Promise.resolve([]);
    const route=await getRoute(t);
    if(id!==generation||!t.pending)return;
    const {slots}=makeSlots(t,route,preferencesFor(t));
    const areas=searchAreas(t,route,slots);
    const results=discoveryForDraft(areas,[...catalog,...curated(route,t.center)],()=>id===generation&&t.pending).catch(()=>[]);
    const [ai,around,extra]=await Promise.all([interestTask,results,Promise.race([wiki,new Promise(r=>setTimeout(()=>r([]),4200))])]);
    if(id!==generation||!t.pending)return;
    // Prefer map records with explicit restrictions over matching guide entries.
    const guide=catalog.filter(p=>!around.some(x=>!x.limited&&samePlace(p,x)));
    catalog=unique([...guide,...around,...extra]);
    const candidates=await withDetours(t,route,catalog,ai);
    if(id!==generation||!t.pending)return;
    const draft=recommend(t,route,candidates,ai);
    Object.assign(t,draft);
    delete t.pending;
    delete t.planError;
    persist();
    loading=false;
    refresh();
  }
  async function loadPlaces(){
    const id=generation,t=current;
    loading=true;
    if(!located(t.center)||(t.origin&&!located(t.fromPoint))){
      refresh();
      const find=async(field,name)=>{
        if(!name||located(t[field]))return;
        const found=await search(name);
        if(id===generation&&!located(t[field])&&found[0])t[field]=found[0];
      };
      await Promise.allSettled([find("fromPoint",t.originLabel),find("center",t.destinationLabel||t.destination)]);
      if(id!==generation)return;
      persist();
      catalog=initialPlaces(t.center).map(p=>({...p,curated:true}));
    }
    if(t.pending){
      try{await buildDraft(t,id);}
      catch{
        if(id!==generation||!t.pending)return;
        delete t.pending;t.planError=true;loading=false;persist();refresh();
      }
      return;
    }
    if(!located(t.center)){
      loading=false;refresh();return;
    }
    const fill=()=>{
      if(!t.suggest||t.days.some(d=>d.length))return;
      if(!catalog.length)return;
      seed(t,catalog);
      delete t.suggest;
      persist();
    };
    fill();
    refresh();
    const discoveries=[wikiPlaces(t.center)];
    if(!catalog.length)discoveries.push(nearby(t.center));
    else discoveries.push(guidePhotos(catalog));
    await Promise.allSettled(discoveries.map(async promise=>{
      const items=await promise;
      if(id!==generation)return;
      for(const item of items){
        if(!item.image)continue;
        const existing=catalog.find(p=>samePlace(p,item));
        if(existing){existing.image=item.image;existing.file=item.file;}
      }
      catalog=unique([...catalog,...items]);
      fill();
      if(tab!=="day")updatePlaces();
      else if(!drag&&!document.querySelector("dialog").open&&!document.querySelector(".schedule-stop"))refresh();
    }));
    if(id!==generation)return;
    loading=false;
    if(tab!=="day")updatePlaces();
    else if(!drag&&!document.querySelector(".schedule-stop"))refresh();
  }
  async function loadFood(){
    if(!located(current.center)||foodLoading)return;
    const id=generation;
    foodLoading=true;
    updatePlaces();
    const lookups=[nearby(current.center,true),search("restaurant",current.center)];
    await Promise.allSettled(lookups.map(async lookup=>{
      const results=await lookup;
      if(id!==generation)return;
      catalog=unique([...catalog,...results.filter(isFood)]);
      updatePlaces();
    }));
    if(id===generation){foodLoading=false;updatePlaces();}
  }
  function updateMap(){
    const itinerary=tab==="day";
    atlas?.update(current,day,all,itinerary?null:places);
    document.querySelector(".map-range").hidden=!itinerary;
    document.querySelectorAll("[data-all]").forEach(b=>b.setAttribute("aria-pressed",String(Boolean(Number(b.dataset.all))===all)));
    let caption="Select a numbered pin to add a place to your day.";
    if(itinerary){
      caption="Lines connect stops in order. Travel times are estimates based on distance.";
      if(current.origin){
        caption=current.plan?.path&&all?(current.plan.source==="road"?"Base driving route from OSRM. Detours to pins are not included.":"Approximate corridor from the guide. Check directions before travel."):"Route preview · Lines show the order of mapped stops.";
        if(!loading&&(!located(current.fromPoint)||!located(current.center)))caption="Some places couldn’t be mapped. Edit trip details to select a search result.";
      }
    }
    document.querySelector(".map-caption").textContent=caption;
  }
  function refresh(){
    const exportBtn=document.querySelector('[data-w="export"]');
    if(exportBtn)exportBtn.disabled=Boolean(current.pending);
    const side=document.querySelector(".trip-sidebar");
    if(!side)return;
    const left=side.scrollLeft,top=side.scrollTop;
    side.innerHTML=navigation(current,day,tab);
    side.scrollLeft=left;side.scrollTop=top;
    const editor=document.querySelector(".trip-editor");
    editor.innerHTML=tab==="day"?schedule(current,day,loading):explore(current,day,tab,category,query);
    if(tab==="day")updateMap();
    else updatePlaces();
  }
  function updatePlaces(){
    const container=document.querySelector(".places");
    if(!container)return;
    const t=current;
    if(tab==="wishlist")places=t.wishlist.slice();
    else{
      const q=normalize(query);
      const filtered=catalog.filter(p=>normalize(p.name+" "+p.category).includes(q));
      places=unique([...filtered,...matches]).filter(p=>category==="All"||group(p)===category);
      const priority=p=>Number(t.interests.includes(group(p)));
      places.sort((a,b)=>priority(b)-priority(a));
      places=places.slice(0,30);
    }
    container.innerHTML=placeRows(t,day,tab,places,tab!=="wishlist"&&(loading||searching||foodLoading));
    updateMap();
  }
  function findPlaces(text,immediate=false){
    query=text.trim();
    const id=++queryId;
    clearTimeout(timer);
    matches=[];
    searching=query.length>=2&&(located(current.center)||Boolean(current.origin));
    updatePlaces();
    if(!searching)return;
    timer=setTimeout(async()=>{
      try{
        const found=await search(query,current.center,!current.origin);
        if(id!==queryId)return;
        matches=found;
      }catch{}
      if(id===queryId){searching=false;updatePlaces();}
    },immediate?0:480);
  }
  function matchStop(input){
    const results=input.form.querySelector(".stop-matches");
    if(!results)return;
    clearTimeout(stopTimer);
    pin=null;
    const value=input.value.trim(),q=normalize(value);
    results.replaceChildren();
    if(q.length<2)return;
    const local=catalog.filter(p=>normalize(p.name).includes(q));
    function show(items){
      stopMatches=unique(items).slice(0,4);
      results.innerHTML=stopMatches.map((p,i)=>`<button type="button" data-w="match" data-index="${i}">${icon("pin",16)} <span>${e(p.name)}<small>${e(p.region||p.category)}</small></span></button>`).join("");
    }
    show(local);
    if(!located(current.center)&&!current.origin)return;
    stopTimer=setTimeout(async()=>{
      try{
        const hits=await search(value,current.center,!current.origin);
        if(input.isConnected&&input.value.trim()===value&&!pin)show([...local,...hits]);
      }catch{}
    },460);
  }
  function showStop(target,stop,position=null){
    pin=position;
    modal(stop?"Edit stop":"Add a stop",stopForm(current,target,stop,stop?.time||nextTime(current.days[target]),pin));
  }
  function changed(note){
    if(current.pending){delete current.pending;loading=false;}
    delete current.suggest;
    const ok=persist();
    document.querySelector("#dialog").close();
    refresh();
    if(ok&&note)message(note);
  }
  function editStop(form){
    const f=new FormData(form),name=f.get("name").trim(),from=Number(form.dataset.day);
    if(!name){form.elements.name.focus();return;}
    const source=current.days[from],old=source.find(s=>s.id===form.dataset.id);
    day=Number(f.get("day"));
    const stop={...old,id:old?.id||newId(),name,time:f.get("time"),notes:f.get("notes").trim()};
    if(old?.pick){delete stop.pick;delete stop.alternatives;}
    if(pin||!old||name!==old.name){
      stop.query=name;
      const match=catalog.find(p=>normalize(p.name)===normalize(name));
      const point=pin||match;stop.category=point?.category;
      stop.lat=point?.lat;stop.lng=point?.lng;
    }
    if(old)source.splice(source.indexOf(old),1);
    current.days[day].push(stop);
    current.days[day].sort((a,b)=>a.time.localeCompare(b.time));
    tab="day";all=false;
    changed(old?"Stop updated.":"Stop added.");
  }
  function editDetails(form){
    const f=new FormData(form);
    const n=f.get("end")?dayCount(f.get("start"),f.get("end")):Math.max(1,current.days.findLastIndex(d=>d.length)+1);
    const error=document.querySelector("#detail-error");
    if(!(n>=1&&n<=maxDays)){error.textContent="Choose a trip of 1 to 30 days.";return;}
    if(current.days.slice(n).some(d=>d.some(s=>!s.pick||s.kept))){error.textContent="Move the stops on later days before shortening this trip.";return;}
    current.days=Array.from({length:n},(_,i)=>current.days[i]||[]);
    if(current.origin){
      const route=readRoute(form);
      const different=current.originLabel!==route.originLabel||current.destinationLabel!==route.destinationLabel||current.transport!==route.transport;
      Object.assign(current,route);
      if(different)delete current.plan;
      // Preserve user choices but remove obsolete claims after any route change.
      for(const stop of current.days.flat())if(stop.kept){delete stop.pick;delete stop.alternatives;}
      current.pending=true;
      current.mode=["car","rental","taxi","motorcycle"].includes(route.transport)?"drive":"walk";
      query="";matches=[];category="All";tab="day";all=true;
    }
    Object.assign(current,{start:f.get("start"),people:Number(f.get("people")),budget:f.get("budget"),interests:f.getAll("interests")});
    day=Math.min(day,n-1);
    persist();paint();
    if(!current.pending&&current.interests.includes("Food"))loadFood();
  }
  function toggleWish(p){
    const index=current.wishlist.findIndex(s=>samePlace(p,s));
    if(index===-1)current.wishlist.push(p);
    else current.wishlist.splice(index,1);
    changed(index===-1?"Saved to wishlist.":"Removed from wishlist.");
  }
  function move(from,id,to,index){
    const affected=[...current.days[from],...current.days[to]];
    const original=affected.map(s=>s.time);
    if(!moveStop(current,from,id,to,index))return;
    affected.forEach((s,i)=>{if(s.time!==original[i]||s.id===id){delete s.pick;delete s.alternatives;}});
    day=to;tab="day";all=false;
    changed("Schedule updated.");
  }
  function endDrag(){
    document.querySelectorAll(".drop-target,.dragging").forEach(el=>el.classList.remove("drop-target","dragging"));
    drag=null;
  }
  function dropTarget(ev){
    return document.elementFromPoint(ev.clientX,ev.clientY)?.closest("[data-drop-day],[data-stop]");
  }
  document.addEventListener("pointerdown",ev=>{
    const row=ev.target.closest("[data-stop]");
    if(!row||ev.button!==0||ev.target.closest("button,a")||!ev.isPrimary)return;
    if(ev.pointerType==="touch"&&!ev.target.closest(".grip"))return;
    row.setPointerCapture(ev.pointerId);
    drag={id:row.dataset.stop,from:day,row,pointer:ev.pointerId,x:ev.clientX,y:ev.clientY};
  });
  document.addEventListener("pointermove",ev=>{
    if(!drag||ev.pointerId!==drag.pointer)return;
    if(Math.hypot(drag.x-ev.clientX,drag.y-ev.clientY)<5)return;
    drag.row.classList.add("dragging");
    document.querySelector(".drop-target")?.classList.remove("drop-target");
    const target=dropTarget(ev);
    if(target&&target!==drag.row)target.classList.add("drop-target");
  });
  document.addEventListener("pointerup",ev=>{
    if(!drag||ev.pointerId!==drag.pointer)return;
    const target=dropTarget(ev),{from,id}=drag;
    endDrag();
    if(!target)return;
    const to=target.dataset.dropDay;
    if(to!==undefined){
      if(Number(to)!==from)move(from,id,Number(to));
    }else move(from,id,day,Number(target.dataset.position));
  });
  document.addEventListener("pointercancel",endDrag);
  window.addEventListener("blur",endDrag);
  document.addEventListener("error",ev=>{
    if(ev.target.matches?.(".place-photo img"))ev.target.parentElement.hidden=true;
  },true);
  document.addEventListener("input",ev=>{
    if(ev.target.matches("#world-stop input[name=name]"))matchStop(ev.target);
    if(ev.target.matches("#find-place input"))findPlaces(ev.target.value);
  });
  document.addEventListener("change",ev=>{
    if(ev.target.id==="travel-mode"){current.mode=ev.target.value;changed();}
    if(ev.target.id==="target-day"){day=Number(ev.target.value);refresh();}
  });
  document.addEventListener("submit",ev=>{
    const form=ev.target;
    if(!["world-stop","trip-details","find-place"].includes(form.id))return;
    ev.preventDefault();
    if(form.id==="world-stop")editStop(form);
    if(form.id==="trip-details")editDetails(form);
    if(form.id==="find-place")findPlaces(form.querySelector("input").value,true);
  });
  document.addEventListener("click",ev=>{
    const btn=ev.target.closest("[data-w]");
    if(!btn||btn.disabled)return;
    const {w:action,id,index}=btn.dataset;
    if(action==="open"){
      const t=saved().find(s=>s.id===id);
      if(t)open(t);
      return;
    }
    if(action==="delete"){
      modal("Delete this saved trip?",`<p>This removes the itinerary from this browser.</p><div class="dialog-actions"><button class="secondary" data-act="close-dialog">Cancel</button><button class="danger" data-w="confirm-delete" data-id="${e(id)}">Delete trip</button></div>`);
      return;
    }
    if(action==="confirm-delete"){
      try{
        localStorage.removeItem(key+id);
        if(current?.id===id){current=null;sessionStorage.removeItem(draftKey);}
        paint();message("Trip deleted.");
      }catch{message("Could not delete this trip.");}
      return;
    }
    if(!current)return;
    const p=places[Number(index)];
    switch(action){
      case "retry-draft":
        current.pending=true;persist();paint();break;
      case "alternatives":{
        const s=current.days[day].find(s=>s.id===id);
        if(s)modal("Choose a different stop",draftChoices(current,s));
        break;
      }
      case "replace-pick":{
        const s=current.days[day].find(s=>s.id===id);
        const alt=s?.alternatives?.[Number(index)];
        if(!alt||current.days.flat().some(x=>samePlace(x,alt)))break;
        const {alternatives,...original}=s;
        Object.assign(s,alt,{id,alternatives:[original,...alternatives.filter(a=>a!==alt)],kept:true});
        changed("Stop replaced.");break;
      }
      case "save":
        if(persist(true)){paint();message("Saved in this browser. Future edits save automatically.");}
        break;
      case "details":{
        modal("Trip details",preferences(current));
        if(current.origin){
          const form=document.getElementById("trip-details");
          const cleanup=setupRouteForm(form,current);
          form.closest("#dialog").addEventListener("close",cleanup,{once:true});
        }
        break;
      }
      case "export":
        dl(current.destination.replace(/[^\p{L}\p{N} -]/gu,"").slice(0,70)+" itinerary.txt",journeyText(current),"text/plain;charset=utf-8");
        break;
      case "day":day=Number(btn.dataset.day);tab="day";all=false;refresh();break;
      case "tab":
        tab=btn.dataset.tab;refresh();
        if(tab==="explore"&&(category==="Food"||current.interests.includes("Food")))loadFood();
        break;
      case "category":
        category=btn.dataset.category;
        refresh();
        if(category==="Food")loadFood();
        break;
      case "pick":
        if(!p||current.days[day].some(s=>samePlace(s,p)))break;
        addPlace(current,day,p);
        changed(`Added to day ${day+1}.`);
        break;
      case "wish":if(p)toggleWish(p);break;
      case "fit":atlas?.fit();break;
      case "range":all=Boolean(Number(btn.dataset.all));updateMap();break;
      case "pin":atlas?.togglePin();break;
      case "focus":{
        const place=p||current.days[day].find(s=>s.id===id);
        if(located(place)){
          atlas?.focus(place);
          if(window.innerWidth<=850)document.querySelector(".atlas").scrollIntoView({block:"center"});
        }
        break;
      }
      case "match":{
        const form=document.querySelector("#world-stop");
        pin=stopMatches[Number(index)];
        form.elements.name.value=pin.name;
        form.querySelector(".stop-matches").textContent="Pinned on the map";
        break;
      }
      case "add":showStop(day,null);break;
      case "edit":{
        const target=Number(btn.dataset.day??day);
        const s=current.days[target].find(s=>s.id===id);
        if(s)showStop(target,s);
        break;
      }
      case "remove":
      case "earlier":
      case "later":{
        const form=document.querySelector("#world-stop"),from=Number(form.dataset.day);
        const list=current.days[from],idx=list.findIndex(s=>s.id===form.dataset.id);
        if(idx<0)return;
        if(action==="remove"){list.splice(idx,1);changed("Stop removed.");}
        else move(from,form.dataset.id,from,idx+(action==="earlier"?-1:1));
        break;
      }
    }
  });
  return {start,fromGuide,view,saved,rows,mount,unmount,get current(){return current;}};
}
