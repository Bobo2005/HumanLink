import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  AgentInfo,
  AgentRolesInfo,
  AgentSummary,
  ConnectedAgentEntry,
  Policy,
  Receipt,
  WalletSession,
  agentCardUrl,
  clearWalletSession,
  getAgent,
  getAgentRoles,
  getAuthMe,
  getConnectedAgents,
  getReceipts,
  getWalletSession,
  listAgents,
  saveConnectedAgent,
  savePolicy,
  setKillSwitch,
  signInWithConcordiumWallet,
  updateAgentRole,
} from "../api";
import { ConnectAgentModal } from "../components/ConnectAgentModal";
import { GasCallout, PolicySummary, ReceiptList, Section, VerifiedBadge, short } from "../components/ui";

function roleLabel(role: AgentRolesInfo["yourRole"]): string {
  if (role === "owner") return "Owner";
  if (role === "compliance_officer") return "Compliance Officer";
  return "View-only";
}

export default function Dashboard() {
  const initialConnected = getConnectedAgents();
  const initialAgentId =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("agent")?.trim() ||
        Object.keys(initialConnected)[0] ||
        ""
      : "";

  const [agentId, setAgentId] = useState(initialAgentId);
  const [walletSession, setWalletSession] = useState<WalletSession | null>(() => getWalletSession());
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletErr, setWalletErr] = useState("");
  const [walletAgents, setWalletAgents] = useState<Array<{ agentId: string; role: string }>>([]);

  const [connectedMap, setConnectedMap] = useState<Record<string, ConnectedAgentEntry>>(initialConnected);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [roles, setRoles] = useState<AgentRolesInfo | null>(null);
  const [newOfficer, setNewOfficer] = useState("");
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleMsg, setRoleMsg] = useState("");

  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<{ open: boolean; mode: "register" | "unlock" | "mcp" }>({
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

  const refreshRoles = useCallback(async () => {
    if (!agentId) {
      setRoles(null);
      return;
    }
    try {
      const r = await getAgentRoles(agentId);
      setRoles(r);
    } catch {
      setRoles(null);
    }
  }, [agentId]);

  const refreshWalletSession = useCallback(async () => {
    if (!walletSession) {
      setWalletAgents([]);
      return;
    }
    try {
      const me = await getAuthMe();
      setWalletAgents(me.agents);
      if (!agentId && me.agents[0]?.agentId) {
        setAgentId(me.agents[0].agentId);
      }
    } catch {
      clearWalletSession();
      setWalletSession(null);
      setWalletAgents([]);
    }
  }, [walletSession, agentId]);

  const load = useCallback(async () => {
    if (!agentId) {
      setAgent(null);
      setErr("");
      return undefined;
    }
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
    void refreshWalletSession();
  }, [refreshWalletSession]);

  useEffect(() => {
    setSaved(null);
    setRoleMsg("");
    if (!agentId) {
      setAgent(null);
      setReceipts([]);
      setRoles(null);
      return;
    }
    load().then(
      (a) =>
        a &&
        setForm({
          maxAmountCcd: a.activePolicy.maxAmountCcd,
          requiredZkpAttribute: a.activePolicy.requiredZkpAttribute,
          verifiedCounterpartyOnly: a.activePolicy.verifiedCounterpartyOnly,
        })
    );
    void refreshRoles();
  }, [agentId, load, refreshRoles, walletSession]);

  useEffect(() => {
    if (!agentId) return;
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

  async function handleWalletSignIn() {
    setWalletBusy(true);
    setWalletErr("");
    try {
      const verified = await signInWithConcordiumWallet();
      setWalletSession({
        token: verified.token,
        accountAddress: verified.accountAddress,
        network: verified.network,
        expiresAt: verified.expiresAt,
      });
      setWalletAgents(verified.agents);
      await refreshRoles();
    } catch (e) {
      setWalletErr((e as Error).message);
    } finally {
      setWalletBusy(false);
    }
  }

  function handleWalletSignOut() {
    clearWalletSession();
    setWalletSession(null);
    setWalletAgents([]);
    setWalletErr("");
  }

  async function handleRoleAction(action: "add" | "remove" | "claim_owner", walletAddress?: string) {
    setRoleBusy(true);
    setRoleMsg("");
    setErr("");
    try {
      await updateAgentRole(agentId, { action, walletAddress });
      if (action === "add") {
        setNewOfficer("");
        setRoleMsg("Compliance officer added.");
      } else if (action === "remove") {
        setRoleMsg("Compliance officer removed.");
      } else {
        setRoleMsg("Your Concordium wallet is now bound as the verified owner.");
      }
      await refreshRoles();
      await refreshWalletSession();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setRoleBusy(false);
    }
  }

  async function submitAddOfficer(e: FormEvent) {
    e.preventDefault();
    if (!newOfficer.trim()) return;
    await handleRoleAction("add", newOfficer.trim());
  }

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
  const walletHasAccess = walletAgents.some((a) => a.agentId === agentId);
  const canEdit = roles ? roles.canEdit : Boolean(connectedMap[agentId] || walletHasAccess);
  const canManageRoles = roles ? roles.canManageRoles : Boolean(connectedMap[agentId]);

  const myAgentIds = Array.from(
    new Set([...Object.keys(connectedMap), ...walletAgents.map((a) => a.agentId)])
  );

  const connectedSummaries: AgentSummary[] = myAgentIds.map((id) => {
    const fromApi = agents.find((a) => a.agentId === id);
    if (fromApi) return fromApi;
    return {
      agentId: id,
      name: connectedMap[id]?.name ?? id,
      badgeId: `vbc-testnet-${id}`,
      verifiedByConcordium: true,
      isPaused: id === agentId ? paused : false,
      policyVersion: id === agentId ? (agent?.activePolicy.policyVersion ?? 1) : 1,
      maxAmountCcd: id === agentId ? (agent?.activePolicy.maxAmountCcd ?? form.maxAmountCcd) : 5,
      requiredZkpAttribute:
        id === agentId
          ? (agent?.activePolicy.requiredZkpAttribute ?? form.requiredZkpAttribute)
          : "jurisdiction:EU_EEA",
    };
  });

  const switcherOptions = connectedSummaries.some((a) => a.agentId === agentId)
    ? connectedSummaries
    : [
        ...connectedSummaries,
        {
          agentId,
          name: `${agentId} (view-only)`,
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
            {agentId ? (
              <>
                Manage spending limits and safety controls for <code>{agentId}</code> in real time.
              </>
            ) : (
              "Sign in with Concordium or connect your first AI agent to manage spending limits and safety controls."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {walletSession ? (
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-3.5 pr-2 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-ok" />
              <span className="font-mono text-xs text-ink" title={walletSession.accountAddress}>
                {short(walletSession.accountAddress, 6)}
              </span>
              {roles && agentId && (
                <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand">
                  {roleLabel(roles.yourRole)}
                </span>
              )}
              <button
                type="button"
                onClick={handleWalletSignOut}
                className="rounded-full px-2.5 py-1 text-xs font-medium text-body transition hover:bg-slate-100 hover:text-ink"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={walletBusy}
              onClick={handleWalletSignIn}
              className="btn-ghost gap-2"
            >
              <span className="h-2 w-2 rounded-full bg-brand" />
              {walletBusy ? "Waiting for wallet…" : "Sign in with Concordium"}
            </button>
          )}

          {switcherOptions.length > 0 && agentId && (
            <label className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-4 pr-2 shadow-sm">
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
          )}

          {agentId && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setModal({ open: true, mode: "mcp" })}
            >
              Connection setup
            </button>
          )}

          <button
            type="button"
            className="btn"
            onClick={() => setModal({ open: true, mode: "register" })}
          >
            + Connect agent
          </button>
        </div>
      </div>

      {walletErr && (
        <div role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-danger">
          {walletErr}
        </div>
      )}

      {!agentId ? (
        <section className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center md:px-12">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-4 py-1.5 text-xs font-medium text-brand">
            Concordium Testnet
          </span>
          <h2 className="mt-5 text-4xl text-ink">No agent connected yet</h2>
          <p className="mx-auto mt-3 max-w-lg text-base text-body">
            Sign in with your Concordium Wallet to load your agents, or create a new agent profile to set spending rules and get your MCP connection code.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {!walletSession && (
              <button
                type="button"
                disabled={walletBusy}
                onClick={handleWalletSignIn}
                className="btn-ghost gap-2"
              >
                <span className="h-2 w-2 rounded-full bg-brand" />
                {walletBusy ? "Waiting for wallet…" : "Sign in with Concordium"}
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => setModal({ open: true, mode: "register" })}
            >
              + Connect your first agent
            </button>
          </div>
        </section>
      ) : (
        <>

      {!canEdit && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand/20 bg-brand-soft px-5 py-4 text-sm text-ink"
        >
          <p>
            <strong className="font-medium text-brand">View-only mode:</strong>{" "}
            <code>{agentId}</code> is protected. Sign in with an authorized Concordium wallet (owner or compliance officer) or unlock with its owner key to make changes.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {!walletSession && (
              <button
                type="button"
                disabled={walletBusy}
                className="btn-ghost py-2 text-sm"
                onClick={handleWalletSignIn}
              >
                Sign in with Concordium
              </button>
            )}
            <button
              type="button"
              className="btn shrink-0 py-2 text-sm"
              onClick={() => setModal({ open: true, mode: "unlock" })}
            >
              Unlock with owner key
            </button>
          </div>
        </div>
      )}

      {err && (
        <div role="alert" className="rounded-2xl bg-red-50 p-4 text-danger">
          {err}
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
          disabled={!agent || busy || !canEdit}
          title={!canEdit ? "Sign in as owner or compliance officer to control this agent" : undefined}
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
              if (!canEdit) return;
              run(() => savePolicy({ agentId, ...form }));
            }}
          >
            <label className="block">
              <span className="mb-2 block text-ink">Max spend per payment (CCD)</span>
              <input
                className="field disabled:bg-slate-50 disabled:text-body"
                type="number"
                min="0"
                step="0.1"
                disabled={!canEdit}
                value={form.maxAmountCcd}
                onChange={(e) => setForm({ ...form, maxAmountCcd: Number(e.target.value) })}
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-ink">Privacy check</span>
              <select
                className="field disabled:bg-slate-50 disabled:text-body"
                disabled={!canEdit}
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
                disabled={!canEdit}
                checked={form.verifiedCounterpartyOnly}
                onChange={(e) =>
                  setForm({ ...form, verifiedCounterpartyOnly: e.target.checked })
                }
              />
              <span className="text-ink">Only pay verified recipients</span>
            </label>
            <button className="btn" disabled={busy || !canEdit}>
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

      <Section
        title="Team & access"
        right={
          roles && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-ink">
              Your access: {roleLabel(roles.yourRole)}
            </span>
          )
        }
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-body">Verified owner wallet</p>
              <p className="mt-1 break-all font-mono text-sm text-ink">
                {roles?.ownerAddress || "Not bound to a Concordium wallet yet"}
              </p>
            </div>
            {walletSession && !roles?.ownerAddress && canManageRoles && (
              <button
                type="button"
                disabled={roleBusy}
                onClick={() => handleRoleAction("claim_owner")}
                className="btn-ghost py-2 text-sm"
              >
                Bind my wallet as owner
              </button>
            )}
          </div>

          <div>
            <p className="text-sm font-medium text-ink">
              Compliance officers{" "}
              <span className="font-normal text-body">(can edit spending rules &amp; trigger the kill switch)</span>
            </p>
            {roles?.complianceOfficers.length ? (
              <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4">
                {roles.complianceOfficers.map((addr) => (
                  <li key={addr} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="break-all font-mono text-xs text-ink">{addr}</span>
                    {canManageRoles && (
                      <button
                        type="button"
                        disabled={roleBusy}
                        onClick={() => handleRoleAction("remove", addr)}
                        className="rounded-full border border-slate-300 px-3 py-1 text-xs font-medium text-body transition hover:border-danger hover:text-danger disabled:opacity-50"
                      >
                        Remove
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-body">No compliance officers added yet.</p>
            )}
          </div>

          {canManageRoles && (
            <form onSubmit={submitAddOfficer} className="flex flex-col gap-3 sm:flex-row">
              <input
                className="field font-mono text-sm"
                placeholder="Paste a Concordium Testnet wallet address to add a compliance officer"
                value={newOfficer}
                onChange={(e) => setNewOfficer(e.target.value)}
              />
              <button type="submit" className="btn shrink-0" disabled={roleBusy || !newOfficer.trim()}>
                {roleBusy ? "Saving…" : "Add officer"}
              </button>
            </form>
          )}

          {roleMsg && (
            <p className="rounded-2xl bg-green-50 px-4 py-2.5 text-sm text-ok">{roleMsg}</p>
          )}
        </div>
      </Section>

      <Section title="Payment receipts" right={<span className="text-sm">Updates every 5 seconds</span>}>
        <ReceiptList receipts={receipts} allowVerify />
      </Section>
        </>
      )}

      <ConnectAgentModal
        open={modal.open}
        mode={modal.mode}
        activeAgentId={agentId}
        activeBadgeId={agent?.badgeId}
        onClose={() => setModal((m) => ({ ...m, open: false }))}
        onConnected={(connectedAgent, ownerKey, displayName) => {
          const next = saveConnectedAgent({
            agentId: connectedAgent.agentId,
            name: displayName || connectedAgent.agentId,
            ownerKey,
          });
          setConnectedMap(next);
          setAgent(connectedAgent);
          selectAgent(connectedAgent.agentId);
          void refreshAgents();
          void refreshRoles();
          void refreshWalletSession();
        }}
      />
    </main>
  );
}
