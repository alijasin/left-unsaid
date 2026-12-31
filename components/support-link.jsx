import {supportUrl} from '../lib/support-settings.js';
const defaultSupportUrl='https://ko-fi.com/leftunsaiddono';
export default function SupportLink({label='Support Left Unsaid'}) {
 const href=supportUrl()||defaultSupportUrl;
 return <a className="support-link" href={href} target="_blank" rel="noopener noreferrer" aria-label={label+' on Ko-fi'}>{label} <span aria-hidden="true">↗</span></a>;
}
