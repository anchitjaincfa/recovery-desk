// Recovery Desk decision core. Pure, deterministic, fictional-demo logic.
export const RULESET_VERSION = "2026-09-17.2";
const names = ["sleepHours","restingHrDeltaBpm","hrvDeltaPercent","recentLoadRatio"];
const maxAge = { sleepHours:36, restingHrDeltaBpm:48, hrvDeltaPercent:48, recentLoadRatio:72 };
const ranges = { sleepHours:[0,14], restingHrDeltaBpm:[-30,30], hrvDeltaPercent:[-80,200], recentLoadRatio:[0,3] };
const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const validTime = value => typeof value === "string" && iso.test(value) && Number.isFinite(Date.parse(value));
const copy = {
  as_planned:"Use your planned session and adjust to how you feel.",
  reduce_intensity:"Consider a lighter version of your planned session; adjust to how you feel.",
  easy_only:"Consider an easy session or rest instead of the planned intensity; adjust to how you feel."
};
function penalty(name,value){
  if(name==="sleepHours") return value<5?3:value<6.5?2:value<7?1:0;
  if(name==="restingHrDeltaBpm") return value>=10?3:value>=6?2:value>=3?1:0;
  if(name==="hrvDeltaPercent") return value<=-30?3:value<=-20?2:value<=-10?1:0;
  return value>=1.8?2:value>=1.4?1:0;
}
function description(name,flag){
  if(name==="sleepHours") return flag?"Recorded sleep was shorter than the planning reference.":"Recorded sleep did not add a caution flag.";
  if(name==="restingHrDeltaBpm") return flag?"Resting heart rate was above your supplied baseline.":"Resting heart rate did not add a caution flag.";
  if(name==="hrvDeltaPercent") return flag?"HRV was below your supplied baseline.":"HRV did not add a caution flag.";
  return flag?"Recent load was elevated relative to the supplied comparison.":"Recent load did not add a caution flag.";
}
export function assessWorkout(plan,wearable,now){
  if(!plan || typeof plan.sport!=="string" || !plan.sport.trim() ||
     !Number.isFinite(plan.durationMinutes) || plan.durationMinutes<=0 || plan.durationMinutes>1440 ||
     !["easy","moderate","hard"].includes(plan.intensity) ||
     !wearable || typeof wearable!=="object" || !validTime(now)){
    throw new TypeError("Invalid workout, wearable data, or planning timestamp.");
  }
  const reference=Date.parse(now), factors=[], inputsMissing=[], inputsStale=[], inputsInvalid=[];
  let score=0,reliableCount=0;
  for(const name of names){
    const metric=wearable[name];
    if(metric===undefined){inputsMissing.push(name);continue}
    if(!metric || typeof metric!=="object"){inputsInvalid.push(name);continue}
    const measured=validTime(metric.measuredAt)?Date.parse(metric.measuredAt):Number.NaN;
    const [min,max]=ranges[name];
    if(!Number.isFinite(metric.value)||!Number.isFinite(measured)||measured>reference||
       (metric.baselineDays!==undefined&&(!Number.isInteger(metric.baselineDays)||metric.baselineDays<0))){
      inputsInvalid.push(name);continue;
    }
    const severe=name==="sleepHours"||name==="hrvDeltaPercent"?metric.value<min:metric.value>max;
    const benign=name==="sleepHours"||name==="hrvDeltaPercent"?metric.value>max:metric.value<min;
    if(benign){inputsInvalid.push(name);continue}
    if(severe)inputsInvalid.push(name);
    const value=Math.max(min,Math.min(max,metric.value));
    if((reference-measured)/3600000>maxAge[name]){inputsStale.push(name);continue}
    if(name!=="sleepHours"&&(metric.baselineDays??0)<14){
      factors.push({metric:name,impact:"neutral",detail:"Baseline history is too short to use this signal."});continue;
    }
    reliableCount++;
    const impact=penalty(name,value);score+=impact;
    factors.push({metric:name,impact:impact>0?"caution":"neutral",
      detail:severe?"Reading was outside the expected range in a cautious direction; verify the device data.":description(name,impact>0)});
  }
  const confidence=reliableCount===0?"insufficient":reliableCount===1?"low":reliableCount===2?"moderate":"high";
  const band=score>=3?"lower_than_usual":reliableCount<2?"insufficient_data":"typical";
  const adjustment=band!=="lower_than_usual"?"as_planned":
    plan.intensity==="hard"?"easy_only":plan.intensity==="moderate"?"reduce_intensity":"as_planned";
  const prefix=confidence==="insufficient"?"There is not enough current, reliable wearable data to assess readiness. ":
    confidence==="low"?"This assessment uses limited current data. ":"";
  const easyCaution=band==="lower_than_usual"&&plan.intensity==="easy"?
    "Your current signals suggest extra caution even with an easy plan. ":"";
  return {band,confidence,adjustment,recommendation:prefix+easyCaution+copy[adjustment],
    factors,inputsMissing,inputsStale,inputsInvalid,rulesetVersion:RULESET_VERSION};
}
export function contextKind(value){
  const v=String(value??"").toLowerCase().trim();
  if(v==="1")return"good";if(v==="2")return"sore";if(v==="3")return"fatigue";
  if(/\b(chest pain|chest hurts|tight chest|faint|shortness of breath|dizz\w*|fever|sick|ill|flu|covid|cough\w*|nausea|nauseous|vomit\w*|infection|migraine)\b/.test(v))return"ill";
  if(/\b(injur\w*|pain|hurt\w*)\b/.test(v))return"pain";
  if(/exhaust|drained|fatigue|wiped/.test(v))return"fatigue";
  if(/sore|stiff|heavy legs/.test(v))return"sore";
  if(/\b([1-2]?[0-9]|30)\s*(min|minutes)\b|short on time|only.*min/.test(v))return"time";
  return"other";
}
const outcomes={
  proceed:{title:"Proceed",summary:"Your plan fits what the available signals suggest today.",action:"Keep the planned session. Start easy and adjust if how you feel changes."},
  modify:{title:"Modify",summary:"Keep the commitment, reduce the load.",action:"Shorten the session and stay at an easy, conversational effort. Skip intensity today."},
  replace:{title:"Replace",summary:"Protect the training habit without forcing today's planned stress.",action:"Swap the planned session for 20-30 minutes of easy movement, or take the day off if discomfort persists."},
  rest:{title:"Rest",summary:"Do not optimize a workout around possible illness or concerning symptoms.",action:"Skip the session. For severe, unusual, or worsening symptoms, seek appropriate medical care."}
};
export function evaluate({day,replies=[]}){
  if(!day||!Array.isArray(replies))throw new TypeError("Invalid demo day or replies.");
  const now=day.now||"2026-09-17T12:00:00Z";
  const duration=Number(day.durationMinutes)||({easy:40,moderate:60,hard:45,long:80}[day.type]||40);
  const intensity=day.type==="long"?"easy":day.type||"easy";
  const plan={sport:day.sport||"running",durationMinutes:duration,intensity};
  const wearable=day.wearable||{};
  const assessment=assessWorkout(plan,wearable,now);
  const kinds=replies.filter(x=>!/^(STOP|START|HELP)$/i.test(x)).map(contextKind);
  let state,rule,reason,confidence;
  if(day.context==="ill"||kinds.includes("ill")||kinds.includes("pain")){
    state="rest";rule="SAFETY";reason="A report of illness, injury, or concerning symptoms overrides the workout plan.";confidence="Conservative safety response";
  }else if(kinds.includes("fatigue")){
    state="rest";rule="REPORTED FATIGUE";reason="Your reported exhaustion takes priority over sample wearable signals.";confidence="Based on your reply";
  }else if(day.context==="sore"||kinds.includes("sore")){
    state=plan.intensity==="easy"?"modify":"replace";rule="REPORTED SORENESS";
    reason="You reported soreness. Consider lowering impact and intensity rather than forcing the plan.";confidence="Based on your reply";
  }else if(kinds.includes("time")){
    state="modify";rule="TIME CONSTRAINT";reason="Your time constraint changes the feasible session, not your commitment.";confidence="Based on your reply";
  }else if(assessment.band==="lower_than_usual"){
    state="modify";rule="LOW RECOVERY";reason="Current sample signals suggest reducing the planned load.";confidence=assessment.confidence+" confidence";
  }else if(assessment.band==="insufficient_data"){
    state="modify";rule=assessment.inputsStale.length?"STALE DATA":"COLD START";
    reason="Current reliable wearable evidence is limited; this is not a green light to increase the plan.";confidence="Low confidence";
  }else{
    state="proceed";rule="PLAN SUPPORTED";reason="Current sample signals do not call for a change.";confidence=assessment.confidence+" confidence";
  }
  return {state,...outcomes[state],reasons:[reason,...assessment.factors.filter(f=>f.impact==="caution").map(f=>f.detail)],
    rule,confidence,assessment};
}
if(typeof window!=="undefined")window.RecoveryCore={assessWorkout,contextKind,evaluate,RULESET_VERSION};
