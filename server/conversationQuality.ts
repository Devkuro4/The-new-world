import { neutralChatReply, casualStatusReply, saverMicroReply } from './pieckPersonality.ts';
import type { GroqChatMessage } from './groqClient.ts';

export const NO_ECHO_PREFERENCE = '[chat preference] Avoid parroting my messages.';
export const QUALITY_POLICY = 'Do not parrot the current message or your last reply. Interpret fragments using the recent exchange. Respond to the implied meaning, not merely the words. Acknowledge corrections through changed behavior. Avoid stiff filler and awkward grammar. Never invent missing context; ask briefly only when necessary. Never claim to be scrolling, reading articles, watching videos or doing offline activities unless supported by actual context. Own earlier unsupported statements rather than denying you said them. No duplicated sentences or trailing repeated fragments.';
const normalize = (text:string) => text.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[\p{P}\p{Z}\s]+/gu,' ').trim();
export function isNoEchoCorrection(text:string):boolean {
 return /^(?:pieck[, ]+)?(?:please\s+)?(?:don['’]?t|do not|stop|quit|never)\s+(?:just\s+)?(?:repeat(?:ing)?|echo(?:ing)?|copy(?:ing)?|parrot(?:ing)?)\s+(?:after\s+)?(?:me|my (?:words|messages)|what i (?:say|said))\s*[.!]*$/i.test(text.trim());
}
export function localConversationReply(input:string, history:GroqChatMessage[], quote:string|undefined, fromBot:boolean|undefined, saver:boolean):string|undefined {
 if (quote && !fromBot) return undefined;
 // The ordinary activity question is safe only as a standalone message;
 // never fabricate a human activity to answer it.
 if (/^(?:wyd+|what (?:are|r) (?:you|u) (?:doing|doin))[.!?]*$/i.test(input.trim())) return 'talking to you';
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
// Remove repeated adjacent clauses and trailing shortened versions of the
// same clause in casual output; do not rewrite code, lyrics or quotations.
export function removeRepeatedClauses(output: string): string {
 const parts = output.match(/[^.!?\n]+[.!?]*|\n+/g) || [output];
 const kept: string[] = [];
 for (const part of parts) {
  const v = normalize(part), prev = normalize(kept.at(-1) || '');
  if (v && prev && (v === prev || (v.split(' ').length >= 2 && prev.startsWith(v + ' ')))) continue;
  kept.push(part);
 }
 return kept.join('').trim();
}
export function validateConversationReply(input:string, output:string, history:GroqChatMessage[], quote?:string):string {
 const casual = input.trim().length < 100 && !/\b(?:repeat|quote|copy|translate|transcribe|code|write|lyrics|poem|explain|list)\b/i.test(input);
 const answer=casual ? removeRepeatedClauses(output.trim()) : output.trim(); const a=normalize(answer), u=normalize(input);
 const greeting=/^(?:hi+|hey+|hello+|morning+|good morning|good night|goodnight|bye+|goodbye)$/i;
 const previous=history.at(-1)?.role==='assistant' ? history.at(-1)?.content : undefined;
 // Exact normalized echoes (including punctuation/case variants). Greetings may
 // legitimately mirror each other. Do not reject detailed quotations or translations.
 const explicitRepeat = /^(?:please\s+)?(?:repeat|quote|copy|say|translate|transcribe)\b/i.test(input.trim());
 const echo=!!a && a===u && !greeting.test(u) && !explicitRepeat;
 const repeated=!!a && !explicitRepeat && !greeting.test(a) && a.length>3 && (previous && a===normalize(previous) || quote && a===normalize(quote));
 const inventedActivity = /^(?:wyd+|what (?:are|r) (?:you|u) (?:doing|doin))[.!?]*$/i.test(input.trim()) && /\b(?:scrolling|reading (?:an? |some )?(?:article|book)|watching|eating|sleeping|drinking)\b/i.test(answer);
 if(inventedActivity) return 'talking to you';
 const earlier = quote || previous || '';
 const fabricatedArticle = /^(?:i(?:['’]m| am)\s+)?(?:just\s+)?(?:scrolling through|reading)\b[^\n]*\barticles?\b/i.test(earlier.trim());
 const articleFollowup = /\b(?:article|one (?:u(?:r|re| are)|you(?:['’]re| are)) reading|what stuff)\b/i.test(input);
 if (casual && fabricatedArticle && articleFollowup) return 'i said that, but there wasn’t actually an article. my bad';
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
