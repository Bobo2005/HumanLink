import { useCallback, useEffect, useState } from "react";
import { AgentInfo, DEFAULT_AGENT_ID, Policy, Receipt, agentCardUrl, getAgent, getReceipts, savePolicy, setKillSwitch } from "../api";
import { GasCallout, PolicySummary, ReceiptList, Section, VerifiedBadge } from "../components/ui";

export default function Dashboard() {
  const agentId = DEFAULT_AGENT_ID;
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Pick<Policy, "maxAmountCcd" | "requiredZkpAttribute" | "verifiedCounterpartyOnly">>({ maxAmountCcd: 5, requiredZkpAttribute: "jurisdiction:EU_EEA", verifiedCounterpartyOnly: true });
  const [saved, setSaved] = useState<Policy | null>(null);

  const load = useCallback(async () => {
    try { const a = await getAgent(agentId); setAgent(a); setErr(""); return a; }
    catch (e) { setErr((e as Error).message); }
  }, [agentId]);

  useEffect(() => { load().then((a) => a && setForm({ maxAmountCcd: a.activePolicy.maxAmountCcd, requiredZkpAttribute: a.activePolicy.requiredZkpAttribute, verifiedCounterpartyOnly: a.activePolicy.verifiedCounterpartyOnly })); }, [load]);
  useEffect(() => {
    const tick = () => getReceipts(agentId).then(setReceipts).catch(() => {});
    tick(); const t = setInterval(tick, 5000); return () => clearInterval(t);
  }, [agentId]);

  const apply = (r: { policy: Policy; policyHistory: Policy[] }) => { setAgent((a) => a && { ...a, activePolicy: r.policy, policyHistory: r.policyHistory }); setSaved(r.policy); };
  const run = async (fn: () => Promise<{ policy: Policy; policyHistory: Policy[] }>) => { setBusy(true); try { apply(await fn()); setErr(""); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };

  const paused = agent?.activePolicy.isPaused ?? false;
  return (
    <main className="space-y-6 px-6 py-12 md:px-20">
      <div>
        <h1 className="text-5xl">Owner dashboard</h1>
        <p className="mt-3 text-lg">Control <code>{agentId}</code> in real time.</p>
      </div>

      {err && <div role="alert" className="rounded-2xl bg-red-50 p-4 text-danger">Could not reach the policy API. {err}</div>}

      <div className={`flex flex-wrap items-center justify-between gap-6 rounded-3xl p-8 text-white md:p-10 ${paused ? "bg-danger" : "bg-ok"}`} aria-live="polite">
        <div>
          <p className="text-sm text-white/80">Agent status</p>
          <p className="font-sans text-5xl font-medium text-white md:text-6xl">{!agent ? "Loading…" : paused ? "PAUSED BY KILL SWITCH" : "ACTIVE"}</p>
          <p className="mt-2 text-white/90">{paused ? "All payments are blocked until you resume." : "Payments are allowed within your policy."}</p>
        </div>
        <button disabled={!agent || busy} onClick={() => run(() => setKillSwitch(agentId, !paused))}
          className="rounded-full bg-white px-8 py-5 text-xl font-semibold text-ink shadow-lg transition hover:scale-[1.03] disabled:opacity-50">
          {paused ? "Resume agent" : "Emergency kill switch"}
        </button>
      </div>

      <Section title="Identity" right={<GasCallout />}>
        {agent && <VerifiedBadge verified={agent.verifiedByConcordium} badgeId={agent.badgeId} />}
        <p className="mt-4">
          Payments settle on Concordium {agent?.network ?? "testnet"} with <strong className="text-ink">$0 gas</strong> for you. A relayer sponsors every transaction.{" "}
          <a href={agentCardUrl()} target="_blank" rel="noreferrer" className="font-medium text-brand underline-offset-4 hover:underline">A2A Agent Card (/.well-known/agent.json)</a>
        </p>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Live policy editor">
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); run(() => savePolicy({ agentId, ...form })); }}>
            <label className="block"><span className="mb-2 block text-ink">Max amount per payment (CCD)</span>
              <input className="field" type="number" min="0" step="0.1" value={form.maxAmountCcd} onChange={(e) => setForm({ ...form, maxAmountCcd: Number(e.target.value) })} /></label>
            <label className="block"><span className="mb-2 block text-ink">Required ZKP attribute</span>
              <select className="field" value={form.requiredZkpAttribute} onChange={(e) => setForm({ ...form, requiredZkpAttribute: e.target.value as Policy["requiredZkpAttribute"] })}>
                <option value="jurisdiction:EU_EEA">jurisdiction:EU_EEA</option><option value="age:>=18">age:&gt;=18</option></select></label>
            <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-brand" checked={form.verifiedCounterpartyOnly} onChange={(e) => setForm({ ...form, verifiedCounterpartyOnly: e.target.checked })} /><span className="text-ink">Pay verified counterparties only</span></label>
            <button className="btn" disabled={busy}>Save policy</button>
          </form>
          {saved && <div className="mt-6 rounded-2xl bg-brand-soft p-4"><p className="font-medium text-brand">Saved as policy v{saved.policyVersion}</p><p className="mt-1 break-all font-mono text-xs text-ink">{saved.policyHash}</p></div>}
        </Section>

        <Section title="Active policy">
          {agent ? <PolicySummary p={agent.activePolicy} /> : <p>Loading…</p>}
          {agent && <p className="mt-6 text-sm">{agent.policyHistory.length} versions recorded. Last updated {new Date(agent.activePolicy.updatedAt).toLocaleString()}.</p>}
        </Section>
      </div>

      <Section title="Live receipts" right={<span className="text-sm">Updates every 5 seconds</span>}><ReceiptList receipts={receipts} allowVerify /></Section>
    </main>
  );
}
