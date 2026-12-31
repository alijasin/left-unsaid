export default function SiteHeader({children,strap,navLabel='Site navigation',className=''}) {
  const classes=['site-header',className].filter(Boolean).join(' ');
  return <header className={classes}><a className="brand" href="/" aria-label="Left Unsaid home">Left<span> Unsaid</span></a>{strap&&<span className="strap">{strap}</span>}<nav className="site-navigation" aria-label={navLabel}>{children}</nav></header>;
}
