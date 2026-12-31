import SupportLink from './support-link.jsx';
export default function SiteFooter({description='A quiet place to read closely.',children}) {
  return <footer className="site-footer"><div className="site-footer-brand"><a className="brand" href="/" aria-label="Left Unsaid home">Left<span> Unsaid</span></a>{description&&<p>{description}</p>}</div>{children&&<div className="source-note">{children}</div>}<SupportLink label="Support the library"/></footer>;
}
