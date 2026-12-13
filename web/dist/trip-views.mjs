import {draftSummary,pickInfo} from "./draft-ui.mjs";
import {e,icon,select} from "./ui.mjs";
import {dateLabel,dayAt} from "./planner.mjs";
import {routeFields} from "./route-form.mjs";
import {leg,supportsEstimates,mapLink,directions,samePlace,routeTitle,routeLink,transportModes} from "./itinerary.mjs";
import {located} from "./discovery.mjs";
import {dayColor} from "./atlas.mjs";

const dateTitle=date=>dateLabel(date,{weekday:"long",month:"short",day:"numeric"});
const range=t=>dateLabel(t.start)+(t.openEnded?" · End date open":t.days.length>1?" – "+dateLabel(dayAt(t.start,t.days.length-1)):"");
const count=n=>n+" stop"+(n===1?"":"s");
export function workspace(t,kept){
  return `<div class="workspace shell">
    <header class="trip-intro"><div>
      <h1 id="page-title">${e(routeTitle(t))}</h1>
      <button data-w="details" class="trip-details" title="Edit trip details">${icon("calendar",16)} ${range(t)} · ${t.transport?e(transportModes[t.transport])+" · ":""}${t.people} traveler${t.people===1?"":"s"} ${t.budget?"· $"+e(t.budget)+" budget":""} ${icon("edit",15)}</button>
    </div>
    <div class="trip-tools">
      <button class="secondary" data-w="export" ${t.pending?"disabled":""}>${icon("download",17)} Download</button>
      <button class="primary" data-w="save">${icon(kept?"check":"bookmark",17)} ${kept?"Saved":"Save trip"}</button>
    </div></header>
    ${t.origin?`<div class="route-summary">
      <div class="endpoint-summary"><span class="route-badge">A</span><div><small>From</small><strong>${e(t.fromPoint?.region&&t.originLabel===t.origin?t.originLabel+", "+t.fromPoint.region:t.originLabel)}</strong></div></div>
      <div class="endpoint-summary"><span class="route-badge">B</span><div><small>To</small><strong>${e(t.center?.region&&t.destinationLabel===t.destination?t.destinationLabel+", "+t.center.region:t.destinationLabel)}</strong></div></div>
      ${routeLink(t)?`<a class="text-btn" href="${e(routeLink(t))}" target="_blank" rel="noopener">${["train","bus","transit"].includes(t.transport)?"Check transit":"A to B directions"}</a>`:""}
      <button type="button" class="text-btn" data-w="details">Edit trip</button>
    </div>`:""}
    ${t.notes||t.access?.answer==="yes"?`<details class="plan-notes"><summary>Trip notes &amp; preferences</summary>${t.notes?`<p>${e(t.notes)}</p>`:""}${t.access?.answer==="yes"?`<p>Travel needs · ${e(t.access.details||"Accessibility accommodations requested")}</p>`:""}</details>`:""}
    <div class="trip-grid">
      <nav class="trip-sidebar" aria-label="Trip navigation"></nav>
      <div class="trip-editor"></div>
      <section class="atlas" aria-label="Interactive trip map">
        <div class="map-bar"><div class="map-range"><button data-w="range" data-all="0">Day</button><button data-w="range" data-all="1">All days</button></div>
        <button data-w="pin" aria-pressed="false">Drop a pin</button><button data-w="fit" aria-label="Fit map to places" title="Fit map to places">${icon("compass",20)}</button></div>
        <div id="trip-map"></div><div class="map-notice" hidden>Map tiles unavailable. Pins show approximate locations.</div>
        <p class="map-caption"></p>
      </section>
    </div></div>`;
}
export function navigation(t,day,tab){
  const nav=(id,title,symbol)=>`<button data-w="tab" data-tab="${id}" aria-pressed="${tab===id}">${icon(symbol,17)} ${title}</button>`;
  return `${nav("explore","Explore","compass")}${nav("wishlist",`Wishlist · ${t.wishlist.length}`,"heart")}
    <div class="days-heading">Itinerary</div>
    ${t.days.map((stops,i)=>`<button data-w="day" data-day="${i}" data-drop-day="${i}" aria-pressed="${tab==="day"&&i===day}" style="--day-color:${dayColor(i)}">
      <span class="day-dot"></span><span>Day ${i+1}<small>${dateLabel(dayAt(t.start,i))}</small></span><span class="stop-count">${stops.length}</span></button>`).join("")}`;
}
function stopRow(t,day,s,i){
  const prev=t.days[day][i-1];
  const travel=prev&&!prev.pick&&!s.pick&&supportsEstimates(t)&&leg(prev,s,t.mode);
  const attrs=`data-id="${e(s.id)}"`;
  return `<li>${travel?`<a class="leg" href="${e(directions(prev,s,t.mode))}" target="_blank" rel="noopener">${icon("route",15)} ${travel}</a>`:""}
    <div data-stop="${e(s.id)}" data-position="${i}" class="schedule-stop">
      <span class="grip" aria-hidden="true"></span>
      <button class="stop-focus" data-w="focus" ${attrs} ${located(s)?"":"disabled"} aria-label="Show ${e(s.name)} on map">${i+1}</button>
      <div class="stop-body"><time>${e(s.time)}${s.pick?" · "+e(s.pick.kind)+" · "+e(s.pick.duration)+" min":""}</time><h3>${e(s.name)}</h3>${s.notes?`<p>${e(s.notes)}</p>`:""}
      ${pickInfo(t,s)}</div>
      <button class="icon-btn" data-w="edit" ${attrs} aria-label="Edit ${e(s.name)}" title="Edit or move stop">${icon("edit",17)}</button>
    </div></li>`;
}
export function schedule(t,day,loading){
  const stops=t.days[day],hasLeg=supportsEstimates(t)&&stops.some((p,i)=>!p.pick&&!stops[i-1]?.pick&&located(p)&&located(stops[i-1]));
  return `<section class="day-sheet" style="--day-color:${dayColor(day)}">
    <div class="sheet-title"><div><p class="eyebrow">DAY ${day+1} · ${count(stops.length)}</p>
    <h2>${dateTitle(dayAt(t.start,day))}</h2></div>
    ${hasLeg?`<select id="travel-mode" aria-label="Travel time estimates"><option value="walk">Walking</option><option value="drive" ${t.mode==="drive"?"selected":""}>Driving</option></select>`:""}</div>
    ${draftSummary(t,day)}
    ${!stops.length&&!t.pending?`<div class="plan-empty">${icon("map",25)}<p>${t.origin?(t.transport==="flight"?"Add an airport, a connection or a place to visit after landing.":"Add a stop along the way or explore places near your destination."):(loading?"Looking for nearby places…":"Pick a place from Explore, or add a stop of your own.")}</p></div>`:""}
    <ol class="schedule" aria-label="Stops for day ${day+1}">${stops.map((s,i)=>stopRow(t,day,s,i)).join("")}</ol>
    <div class="day-actions" ${t.pending?"hidden":""}><button class="primary" data-w="tab" data-tab="explore">${icon("compass",17)} Explore places</button>
    <button class="secondary" data-w="add">${icon("plus",16)} Add a stop</button></div>
    ${stops.length>1?'<p class="trip-hint">Drag to reorder or move to another day. Times follow the new order.</p>':""}
    ${!t.center&&!loading?'<p class="trip-hint">Choose a location with Drop a pin to explore nearby places.</p>':""}
  </section>`;
}
export function explore(t,day,tab,category,q){
  const wishlist=tab==="wishlist";
  return `<section><div class="sheet-title"><h2>${wishlist?"Wishlist":"Explore"}</h2><label class="target-day">Add to <select id="target-day">${t.days.map((_,i)=>`<option value="${i}" ${i===day?"selected":""}>Day ${i+1}</option>`).join("")}</select></label></div>
    ${wishlist?"":`<form class="place-search" id="find-place"><input type="search" aria-label="Search for places" placeholder="${t.origin?"Search any place along the way":"Search sights, cafés, parks…"}" maxlength="120" value="${e(q)}"><button type="submit" aria-label="Search">${icon("compass",19)}</button></form>
      <div class="category-bar">${["All","Sights","Food","Outdoors"].map(c=>`<button data-w="category" data-category="${c}" aria-pressed="${c===category}">${c}</button>`).join("")}</div>`}
    <div class="places"></div>
    <div class="day-actions"><button class="secondary" data-w="day" data-day="${day}">View day ${day+1}</button><button class="text-btn" data-w="add">${icon("plus",15)} Custom stop</button></div>
    </section>`;
}
function thumbnail(p){
  if(!p.image)return "";
  const src=p.image.startsWith("//")?"https:"+p.image:p.image;
  if(!/^https:\/\/(?:thumb|upload)\.wikimedia\.org\//.test(src))return "";
  const url="https://en.wikipedia.org/wiki/File:"+(p.file?encodeURIComponent(p.file):p.image.split("/").at(-2));
  return `<a class="place-photo" href="${e(url)}" target="_blank" rel="noopener" aria-label="Photo credit for ${e(p.name)}"><img src="${e(src)}" loading="lazy" alt="" width="60" height="60"></a>`;
}
export function placeRows(t,day,tab,places,busy){
  const empty=tab==="wishlist"?"Use the heart beside a place in Explore to save it here.":"No matches here. Try a different name, drop a pin, or add a custom stop.";
  return `${busy?'<p class="trip-hint" role="status">Searching nearby…</p>':""}
  ${!places.length&&!busy?`<div class="plan-empty"><p>${empty}</p></div>`:""}
  ${places.map((p,i)=>{
    const saved=t.wishlist.some(s=>samePlace(p,s));
    const added=t.days[day].some(s=>samePlace(p,s));
    return `<article class="place-row">
      ${thumbnail(p)}
      <button class="place-name" data-w="focus" data-index="${i}"><small>${i+1} · ${e(p.category||"Place")}</small><strong>${e(p.name)}</strong></button>
      <button class="icon-btn" data-w="wish" data-index="${i}" aria-pressed="${saved}" aria-label="${saved?"Remove from wishlist":"Save to wishlist"} ${e(p.name)}">${icon("heart",18)}</button>
      <button class="icon-btn add-place" data-w="pick" data-index="${i}" aria-label="${added?"Added":"Add"} ${e(p.name)} to day ${day+1}" ${added?"disabled":""}>${icon(added?"check":"plus",17)}</button></article>`;
  }).join("")}`;
}
export function stopForm(t,day,stop,time,pin){
  const index=t.days[day].indexOf(stop);
  const days=Object.fromEntries(t.days.map((_,i)=>[i,`Day ${i+1} · ${dateLabel(dayAt(t.start,i))}`]));
  return `<form id="world-stop" data-id="${e(stop?.id||"")}" data-day="${day}">
    ${pin?`<p class="trip-hint">Pinned at ${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}</p>`:""}
    <label class="field"><span>Place or activity</span><input name="name" required maxlength="160" placeholder="e.g. Lunch with friends" value="${e(stop?.pick?.unplaced?"":stop?.name||"")}" autocomplete="off"></label>
    ${!pin?'<div class="stop-matches" aria-live="polite"></div>':""}
    <div class="edit-pair">${select("day","Day",days,day)}<label class="field"><span>Start time</span><input name="time" type="time" required value="${e(time)}"></label></div>
    <label class="field"><span>Notes</span><textarea name="notes" rows="2" maxlength="500">${e(stop?.notes)}</textarea></label>
    ${stop&&t.days[day].length>1?`<div class="reorder-buttons"><button type="button" data-w="earlier" class="secondary" ${index===0?"disabled":""}>Move earlier</button><button type="button" data-w="later" class="secondary" ${index===t.days[day].length-1?"disabled":""}>Move later</button></div>`:""}
    <div class="dialog-actions">${stop?`<button type="button" class="text-btn" data-w="remove">Remove stop</button>`:""}<button class="primary" type="submit">${stop?"Save changes":"Add stop"}</button></div>
  </form>`;
}
export function preferences(t){
  const dates=`<div class="edit-pair">
    <label class="field"><span>Start date</span><input type="date" name="start" value="${e(t.start)}" required></label>
    <label class="field"><span>End date</span><input type="date" name="end" value="${dayAt(t.start,t.days.length-1)}" required></label></div>
    <label class="field"><span>Travelers</span><input name="people" min="1" max="6" type="number" required value="${t.people}"></label>`;
  return `<form id="trip-details">${t.origin?routeFields(t):dates}
    <label class="field"><span>Trip budget (USD)</span><input name="budget" type="number" min="0" step="0.01" placeholder="Optional" value="${e(t.budget)}"></label>
    <fieldset><legend>Travel interests</legend>${["Sights","Food","Outdoors"].map(x=>`<label><input name="interests" type="checkbox" value="${x}" ${t.interests.includes(x)?"checked":""}> ${x}</label>`).join("")}</fieldset>
    ${t.origin?'<p class="trip-hint">Saving rebuilds suggestions and keeps stops you added, edited or swapped. Set a time in your notes, for example “leave at 7 am” or “arrive at 2 pm”.</p>':""}
    <p class="trip-hint" id="detail-error" role="alert"></p><div class="dialog-actions"><button class="primary">Save changes</button></div></form>`;
}
