import { FormEvent, useCallback, useEffect, useState } from "react";
import { AgentInfo, Receipt, auditBundleUrl, getAgent, getReceipts, normalizeAgentId } from "../api";
import { PolicySummary, ReceiptList, Section, VerifiedBadge, formatPrivacyCheck } from "../components/ui";

export default function Explorer() {
  const initialAgent =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("agent")?.trim() || ""
      : "";
  const [q, setQ] = useState(initialAgent);
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const loadAgent = useCallback(async (rawQuery: string) => {
    const id = normalizeAgentId(rawQuery);
    if (!id) {
      setAgent(null);
      setReceipts([]);
      setErr("");
      return;
    }
    setLoading(true); setErr("");
    try { const [a, r] = await Promise.all([getAgent(id), getReceipts(id)]); setAgent(a); setReceipts(r); }
    catch (x) { setAgent(null); setReceipts([]); setErr((x as Error).message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (initialAgent) {
      void loadAgent(initialAgent);
    }
  }, [initialAgent, loadAgent]);

  async function search(e: FormEvent) {
    e.preventDefault();
    await loadAgent(q);
  }

  return (
    <main className="space-y-6 px-6 py-12 md:px-20">
      <div className="mx-auto max-w-[900px] text-center">
        <h1 className="text-5xl md:text-6xl">Check any agent before you trust it</h1>
        <p className="mt-4 text-lg">Enter an agent ID or badge to check its status, spending rules, and payment receipts.</p>
        <form onSubmit={search} className="mt-8 flex flex-col gap-3 sm:flex-row">
          <input className="field" placeholder="Enter an agent ID or badge" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Agent ID or badge" />
          <button className="btn shrink-0" disabled={loading || !q.trim()}>{loading ? "Searching…" : "Search"}</button>
        </form>
      </div>

      {err && <div role="alert" className="rounded-2xl bg-red-50 p-4 text-danger">No result. {err}</div>}

      {agent && (
        <>
          <Section title={agent.agentId} right={<a className="btn" href={auditBundleUrl(agent.agentId)} download>Download Audit Report</a>}>
            <VerifiedBadge verified={agent.verifiedByConcordium} badgeId={agent.badgeId} />
            <p className="mt-4"><span className={`rounded-full px-3 py-1 text-sm font-medium ${agent.activePolicy.isPaused ? "bg-red-100 text-danger" : "bg-green-100 text-ok"}`}>{agent.activePolicy.isPaused ? "PAUSED BY KILL SWITCH" : "ACTIVE"}</span></p>
          </Section>
          <Section title="Current rules"><PolicySummary p={agent.activePolicy} /></Section>
          <Section title="Rule change history">
            <ul className="divide-y divide-slate-100">
              {[...agent.policyHistory].reverse().map((p) => (
                <li key={p.policyVersion} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-sans text-xl text-ink">v{p.policyVersion}</span><span className="text-sm">{new Date(p.updatedAt).toLocaleString()}</span></div>
                  <p className="mt-1 text-sm">{p.isPaused ? "Paused" : "Active"} · max {p.maxAmountCcd} CCD · {formatPrivacyCheck(p.requiredZkpAttribute)} · verified recipients {p.verifiedCounterpartyOnly ? "only" : "not required"}</p>
                  <p className="mt-1 break-all font-mono text-xs">{p.policyHash}</p>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Payment receipts"><ReceiptList receipts={receipts} allowVerify /></Section>
        </>
      )}
    </main>
  );
}
