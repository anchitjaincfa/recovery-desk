/** Future server-only design contracts. Not wired to the public demo. */
export type Action = "proceed"|"modify"|"replace"|"rest"|"abstain";
export interface Observation { athleteId:string; provider:string; eventId:string; metric:string; value:number|string; unit:string; observedAt:string; receivedAt:string; quality:"valid"|"suspect"|"invalid"; consentEventId:string }
export interface VerifiedEnvelope { provider:string; providerSubject:string; eventId:string; rawBody:Uint8Array }
export interface ProviderAdapter { verifyWebhook(body:Uint8Array,headers:Record<string,string>):Promise<VerifiedEnvelope>; normalize(envelope:VerifiedEnvelope,athleteId:string,receivedAt:string):Promise<Observation[]>; revoke(athleteId:string):Promise<"revoked"|"retry_required"> }
export interface ProviderBinding { resolve(provider:string,providerSubject:string):Promise<{athleteId:string;consentEventId:string}|null> }
export interface ObservationStore { insertIfNew(observation:Observation):Promise<"inserted"|"duplicate"> }
export interface ConsentGate { granted(athleteId:string,kind:"messaging"|"wearable"|"analytics",at:string):Promise<boolean> }
export interface DecisionResult { action:Action; ruleVersion:string; traceCodes:readonly string[]; explanationCode:string; inputDigest:string; encryptedInputSnapshot:Uint8Array; keyRef:string }
export interface DecisionEngine { decide(input:Readonly<{athleteId:string;sessionId:string;timezone:string;observations:readonly Observation[];now:string}>):DecisionResult }
export interface OutboundMessage { athleteId:string; decisionId:string; idempotencyKey:string; scheduledFor:string; body:string }
export interface Transport { readonly mode:"disabled"|"sandbox"|"live"; send(message:OutboundMessage):Promise<{transportRef:string}> }
export class DisabledTransport implements Transport { readonly mode="disabled" as const; async send(_message:OutboundMessage):Promise<never> { throw new Error("Outbound messaging disabled") } }
export interface SendLease { /** Transactional lease; duplicate means an active or completed message. */ reserve(message:OutboundMessage):Promise<"reserved"|"duplicate">; append(event:{key:string;state:"sent"|"failed"|"suppressed";reasonCode:string;transportRef?:string}):Promise<void> }
export interface SendGates { consent:ConsentGate; verifiedRecipient(athleteId:string):Promise<boolean>; quietHoursAllow(athleteId:string,at:string):Promise<boolean>; frequencyAllows(athleteId:string,at:string):Promise<boolean>; killSwitchOff():Promise<boolean> }
export interface Clock { now():string }
export type SendOutcome = "sent"|"suppressed"|"duplicate"|"failed";
/** Illustrative only: production requires atomic lease, bounded retry and final consent recheck. */
export async function sendIfAllowed(message:OutboundMessage,transport:Transport,lease:SendLease,gates:SendGates,clock:Clock):Promise<SendOutcome> {
 if(await lease.reserve(message)==="duplicate") return "duplicate";
 try {
  const now=clock.now();
  const checks:[string,()=>Promise<boolean>][]=[
   ["transport_disabled",async()=>transport.mode!=="disabled"],
   ["kill_switch",()=>gates.killSwitchOff()],
   ["consent",()=>gates.consent.granted(message.athleteId,"messaging",now)],
   ["recipient",()=>gates.verifiedRecipient(message.athleteId)],
   ["quiet_hours",()=>gates.quietHoursAllow(message.athleteId,now)],
   ["frequency_cap",()=>gates.frequencyAllows(message.athleteId,now)]
  ];
  for(const [reason,check] of checks) if(!(await check())) {await lease.append({key:message.idempotencyKey,state:"suppressed",reasonCode:reason});return "suppressed"}
  const result=await transport.send(message);
  await lease.append({key:message.idempotencyKey,state:"sent",reasonCode:"accepted",transportRef:result.transportRef});
  return "sent";
 } catch {
  await lease.append({key:message.idempotencyKey,state:"failed",reasonCode:"send_or_gate_failure"});
  return "failed";
 }
}
