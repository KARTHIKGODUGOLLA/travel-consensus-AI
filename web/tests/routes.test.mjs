import test from "node:test";
import assert from "node:assert/strict";
import {routeFields,readRoute,dictation} from "../dist/route-form.mjs";
import {createJourney,dayCount,journeyText,routeLink,addPlace} from "../dist/itinerary.mjs";

function makeTrip(transport="car",people=3){
  const place=value=>({value,dataset:{}});
  const form={elements:{origin:place("Boston"),destination:place("New York"),notes:{value:"Coffee break"},people:{value:String(people)},transport:{value:transport},end:{value:""}},travelNeeds:{answer:"yes",details:"Short walks"}};
  const route=readRoute(form);
  return Object.assign(createJourney(route.destination,"2027-01-05",dayCount("2027-01-05",""),people,route.center),route);
}

test("a trip without an end date keeps the end field blank when reopened",()=>{
  const t=makeTrip();
  assert.equal(t.days.length,1);
  assert.equal(t.openEnded,true);
  assert.match(routeFields(t),/name="end" type="date" value=""/);
  assert.match(routeFields(t),/Short walks/);
  assert.equal(makeTrip("train",1).access,null);
  const download=journeyText(t);
  assert.match(download,/Boston to New York itinerary/);
  assert.match(download,/End date open/);
  assert.match(download,/Own car/);
  assert.doesNotMatch(download,/Short walks|Coffee break/);
});

test("directions and time estimates respect the selected travel mode",()=>{
  for(const [mode,travel] of Object.entries({car:"driving",train:"transit",walk:"walking",bike:"bicycling"})){
    const t=makeTrip(mode);
    const params=new URL(routeLink(t)).searchParams;
    assert.equal(params.get("travelmode"),travel);
    assert.equal(params.get("origin"),[t.fromPoint.lat,t.fromPoint.lng].join(","));
    assert.equal(params.get("destination"),[t.center.lat,t.center.lng].join(","));
  }
  const flight=makeTrip("flight");
  addPlace(flight,0,flight.fromPoint);
  addPlace(flight,0,flight.center);
  assert.equal(routeLink(flight),"");
  assert.doesNotMatch(journeyText(flight),/walk est|drive est|travelmode/);
});

test("voice notes preserve typed text, handle denial and stop when hidden",()=>{
  const form=new EventTarget(),button=new EventTarget(),status={};
  button.setAttribute=(key,value)=>{button[key]=value;};
  const notes={value:"Quiet roads.",maxLength:2000,focus(){}};
  form.elements={notes};
  form.querySelector=selector=>selector===".voice"?button:status;
  let session;
  class Speech {
    start(){session=this;}
    abort(){this.aborted=true;}
    stop(){this.onend();}
  }
  globalThis.window=new EventTarget();
  globalThis.document=new EventTarget();
  window.SpeechRecognition=Speech;
  const voice=dictation(form);
  const click=()=>button.dispatchEvent(new Event("click"));
  click();
  session.onstart();
  for(const transcript of ["add","add a stop"])session.onresult({results:[[{transcript}]]});
  assert.equal(notes.value,"Quiet roads. add a stop");
  click();
  assert.equal(notes.readOnly,false);
  click();
  session.onerror({error:"not-allowed"});
  assert.match(status.textContent,/denied/);
  assert.equal(notes.readOnly,false);
  click();
  document.hidden=true;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.ok(session.aborted);
  assert.equal(notes.readOnly,false);
  voice.dispose();
  delete window.SpeechRecognition;
  const fallback=new EventTarget();
  fallback.elements=form.elements;
  const otherButton=new EventTarget();
  otherButton.setAttribute=button.setAttribute;
  fallback.querySelector=selector=>selector===".voice"?otherButton:status;
  const plain=dictation(fallback);
  otherButton.dispatchEvent(new Event("click"));
  assert.match(status.textContent,/unavailable/);
  plain.dispose();
  delete globalThis.window;
  delete globalThis.document;
});
