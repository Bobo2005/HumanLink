import { useCallback, useEffect, useState } from "react";
import {
  AgentInfo,
  AgentSummary,
  DEFAULT_AGENT_ID,
  Policy,
  Receipt,
  agentCardUrl,
  getAgent,
  getReceipts,
  listAgents,
  savePolicy,
  setKillSwitch,
} from "../api";
import { ConnectAgentModal } from "../components/ConnectAgentModal";
import { GasCallout, PolicySummary, ReceiptList, Section, VerifiedBadge } from "../components/ui";

export default function Dashboard() {
  const initialAgentId =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("agent")?.trim() || DEFAULT_AGENT_ID
      : DEFAULT_AGENT_ID;

  const [agentId, setAgentId] = useState(initialAgentId);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<{ open: boolean; mode: "register" | "mcp" }>({
    open: false,
    mode: "register",
  });
  const [form, setForm] = useState<
    Pick<Policy, "maxAmountCcd" | "requiredZkpAttribute" | "verifiedCounterpartyOnly">
  >({
    maxAmountCcd: 5,
    requiredZkpAttribute: "jurisdiction:EU_EEA",
    verifiedCounterpartyOnly: true,
  });
  const [saved, setSaved] = useState<Policy | null>(null);

  const refreshAgents = useCallback(async () => {
    try {
      const list = await listAgents();
      setAgents(list);
    } catch {
      // Keep existing list if API is unreachable
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const a = await getAgent(agentId);
      setAgent(a);
      setErr("");
      return a;
    } catch (e) {
      setAgent(null);
      setErr((e as Error).message);
    }
  }, [agentId]);

  useEffect(() => {
    void refreshAgents();
  }, [refreshAgents]);

  useEffect(() => {
    setSaved(null);
    load().then(
      (a) =>
        a &&
        setForm({
          maxAmountCcd: a.activePolicy.maxAmountCcd,
          requiredZkpAttribute: a.activePolicy.requiredZkpAttribute,
          verifiedCounterpartyOnly: a.activePolicy.verifiedCounterpartyOnly,
        })
    );
  }, [load]);

  useEffect(() => {
    const tick = () => getReceipts(agentId).then(setReceipts).catch(() => {});
    tick();
    const t = setInterval(tick, 5000);
    return () => clearInterval(t);
  }, [agentId]);

  const selectAgent = (nextId: string) => {
    setAgentId(nextId);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("agent", nextId);
      window.history.replaceState({}, "", url.toString());
    }
  };

  const apply = (r: { policy: Policy; policyHistory: Policy[] }) => {
    setAgent((a) => a && { ...a, activePolicy: r.policy, policyHistory: r.policyHistory });
    setSaved(r.policy);
    void refreshAgents();
  };

  const run = async (fn: () => Promise<{ policy: Policy; policyHistory: Policy[] }>) => {
    setBusy(true);
    try {
      apply(await fn());
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const paused = agent?.activePolicy.isPaused ?? false;
  const switcherOptions = agents.some((a) => a.agentId === agentId)
    ? agents
    : [
        ...agents,
        {
          agentId,
          name: agentId,
          badgeId: agent?.badgeId ?? `vbc-testnet-${agentId}`,
          verifiedByConcordium: agent?.verifiedByConcordium ?? false,
          isPaused: paused,
          policyVersion: agent?.activePolicy.policyVersion ?? 1,
          maxAmountCcd: agent?.activePolicy.maxAmountCcd ?? form.maxAmountCcd,
          requiredZkpAttribute: agent?.activePolicy.requiredZkpAttribute ?? form.requiredZkpAttribute,
        },
      ];

  return (
    <main className="space-y-6 px-6 py-12 md:px-20">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-5xl">Owner dashboard</h1>
          <p className="mt-3 text-lg">
            Manage spending limits and safety controls for <code>{agentId}</code> in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 rounded-full border border-slate-200 bg-white pl-4 pr-2 py-1.5 shadow-sm">
            <span className="text-xs font-medium uppercase tracking-wider text-body">Agent</span>
            <select
              aria-label="Select agent"
              className="rounded-full bg-transparent py-1.5 pl-1 pr-6 font-mono text-sm text-ink outline-none focus:text-brand"
              value={agentId}
              onChange={(e) => selectAgent(e.target.value)}
            >
              {switcherOptions.map((item) => (
                <option key={item.agentId} value={item.agentId}>
                  {item.agentId}
                  {item.name && item.name !== item.agentId ? ` · ${item.name}` : ""}
                  {item.isPaused ? " (PAUSED)" : ""}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="btn-ghost"
            onClick={() => setModal({ open: true, mode: "mcp" })}
          >
            Connection setup
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => setModal({ open: true, mode: "register" })}
          >
            + Connect agent
          </button>
        </div>
      </div>

      {err && (
        <div role="alert" className="rounded-2xl bg-red-50 p-4 text-danger">
          Could not reach the server. {err}
        </div>
      )}

      <div
        className={`flex flex-wrap items-center justify-between gap-6 rounded-3xl p-8 text-white md:p-10 ${
          paused ? "bg-danger" : "bg-ok"
        }`}
        aria-live="polite"
      >
        <div>
          <p className="text-sm text-white/80">Agent status</p>
          <p className="font-sans text-5xl font-medium text-white md:text-6xl">
            {!agent ? "Loading…" : paused ? "PAUSED BY KILL SWITCH" : "ACTIVE"}
          </p>
          <p className="mt-2 text-white/90">
            {paused
              ? "All payments are blocked until you resume."
              : "Payments are allowed within your rules."}
          </p>
        </div>
        <button
          disabled={!agent || busy}
          onClick={() => run(() => setKillSwitch(agentId, !paused))}
          className="rounded-full bg-white px-8 py-5 text-xl font-semibold text-ink shadow-lg transition hover:scale-[1.03] disabled:opacity-50"
        >
          {paused ? "Resume agent" : "Emergency kill switch"}
        </button>
      </div>

      <Section title="Identity" right={<GasCallout />}>
        {agent && <VerifiedBadge verified={agent.verifiedByConcordium} badgeId={agent.badgeId} />}
        <p className="mt-4">
          Payments settle on Concordium with{" "}
          <strong className="text-ink">$0 network fees</strong> — every transaction is sponsored for you.{" "}
          <a
            href={agentCardUrl()}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-brand underline-offset-4 hover:underline"
          >
            Public Agent Card
          </a>
        </p>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Spending & safety rules">
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => savePolicy({ agentId, ...form }));
            }}
          >
            <label className="block">
              <span className="mb-2 block text-ink">Max spend per payment (CCD)</span>
              <input
                className="field"
                type="number"
                min="0"
                step="0.1"
                value={form.maxAmountCcd}
                onChange={(e) => setForm({ ...form, maxAmountCcd: Number(e.target.value) })}
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-ink">Privacy check</span>
              <select
                className="field"
                value={form.requiredZkpAttribute}
                onChange={(e) =>
                  setForm({
                    ...form,
                    requiredZkpAttribute: e.target.value as Policy["requiredZkpAttribute"],
                  })
                }
              >
                <option value="jurisdiction:EU_EEA">EU / EEA Region (Zero-Knowledge Proof)</option>
                <option value="age:>=18">Age 18+ (Zero-Knowledge Proof)</option>
              </select>
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                className="h-5 w-5 accent-brand"
                checked={form.verifiedCounterpartyOnly}
                onChange={(e) =>
                  setForm({ ...form, verifiedCounterpartyOnly: e.target.checked })
                }
              />
              <span className="text-ink">Only pay verified recipients</span>
            </label>
            <button className="btn" disabled={busy}>
              Save rules
            </button>
          </form>
          {saved && (
            <div className="mt-6 rounded-2xl bg-brand-soft p-4">
              <p className="font-medium text-brand">Saved as rule v{saved.policyVersion}</p>
              <p className="mt-1 break-all font-mono text-xs text-ink">{saved.policyHash}</p>
            </div>
          )}
        </Section>

        <Section title="Active rules">
          {agent ? <PolicySummary p={agent.activePolicy} /> : <p>Loading…</p>}
          {agent && (
            <p className="mt-6 text-sm">
              {agent.policyHistory.length} versions recorded. Last updated{" "}
              {new Date(agent.activePolicy.updatedAt).toLocaleString()}.
            </p>
          )}
        </Section>
      </div>

      <Section title="Payment receipts" right={<span className="text-sm">Updates every 5 seconds</span>}>
        <ReceiptList receipts={receipts} allowVerify />
      </Section>

      <ConnectAgentModal
        open={modal.open}
        mode={modal.mode}
        activeAgentId={agentId}
        activeBadgeId={agent?.badgeId}
        onClose={() => setModal((m) => ({ ...m, open: false }))}
        onRegistered={(created) => {
          setAgent(created);
          selectAgent(created.agentId);
          void refreshAgents();
        }}
      />
    </main>
  );
}
