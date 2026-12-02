import { Link } from "react-router-dom";
import NetworkSphere from "../components/NetworkSphere";

export default function Landing() {
  return (
    <main>
      <section className="relative flex min-h-[760px] flex-col items-center justify-center px-6 text-center">
        <div className="absolute inset-x-0 top-0 mx-auto h-[720px] max-w-[900px]"><NetworkSphere /></div>
        <h1 className="relative text-[56px] font-normal leading-[1.1] md:text-[76px]">Agents that pay<br />within limits<br />set by humans</h1>
        <p className="relative mt-10 max-w-[480px] text-xl leading-8">Verify once on Concordium. Every payment is checked against a live policy, with an instant kill switch and a private audit trail.</p>
        <Link to="/dashboard" className="btn relative mt-10 text-lg">See How It Works</Link>
      </section>

      <section className="px-6 pb-24 pt-12 text-center">
        <h2 className="mx-auto max-w-[760px] text-[56px] leading-[1.1] md:text-[68px]">Agents move fast.<br />Guardrails haven’t.</h2>
        <p className="mx-auto mt-8 max-w-[860px] text-xl leading-8">AI agents already pay for tools and services on their own, yet nothing proves who stands behind them. Instructions can be ignored, there is no emergency stop, and there is no clear audit trail for regulators.</p>

        <div className="mx-auto mt-16 max-w-[1200px] overflow-hidden rounded-2xl bg-night p-8 text-left text-white md:p-14">
          <p className="font-sans text-2xl text-white">Every payment is checked in 4 steps before it goes through</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              ["Kill switch", "Paused agents are stopped immediately.", "Blocked instantly"],
              ["Verified recipient", "Only verified businesses and agents can get paid.", "Unverified recipients blocked"],
              ["Privacy check", "Proves region or age without sharing personal info.", "Zero-knowledge verified"],
              ["Spending limit", "Payments over your limit are automatically refused.", "Over-limit refused"],
            ].map(([t, d, e], i) => (
              <li key={t} className="rounded-2xl border border-white/15 p-5">
                <span className="text-sm text-white/60">Step {i + 1}</span>
                <h3 className="mt-2 text-2xl text-white">{t}</h3>
                <p className="mt-2 text-white/75">{d}</p>
                <span className="mt-4 block text-xs font-medium text-brand">{e}</span>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-white/75">Approved payments settle on Concordium with $0 network fees and save a permanent, tamper-proof receipt on-chain.</p>
        </div>

        <div className="mt-12 flex flex-wrap justify-center gap-4">
          <Link to="/dashboard" className="btn">Open owner dashboard</Link>
          <Link to="/explorer" className="btn-ghost">Inspect an agent</Link>
        </div>
      </section>
    </main>
  );
}
