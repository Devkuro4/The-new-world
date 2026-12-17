import { neutralChatReply, casualStatusReply, saverMicroReply } from './pieckPersonality.ts';
import type { GroqChatMessage } from './groqClient.ts';

export const NO_ECHO_PREFERENCE = '[chat preference] Avoid parroting my messages.';
export const QUALITY_POLICY = 'Do not parrot the current message or your last reply. Interpret fragments using the recent exchange. Respond to the implied meaning, not merely the words. Acknowledge corrections through changed behavior. Avoid stiff filler and awkward grammar. Never invent missing context; ask briefly only when necessary.';
const normalize = (text:string) => text.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[\p{P}\p{Z}\s]+/gu,' ').trim();
export function isNoEchoCorrection(text:string):boolean {
 return /^(?:pieck[, ]+)?(?:please\s+)?(?:don['’]?t|do not|stop|quit|never)\s+(?:just\s+)?(?:repeat(?:ing)?|echo(?:ing)?|copy(?:ing)?|parrot(?:ing)?)\s+(?:after\s+)?(?:me|my (?:words|messages)|what i (?:say|said))\s*[.!]*$/i.test(text.trim());
}
export function localConversationReply(input:string, history:GroqChatMessage[], quote:string|undefined, fromBot:boolean|undefined, saver:boolean):string|undefined {
 if (quote && !fromBot) return undefined;
 const previous = (fromBot ? quote : undefined) || (history.at(-1)?.role==='assistant' ? history.at(-1)?.content : undefined);
 // A bare greeting or farewell is safe; hesitation, laughter and acknowledgments
 // can change meaning in a live thread, so leave those to the model.
 if (/^(?:hi+|hey+|hello+|gm|good morning|morning+|gn|good night|goodnight|thanks|thank you|thx|ty)[.!?]*$/i.test(input.trim())) return neutralChatReply(input);
 if (/^(?:hydd?|hyd|hru|how (?:are|r) (?:you|u)|how (?:you|u) (?:doing|doin))[.!?]*$/i.test(input.trim())) return casualStatusReply(input,previous);
 if (previous && /(?:how(?:'s it going| are you| you doing)|(?:^|[, ])you\?|wbu\?|hbu\?)/i.test(previous)) {
  const status = casualStatusReply(input,previous); if(status) return status;
 }
 if (quote || history.length) return undefined;
 return neutralChatReply(input) ?? (saver ? saverMicroReply(input) : undefined);
}
export function validateConversationReply(input:string, output:string, history:GroqChatMessage[], quote?:string):string {
 const answer=output.trim(); const a=normalize(answer), u=normalize(input);
 const greeting=/^(?:hi+|hey+|hello+|morning+|good morning|good night|goodnight|bye+|goodbye)$/i;
 const previous=history.at(-1)?.role==='assistant' ? history.at(-1)?.content : undefined;
 // Exact normalized echoes (including punctuation/case variants). Greetings may
 // legitimately mirror each other. Do not reject detailed quotations or translations.
 const explicitRepeat = /^(?:please\s+)?(?:repeat|quote|copy|say|translate|transcribe)\b/i.test(input.trim());
 const echo=!!a && a===u && !greeting.test(u) && !explicitRepeat;
 const repeated=!!a && !explicitRepeat && !greeting.test(a) && a.length>3 && (previous && a===normalize(previous) || quote && a===normalize(quote));
 const awkward=/^what (?:you['’]re|you are) saying[?.!]*$/i.test(answer);
 if (!answer || echo || repeated || awkward) {
  if (isNoEchoCorrection(input)) return 'fair enough';
  if (/^(?:nothing|nothin[g]?|nm|nvm)[.!]*$/i.test(input.trim())) return 'mhm';
  if (/^(?:i['’]?m not|im not|i am not|no|nah)[.!]*$/i.test(input.trim())) return 'alright then';
  // No additional API call. Silence is preferable to a fabricated answer;
  // a clarification is used only for very short ambiguous conversational turns.
  if(input.trim().length<40 && !/\?/.test(input)) return 'hm?';
  return '';
 }
 return answer;
}
