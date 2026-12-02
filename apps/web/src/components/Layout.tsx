import { Link, NavLink, Outlet } from "react-router-dom";
import NetworkSphere from "./NetworkSphere";

const Logo = ({ light = false }: { light?: boolean }) => (
  <Link to="/" className={`flex items-center gap-2 font-sans text-[28px] font-medium ${light ? "text-white" : "text-brand"}`}>
    <svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 29 15 17 9 6M15 17l12 12M15 17 28 5" /><circle cx="9" cy="6" r="2" /><circle cx="28" cy="5" r="2" /><circle cx="27" cy="29" r="2" /><circle cx="5" cy="29" r="2" />
    </svg>
    humanlink
  </Link>
);

export default function Layout() {
  const link = ({ isActive }: { isActive: boolean }) => `text-lg font-normal transition hover:text-brand ${isActive ? "text-brand" : "text-ink"}`;
  return (
    <div className="mx-auto min-h-screen max-w-[1840px] border-x border-slate-100">
      <header className="flex h-[82px] items-center justify-between border-b border-slate-200 px-6 md:px-20">
        <Logo />
        <nav className="flex items-center gap-6 md:gap-8">
          <NavLink to="/explorer" className={link}>Explorer</NavLink>
          <NavLink to="/dashboard" className={link}>Dashboard</NavLink>
          <Link to="/dashboard" className="btn hidden sm:inline-flex">Get In Touch</Link>
        </nav>
      </header>
      <Outlet />
      <footer className="relative overflow-hidden bg-night text-white">
        <div className="absolute -right-24 top-0 hidden h-[560px] w-[560px] opacity-70 md:block"><NetworkSphere dark /></div>
        <div className="relative px-6 pt-28 md:px-[320px]">
          <h2 className="max-w-[560px] text-[44px] font-light leading-[1.15] text-white md:text-5xl">Accountability has always been the hardest problem in autonomy.</h2>
          <h2 className="mt-24 max-w-[480px] text-[44px] font-light leading-[1.15] text-white md:ml-[700px] md:text-5xl">Live spending rules let AI agents work as safely as verified team members.</h2>
        </div>
        <div className="relative mt-56 flex flex-wrap items-end justify-between gap-6 px-6 pb-24 md:px-20">
          <div><Logo light /><p className="mt-6 text-sm text-white">2026 humanlink. Built on Concordium.</p></div>
          <div className="flex flex-col items-end gap-4 text-sm"><div className="flex gap-6"><Link to="/explorer">Explorer</Link><Link to="/dashboard">Dashboard</Link></div></div>
        </div>
      </footer>
    </div>
  );
}
