import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AgentInfo, Policy, mcpEndpointUrl, registerAgent, verifyAgentOwner } from "../api";
import { GasCallout, VerifiedBadge } from "./ui";

type ModalMode = "register" | "unlock" | "mcp";
type SnippetTab = "mcp" | "tool";

function slugifyAgentId(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug ? `ccd-agent-${slug}` : "";
}

export function ConnectAgentModal({
  open,
  mode,
  activeAgentId,
  activeBadgeId,
  onClose,
  onConnected,
}: {
  open: boolean;
  mode: ModalMode;
  activeAgentId: string;
  activeBadgeId?: string;
  onClose: () => void;
  onConnected: (agent: AgentInfo, ownerKey?: string, displayName?: string) => void;
}) {
  const [step, setStep] = useState<ModalMode>(mode);
  const [name, setName] = useState("");
  const [agentId, setAgentId] = useState("");
  const [idEdited, setIdEdited] = useState(false);
  const [walletAddress, setWalletAddress] = useState("");
  const [maxAmountCcd, setMaxAmountCcd] = useState(5);
  const [requiredZkpAttribute, setRequiredZkpAttribute] =
    useState<Policy["requiredZkpAttribute"]>("jurisdiction:EU_EEA");
  const [verifiedCounterpartyOnly, setVerifiedCounterpartyOnly] = useState(true);

  const [unlockAgentId, setUnlockAgentId] = useState(activeAgentId);
  const [unlockOwnerKey, setUnlockOwnerKey] = useState("");

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [created, setCreated] = useState<AgentInfo | null>(null);
  const [issuedOwnerKey, setIssuedOwnerKey] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);
  const [tab, setTab] = useState<SnippetTab>("mcp");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(mode);
    setErr("");
    setCopied(false);
    setCopiedKey(false);
    if (mode === "register") {
      setName("");
      setAgentId("");
      setIdEdited(false);
      setWalletAddress("");
      setMaxAmountCcd(5);
      setRequiredZkpAttribute("jurisdiction:EU_EEA");
      setVerifiedCounterpartyOnly(true);
      setCreated(null);
      setIssuedOwnerKey("");
    }
    if (mode === "unlock") {
      setUnlockAgentId(activeAgentId);
      setUnlockOwnerKey("");
      setCreated(null);
      setIssuedOwnerKey("");
    }
  }, [open, mode, activeAgentId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const targetAgentId = created?.agentId ?? activeAgentId;
  const targetBadgeId = created?.badgeId ?? activeBadgeId ?? `vbc-testnet-${targetAgentId}`;
  const mcpUrl = mcpEndpointUrl();

  const mcpSnippet = useMemo(
    () =>
      JSON.stringify(
        {
          mcpServers: {
            humanlink: {
              url: mcpUrl,
              transport: "streamable-http",
              metadata: {
                agentId: targetAgentId,
                badgeId: targetBadgeId,
              },
            },
          },
        },
        null,
        2
      ),
    [mcpUrl, targetAgentId, targetBadgeId]
  );

  const toolCallSnippet = useMemo(
    () =>
      JSON.stringify(
        {
          tool: "pay_with_guard",
          arguments: {
            agentId: targetAgentId,
            payeeId: "ccd-agent-vendor-01",
            amountCcd: 0.01,
            actionDescription: "Fetch EU market data feed",
          },
        },
        null,
        2
      ),
    [targetAgentId]
  );

  const activeSnippet = tab === "mcp" ? mcpSnippet : toolCallSnippet;

  if (!open) return null;

  async function submitRegister(e: FormEvent) {
    e.preventDefault();
    const cleanId = agentId.trim();
    if (!cleanId) {
      setErr("Enter an Agent ID (e.g. ccd-agent-treasury).");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const displayName = name.trim() || cleanId;
      const res = await registerAgent({
        agentId: cleanId,
        name: displayName,
        walletAddress: walletAddress.trim() || undefined,
        maxAmountCcd,
        verifiedCounterpartyOnly,
        requiredZkpAttribute,
      });
      setCreated(res.agent);
      setIssuedOwnerKey(res.ownerKey);
      onConnected(res.agent, res.ownerKey, displayName);
      setStep("mcp");
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitUnlock(e: FormEvent) {
    e.preventDefault();
    const cleanId = unlockAgentId.trim();
    const cleanKey = unlockOwnerKey.trim();
    if (!cleanId || !cleanKey) {
      setErr("Enter both the Agent ID and its Owner Key.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const res = await verifyAgentOwner(cleanId, cleanKey);
      onConnected(res.agent, cleanKey);
      onClose();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copyText(text: string, which: "snippet" | "key") {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "snippet") {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        setCopiedKey(true);
        setTimeout(() => setCopiedKey(false), 2000);
      }
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-agent-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand">
              {step === "register"
                ? "Step 1 of 2 · Create agent profile"
                : step === "unlock"
                ? "Owner verification"
                : "Connection Setup (MCP)"}
            </span>
            <h2 id="connect-agent-title" className="mt-3 text-3xl text-ink">
              {step === "register"
                ? "Connect your AI agent"
                : step === "unlock"
                ? "Connect an existing agent"
                : `Connect ${targetAgentId}`}
            </h2>
            <p className="mt-1 text-sm text-body">
              {step === "register"
                ? "Set up a verified profile and starting spending limits for your AI agent."
                : step === "unlock"
                ? "Enter the Agent ID and Owner Key to unlock editing on this dashboard."
                : "Paste this config into Claude, Cursor, LangGraph, or CrewAI to connect your agent via MCP."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-body transition hover:border-ink hover:text-ink"
          >
            Close
          </button>
        </div>

        {(step === "register" || step === "unlock") && (
          <div className="mt-5 inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => {
                setErr("");
                setStep("register");
              }}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                step === "register" ? "bg-white text-ink shadow-sm" : "text-body hover:text-ink"
              }`}
            >
              Create new agent
            </button>
            <button
              type="button"
              onClick={() => {
                setErr("");
                setStep("unlock");
              }}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                step === "unlock" ? "bg-white text-ink shadow-sm" : "text-body hover:text-ink"
              }`}
            >
              I already have an agent
            </button>
          </div>
        )}

        {err && (
          <div role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-danger">
            {err}
          </div>
        )}

        {step === "register" ? (
          <form onSubmit={submitRegister} className="mt-6 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Agent display name</span>
                <input
                  className="field"
                  placeholder="e.g. Treasury Bot"
                  value={name}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setName(nextName);
                    if (!idEdited) setAgentId(slugifyAgentId(nextName));
                  }}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Agent ID</span>
                <input
                  className="field font-mono text-sm"
                  placeholder="ccd-agent-treasury"
                  required
                  value={agentId}
                  onChange={(e) => {
                    setIdEdited(true);
                    setAgentId(e.target.value);
                  }}
                />
              </label>
            </div>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink">Concordium wallet address (optional)</span>
                <GasCallout />
              </div>
              <input
                className="field font-mono text-sm"
                placeholder="Leave blank to use the sponsored wallet ($0 fees)"
                value={walletAddress}
                onChange={(e) => setWalletAddress(e.target.value)}
              />
            </label>

            <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-sm font-medium text-ink">Starting spending rules</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs text-body">Max spend per payment (CCD)</span>
                  <input
                    className="field"
                    type="number"
                    min="0"
                    step="0.1"
                    value={maxAmountCcd}
                    onChange={(e) => setMaxAmountCcd(Number(e.target.value))}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs text-body">Privacy check</span>
                  <select
                    className="field"
                    value={requiredZkpAttribute}
                    onChange={(e) =>
                      setRequiredZkpAttribute(e.target.value as Policy["requiredZkpAttribute"])
                    }
                  >
                    <option value="jurisdiction:EU_EEA">EU / EEA Region (Zero-Knowledge Proof)</option>
                    <option value="age:>=18">Age 18+ (Zero-Knowledge Proof)</option>
                  </select>
                </label>
              </div>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-brand"
                  checked={verifiedCounterpartyOnly}
                  onChange={(e) => setVerifiedCounterpartyOnly(e.target.checked)}
                />
                <span className="text-sm text-ink">Only pay verified recipients</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button type="button" className="btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn" disabled={busy}>
                {busy ? "Creating…" : "Create agent & get setup code"}
              </button>
            </div>
          </form>
        ) : step === "unlock" ? (
          <form onSubmit={submitUnlock} className="mt-6 space-y-5">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Agent ID</span>
              <input
                className="field font-mono text-sm"
                placeholder="ccd-agent-treasury"
                required
                value={unlockAgentId}
                onChange={(e) => setUnlockAgentId(e.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Owner key</span>
              <input
                className="field font-mono text-sm"
                type="password"
                placeholder="hl_own_..."
                required
                value={unlockOwnerKey}
                onChange={(e) => setUnlockOwnerKey(e.target.value)}
              />
              <span className="mt-1.5 block text-xs text-body">
                Only the owner who has this key can edit rules or pause this agent.
              </span>
            </label>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button type="button" className="btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn" disabled={busy}>
                {busy ? "Verifying…" : "Unlock & connect"}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-6 space-y-5">
            {created && (
              <div className="rounded-2xl bg-green-50 px-4 py-3 text-sm text-ok">
                Agent <code>{created.agentId}</code> is connected to your dashboard with rule v
                {created.activePolicy.policyVersion}.
              </div>
            )}

            {issuedOwnerKey && (
              <div className="rounded-2xl border border-brand/25 bg-brand-soft p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-brand">
                    Save your Owner Key (shown once)
                  </p>
                  <button
                    type="button"
                    onClick={() => copyText(issuedOwnerKey, "key")}
                    className="rounded-full bg-white px-3 py-1 text-xs font-medium text-ink shadow-sm transition hover:text-brand"
                  >
                    {copiedKey ? "Copied!" : "Copy owner key"}
                  </button>
                </div>
                <p className="mt-1 text-xs text-body">
                  Keep this key private. Other users cannot edit your agent without it, and you will need it to reconnect from another browser.
                </p>
                <code className="mt-2 block break-all rounded-xl bg-white px-3 py-2 font-mono text-xs text-ink">
                  {issuedOwnerKey}
                </code>
              </div>
            )}

            <VerifiedBadge verified badgeId={targetBadgeId} />

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <span className="text-body">Connection URL: </span>
                <code className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-ink">{mcpUrl}</code>
              </div>
              <Link
                to={`/explorer?agent=${encodeURIComponent(targetAgentId)}`}
                className="font-medium text-brand underline-offset-4 hover:underline"
                onClick={onClose}
              >
                Open in Explorer →
              </Link>
            </div>

            <div className="overflow-hidden rounded-2xl bg-night text-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTab("mcp");
                      setCopied(false);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      tab === "mcp"
                        ? "bg-brand text-white"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    MCP Config
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab("tool");
                      setCopied(false);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      tab === "tool"
                        ? "bg-brand text-white"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    Example Payment Call
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(activeSnippet, "snippet")}
                  className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white transition hover:bg-white/20"
                >
                  {copied ? "Copied!" : "Copy snippet"}
                </button>
              </div>
              <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-slate-100">
                <code>{activeSnippet}</code>
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                className="text-sm font-medium text-body hover:text-ink"
                onClick={() => {
                  setCreated(null);
                  setIssuedOwnerKey("");
                  setStep("register");
                }}
              >
                + Connect another agent
              </button>
              <button type="button" className="btn" onClick={onClose}>
                Done — open in dashboard
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
