import {e,icon,options} from "./ui.mjs";
import {dayAt} from "./planner.mjs";
import {localDestination,located,setupDestination} from "./discovery.mjs";
import {maxDays,transportModes} from "./itinerary.mjs";

const mic=`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></svg>`;
const swap=`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h17l-4-4m5 12H4l4 4"/></svg>`;

function endpoint(name,title,point,value){
  const selected=located(point)?`data-place="${e(JSON.stringify(point))}"`:"";
  return `<div class="route-field route-place">
    <label for="${name}">${icon(name==="origin"?"compass":"pin",17)} ${title}</label>
    <input id="${name}" name="${name}" role="combobox" autocomplete="off" aria-autocomplete="list" aria-controls="${name}-choices" aria-expanded="false" placeholder="${name==="origin"?"Where from?":"Where to?"}" maxlength="240" required ${selected} value="${e(value)}">
    <div id="${name}-choices" class="destinations" role="listbox" aria-label="${title} suggestions" hidden></div>
  </div>`;
}

export function routeFields(t={}){
  const end=t.days&&!t.openEnded?dayAt(t.start,t.days.length-1):"";
  const access=t.access||{};
  return `<div class="route-fields">
    <div class="route-pair">
      ${endpoint("origin","Starting point",t.fromPoint,t.originLabel||t.origin)}
      <button class="swap-places" type="button" aria-label="Swap starting point and destination">${swap}</button>
      ${endpoint("destination","Destination",t.center,t.destinationLabel||t.destination)}
    </div>
    <label class="route-field route-transport"><span>${icon("route",17)} Travel mode</span>
      <span class="select-wrap"><select name="transport" required><option value="">Choose how</option>${options(transportModes,t.transport)}</select>${icon("down",16)}</span>
    </label>
    <label class="route-field"><span>${icon("calendar",17)} Start date</span><input name="start" type="date" value="${e(t.start)}" required></label>
    <label class="route-field"><span>${icon("calendar",17)} End date <small>Optional</small></span><input name="end" type="date" value="${end}"></label>
    <div class="route-field party-size">
      <label for="party-size">${icon("group",17)} Travelers</label>
      <span class="select-wrap"><select id="party-size" name="people">${options(Object.fromEntries(Array.from({length:30},(_,i)=>[i+1,`${i+1} traveler${i?"s":""}`])),t.people||1)}</select>${icon("down",16)}</span>
      <button type="button" class="access-edit" ${t.people>1?"":"hidden"}>Travel needs</button>
    </div>
  </div>
  <div class="route-bottom">
    <div class="route-notes">
      <label for="trip-notes">Additional information <small>Optional</small></label>
      <div class="dictation">
        <textarea id="trip-notes" name="notes" rows="2" maxlength="2000" placeholder="Stops, timing, food preferences…">${e(t.notes)}</textarea>
        <button type="button" class="voice" aria-label="Dictate trip notes" title="Dictate trip notes" aria-pressed="false">${mic}</button>
      </div>
      <div class="voice-status" role="status"></div>
    </div>
    ${t.days?"":'<button type="submit" class="primary hero-button">Plan my trip</button>'}
  </div>
  <dialog class="access-dialog" aria-labelledby="access-title">
    <div class="modal-inner">
      <div class="modal-head"><h2 id="access-title">Travel needs</h2><button type="button" class="icon-btn" data-access="skip" aria-label="Close">${icon("close")}</button></div>
      <p>Does anyone in your group need mobility or accessibility accommodations?</p>
      <div class="access-choices"><button type="button" class="secondary" data-access="yes">Yes</button><button type="button" class="secondary" data-access="no">No</button></div>
      <label class="field access-info" hidden><span>What would help? (optional)</span><textarea maxlength="600" rows="3" placeholder="For example, step-free access, shorter walks or extra breaks">${e(access.details)}</textarea></label>
      <p class="trip-hint">This stays in your browser and is excluded from the downloaded itinerary.</p>
      <div class="dialog-actions"><button class="text-btn" type="button" data-access="skip">Skip</button><button class="primary" type="button" data-access="done" hidden>Done</button></div>
    </div>
  </dialog>`;
}

function bindNeeds(form,initial,cancelVoice){
  const dialog=form.querySelector(".access-dialog"),people=form.elements.people;
  const edit=form.querySelector(".access-edit"),details=dialog.querySelector(".access-info");
  const done=dialog.querySelector('[data-access="done"]');
  let asked=Number(people.value)>1;
  form.travelNeeds=initial||null;
  function show(){
    cancelVoice();
    const needs=form.travelNeeds;
    details.hidden=done.hidden=needs?.answer!=="yes";
    details.querySelector("textarea").value=needs?.details||"";
    dialog.querySelector('[data-access="yes"]').setAttribute("aria-pressed",String(!details.hidden));
    dialog.showModal();
  }
  edit.addEventListener("click",show);
  people.addEventListener("change",()=>{
    const group=Number(people.value)>1;
    edit.hidden=!group;
    if(!group){asked=false;form.travelNeeds=null;return;}
    if(!asked){asked=true;show();}
  });
  dialog.addEventListener("click",ev=>{
    const action=ev.target.closest("[data-access]")?.dataset.access;
    if(!action)return;
    if(action==="yes"){
      details.hidden=done.hidden=false;
      ev.target.closest("button").setAttribute("aria-pressed","true");
      details.querySelector("textarea").focus();
      return;
    }
    if(action==="no")form.travelNeeds={answer:"no"};
    if(action==="done")form.travelNeeds={answer:"yes",details:details.querySelector("textarea").value.trim()};
    dialog.close();
  });
}

export function dictation(form){
  const button=form.querySelector(".voice"),notes=form.elements.notes,status=form.querySelector(".voice-status");
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  let active=null;
  function reset(){
    active=null;
    notes.readOnly=false;
    button.setAttribute("aria-pressed","false");
    button.title="Dictate trip notes";
    button.setAttribute("aria-label",button.title);
  }
  function cancel(){
    const session=active;
    reset();
    if(session){session.abort();status.textContent="Dictation stopped. You can edit your notes.";}
  }
  button.addEventListener("click",()=>{
    if(active){
      status.textContent="Finishing dictation…";
      active.stop();
      return;
    }
    if(!Recognition){
      status.textContent="Dictation is unavailable here. Type your notes or use your keyboard’s microphone.";
      notes.focus();
      return;
    }
    const before=notes.value.trimEnd();
    if(before.length>=notes.maxLength){status.textContent="Your notes are full.";return;}
    try{
      const session=new Recognition();
      active=session;
      session.lang="en-US";
      session.continuous=true;
      session.interimResults=true;
      session.onresult=event=>{
        if(active!==session)return;
        const spoken=Array.from(event.results,r=>r[0].transcript.trim()).join(" ");
        const value=[before,spoken].filter(Boolean).join(" ");
        notes.value=value.slice(0,notes.maxLength);
        notes.scrollTop=notes.scrollHeight;
        if(value.length>=notes.maxLength){cancel();status.textContent="Notes are full. Review the last sentence.";}
      };
      session.onerror=event=>{
        if(active!==session)return;
        reset();
        status.textContent=({ "not-allowed":"Microphone access was denied. Allow it in your browser or type your notes.",
          "audio-capture":"No microphone was found. You can type your notes.",
          "no-speech":"No speech detected. Try again or type your notes."
        })[event.error]||"Dictation stopped. Try again or type your notes.";
      };
      session.onend=()=>{
        if(active!==session)return;
        reset();status.textContent="Dictation stopped. You can edit your notes.";
      };
      session.onstart=()=>{if(active===session)status.textContent="Listening in English. Tap the microphone to stop.";};
      session.start();
      button.setAttribute("aria-pressed","true");
      button.title="Stop dictation";
      button.setAttribute("aria-label",button.title);
      notes.readOnly=true;
      status.textContent="Starting microphone…";
    }catch{reset();status.textContent="Couldn’t start dictation. You can type your notes.";}
  });
  const onHide=()=>{if(document.hidden)cancel();};
  document.addEventListener("visibilitychange",onHide);
  form.addEventListener("submit",cancel);
  window.addEventListener("pagehide",cancel);
  return {cancel,dispose(){
    cancel();
    document.removeEventListener("visibilitychange",onHide);
    window.removeEventListener("pagehide",cancel);
    form.removeEventListener("submit",cancel);
  }};
}

export function setupRouteForm(form,t){
  const {origin,destination,start,end}=form.elements;
  for(const input of [origin,destination]){
    setupDestination(input);
    input.addEventListener("input",()=>input.setCustomValidity(input.value&&!input.value.trim()?"Enter a place name.":""));
  }
  form.querySelector(".swap-places").addEventListener("click",()=>{
    const from=[origin.value,origin.dataset.place];
    for(const [input,value,point] of [[origin,destination.value,destination.dataset.place],[destination,...from]]){
      input.value=value;
      input.dataset.place=point||"";
      input.setCustomValidity(value&&!value.trim()?"Enter a place name.":"");
    }
  });
  function updateDates(){
    end.min=start.value;
    end.max=start.value?dayAt(start.value,maxDays-1):"";
  }
  start.addEventListener("input",updateDates);
  updateDates();
  const voice=dictation(form);
  bindNeeds(form,t?.access,voice.cancel);
  return voice.dispose;
}

export function readRoute(form){
  const {origin,destination,transport,notes,people,end}=form.elements;
  function point(input,near){
    return JSON.parse(input.dataset.place||"null")||localDestination(input.value.trim(),near);
  }
  const first=point(origin),endPoint=point(destination,first);
  const fromPoint=point(origin,endPoint),center=point(destination,fromPoint);
  return {
    origin:fromPoint?.name||origin.value.trim(),originLabel:origin.value.trim(),fromPoint,
    destination:center?.name||destination.value.trim(),destinationLabel:destination.value.trim(),center,
    transport:transport.value,notes:notes.value.trim(),openEnded:!end.value,
    access:Number(people.value)>1?form.travelNeeds:null
  };
}
