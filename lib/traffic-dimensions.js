// Store only coarse categories. Never persist URLs, query strings or user agents.
// Match host boundaries so lookalike domains cannot impersonate a source.
const aiHosts=[
 ['ChatGPT',/(^|\.)(chatgpt\.com|chat\.openai\.com)$/],
 ['Perplexity',/(^|\.)perplexity\.ai$/],
 ['Copilot',/(^|\.)copilot\.microsoft\.com$/],
 ['Gemini',/(^|\.)gemini\.google\.com$/],
 ['Claude',/(^|\.)claude\.ai$/],
 ['Poe',/(^|\.)poe\.com$/],
 ['DeepSeek',/(^|\.)deepseek\.com$/]
];
const searchHosts=[['Google',/(^|\.)google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/],['Bing',/(^|\.)bing\.com$/],['DuckDuckGo',/(^|\.)duckduckgo\.com$/],['Yahoo',/(^|\.)search\.yahoo\.com$/],['Ecosia',/(^|\.)ecosia\.org$/],['Baidu',/(^|\.)baidu\.com$/],['Yandex',/(^|\.)yandex\.(com|ru)$/]];
export function trafficDimensions(headers,referrer,siteOrigin){
 const agent=(headers.get('user-agent')||'').slice(0,512);
 const device=/ipad|tablet|android(?!.*mobile)/i.test(agent)?'Tablet':/mobile|iphone|ipod|windows phone/i.test(agent)?'Phone':/windows|macintosh|linux|cros/i.test(agent)?'Desktop':'Other';
 let source='Direct';
 if(typeof referrer==='string'&&referrer.length){
  try{const url=new URL(referrer);if(!['http:','https:'].includes(url.protocol))source='Other referral';
   else if(url.origin===new URL(siteOrigin).origin)source='Internal';
   else source=aiHosts.find(([,pattern])=>pattern.test(url.hostname.toLowerCase()))?.[0]||searchHosts.find(([,pattern])=>pattern.test(url.hostname.toLowerCase()))?.[0]||'Other referral';
  }catch{source='Other referral';}
 }
 return {source,device};
}

export function isAIReferral(label){return aiHosts.some(([name])=>name===label);}
