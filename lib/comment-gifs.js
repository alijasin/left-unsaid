import {createHmac,timingSafeEqual} from 'node:crypto';

function signed(payload, key) {
 return createHmac('sha256', key).update('margin-klipy-gif:').update(payload).digest();
}

export function klipyResult(item, key) {
 const rendition = item?.media_formats?.tinygif;
 const src = rendition?.url;
 if (typeof src !== 'string' || src.length > 1500 || !/^https:\/\/static\.klipy\.com\/[^\s]+$/i.test(src)) return null;
 if (typeof item.id !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(item.id)) return null;
 const gif = { id:item.id, src, title:typeof item.content_description === 'string' && item.content_description.trim()
  ? item.content_description.trim().slice(0,180) : typeof item.title === 'string' && item.title.trim() ? item.title.trim().slice(0,180) : 'Reaction GIF' };
 const payload = Buffer.from(JSON.stringify(gif)).toString('base64url');
 return {...gif, token:payload+'.'+signed(payload,key).toString('base64url')};
}

export function readGifSelection(token, key = process.env.KLIPY_API_KEY?.trim()) {
 if (!key || typeof token !== 'string' || token.length > 3000 || !/^[\w-]+\.[\w-]{43}$/.test(token)) return null;
 const [payload, signature] = token.split('.');
 const supplied = Buffer.from(signature,'base64url');
 if (supplied.length !== 32 || !timingSafeEqual(supplied,signed(payload,key))) return null;
 return JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));
}
