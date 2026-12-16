import assert from 'node:assert/strict';
process.env.GROQ_API_KEY='mock';process.env.GEMINI_API_KEY='mock';delete process.env.MISTRAL_API_KEY;
const m=await import('./groqClient.ts');let calls=[];let notices=[];m.setAiNotice(x=>notices.push(x));
globalThis.fetch=async(url,opts)=>{calls.push(url);assert.equal(JSON.parse(opts.body).messages[0].content,'personality');return url.includes('groq.com')?new Response('{}',{status:429,headers:{'retry-after':'120'}}):Response.json({choices:[{message:{content:'heyy'}}]});};
assert.equal(await m.askGroqText('hi','personality'),'heyy');assert.equal(calls.length,2);assert.match(notices[0],/groq: HTTP 429/);assert.match(notices[0],/gemini/);assert.equal(await m.askGroqText('hi','personality'),'heyy');assert.equal(calls.length,3);assert.equal(notices.length,1);assert.match(m.aiControl('usage'),/cooldown/);console.log('AI router mocked failover, notification and cooldown passed');

assert.equal(m.aiControl("cerebras"), "Use .ai status/usage/auto/groq/gemini/mistral");
assert.doesNotMatch(m.aiControl("status"), /cerebras/i);
process.env.MISTRAL_API_KEY="mock"; globalThis.fetch=async(url)=>url.includes("googleapis.com")?new Response("{}",{status:429}):url.includes("mistral.ai")?Response.json({choices:[{message:{content:"fallback"}}]}):(()=>{throw Error("unexpected provider")})();
assert.equal(await m.askGroqText("hi","personality"),"fallback"); assert.match(notices.at(-1),/mistral/); console.log("Mistral fallback and removed provider checks passed");
const snapshot=JSON.parse(JSON.stringify(m.aiSnapshot()));m.restoreAiSnapshot();assert.match(m.aiControl('status'),/Active: none/);m.restoreAiSnapshot(snapshot);assert.match(m.aiControl('status'),/Active: mistral/);assert.match(m.aiControl('usage'),/cooldown/);
assert.equal(m.classifyAi('lol'), 'casual');assert.equal(m.classifyAi('explain gravity'), 'standard');assert.equal(m.classifyAi('debug this algorithm'), 'advanced');assert.equal(m.classifyAi('yes',true),'standard');
const history=Array.from({length:12},(_,i)=>({role:i%2?'assistant':'user',content:'x'.repeat(1000)}));assert.ok(m.compactHistory(history,'casual').reduce((n,x)=>n+x.content.length,0)<=1000);assert.ok(m.compactHistory(history,'advanced').length>m.compactHistory(history,'casual').length);
m.restoreAiSnapshot();let models=[];globalThis.fetch=async(url,opts)=>{const body=JSON.parse(opts.body);models.push(body.model);return Response.json({choices:[{message:{content:'ok'}}]});};await m.askGroqText('lol','personality',[],'casual');await m.askGroqText('debug','personality',[],'advanced');assert.deepEqual(models,['openai/gpt-oss-20b','openai/gpt-oss-120b']);
const expired=m.aiSnapshot();expired.stats.groq.until=Date.now()-1;m.restoreAiSnapshot(expired);await m.askGroqText('hey','personality',[],'casual');assert.equal(models.at(-1),'openai/gpt-oss-20b');console.log('Routing tiers, context budgets, snapshot roundtrip and expired cooldown recovery passed');
