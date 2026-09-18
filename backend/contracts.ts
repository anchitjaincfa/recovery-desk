/** Future server-only contracts; no live integrations are wired. */
export type Action = "proceed" | "modify" | "replace" | "rest" | "abstain";
export interface Observation { athleteId:string; provider:string; eventId:string; metric:string; value:number|string; unit:string; observedAt:string; receivedAt:string; quality:"valid"|"suspect"|"invalid"; consentEventId:string }
export interface ProviderAdapter { verifyWebhook(body:Uint8Array,headers:Record<string,string>):Promise<boolean>; normalize(body:Uint8Array,receivedAt:string):Promise<Observation[]>; revoke(athleteId:string):Promise<void> }
export interface ObservationStore { insertIfNew(observation:Observation):Promise<"inserted"|"duplicate"> }
export interface ConsentGate { granted(athleteId:string,kind:"messaging"|"wearable",at:string):Promise<boolean> }
export interface DecisionResult { action:Action; ruleVersion:string; traceCodes:readonly string[]; explanationCode:string; inputDigest:string }
export interface DecisionEngine { decide(input:Readonly<{athleteId:string;sessionId:string;timezone:string;observations:readonly Observation[];now:string}>):DecisionResult }
export interface OutboundMessage { athleteId:string; decisionId:string; idempotencyKey:string; scheduledFor:string; body:string }
export interface Transport { readonly mode:"disabled"|"sandbox"|"live"; send(message:OutboundMessage):Promise<{transportRef:string}> }
export class DisabledTransport implements Transport { readonly mode="disabled" as const; async send(_message:OutboundMessage):Promise<never> { throw new Error("Outbound messaging disabled") } }
export interface SendLedger { reserve(message:OutboundMessage):Promise<"reserved"|"duplicate">; append(event:{key:string;state:"sent"|"failed"|"suppressed";reasonCode:string;transportRef?:string}):Promise<void> }
export interface SendGates { consent:ConsentGate; verifiedRecipient(athleteId:string):Promise<boolean>; quietHoursAllow(athleteId:string,at:string):Promise<boolean>; killSwitchOff():Promise<boolean> }
export async function sendIfAllowed(message:OutboundMessage,transport:Transport,ledger:SendLedger,gates:SendGates,now:string):Promise<"sent"|"suppressed"|"duplicate"> {
 if(await ledger.reserve(message)==="duplicate") return "duplicate";
 const allowed=transport.mode==="live" && await gates.killSwitchOff() && await gates.consent.granted(message.athleteId,"messaging",now) && await gates.verifiedRecipient(message.athleteId) && await gates.quietHoursAllow(message.athleteId,now);
 if(!allowed){await ledger.append({key:message.idempotencyKey,state:"suppressed",reasonCode:"gate_closed"});return "suppressed"}
 try {const result=await transport.send(message);await ledger.append({key:message.idempotencyKey,state:"sent",reasonCode:"accepted",transportRef:result.transportRef});return "sent"}
 catch {await ledger.append({key:message.idempotencyKey,state:"failed",reasonCode:"transport_failure"});return "suppressed"}
}
