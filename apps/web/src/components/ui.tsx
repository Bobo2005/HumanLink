import { useState } from "react";
import type { OnChainVerifyResult, Policy, Receipt } from "../api";
import { CIS_8004_URL, verifyReceiptOnChain } from "../api";

export const short = (s: string, n = 14) => (s.length > n * 2 ? `${s.slice(0, n)}…${s.slice(-6)}` : s);
export const Section = ({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) => (
  <section className="rounded-3xl border border-slate-200 bg-white p-6 md:p-8">
    <div className="mb-5 flex items-center justify-between gap-4"><h3 className="text-2xl">{title}</h3>{right}</div>
    {children}
  </section>
);

export const VerifiedBadge = ({ verified, badgeId }: { verified: boolean; badgeId: string }) => (
  <div className="flex flex-wrap items-center gap-3">
    <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${verified ? "bg-brand-soft text-brand" : "bg-slate-100 text-body"}`}>
      <span className={`h-2 w-2 rounded-full ${verified ? "bg-brand" : "bg-slate-400"}`} />
      {verified ? "Verified on CIS-8004 Testnet" : "Unverified"}
    </span>
    <code className="text-sm text-body">{badgeId}</code>
    <a href={CIS_8004_URL} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand underline-offset-4 hover:underline">CIS-8004 &lt;12802,0&gt;</a>
  </div>
);

export const GasCallout = () => (
  <span className="inline-flex items-center rounded-full bg-night px-3 py-1 text-xs font-medium text-white">$0 gas · sponsored</span>
);

type VerifyState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "matched"; data: OnChainVerifyResult }
  | { status: "error"; message: string };

export function ReceiptList({
  receipts,
  allowVerify = false,
}: {
  receipts: Receipt[];
  allowVerify?: boolean;
}) {
  const [checks, setChecks] = useState<Record<string, VerifyState>>({});

  async function runVerify(r: Receipt) {
    setChecks((prev) => ({ ...prev, [r.txHash]: { status: "loading" } }));
    try {
      const data = await verifyReceiptOnChain(r.txHash);
      const onChain = data.onChainPayload;
      const hashMatches =
        Boolean(onChain) &&
        r.policyHash.replace(/^sha256:/, "").startsWith(onChain!.ph) &&
        onChain!.pv === r.policyVersion &&
        onChain!.out === r.outcome;

      if (data.verified && hashMatches) {
        setChecks((prev) => ({ ...prev, [r.txHash]: { status: "matched", data } }));
      } else {
        setChecks((prev) => ({
          ...prev,
          [r.txHash]: {
            status: "error",
            message: data.error ?? "On-chain memo fields did not match Explorer row.",
          },
        }));
      }
    } catch (e) {
      setChecks((prev) => ({
        ...prev,
        [r.txHash]: { status: "error", message: (e as Error).message },
      }));
    }
  }

  if (!receipts.length) return <p className="py-6 text-center">No receipts yet. Call <code>pay_with_guard</code> on the MCP server (:3001) to create one.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {receipts.map((r) => {
        const state = checks[r.txHash] ?? { status: "idle" };
        return (
          <li key={r.receiptId} className="space-y-2 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${r.outcome === "ALLOWED" ? "bg-green-100 text-ok" : "bg-red-100 text-danger"}`}>
                    {r.outcome === "ALLOWED"
                      ? "ALLOWED · Sponsored x402 Transfer"
                      : "BLOCKED · On-Chain RegisterData Audit"}
                  </span>
                  <span className="font-sans text-xl text-ink">{r.amountCcd} CCD</span>
                  {r.sponsoredTx && <GasCallout />}
                  {r.zkpVerified && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs">ZKP verified</span>}
                </div>
                <p className="mt-1 text-sm">policy v{r.policyVersion} · {short(r.counterpartyBadgeId, 18)} · {new Date(r.timestamp).toLocaleString()}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {allowVerify && (
                  <button
                    type="button"
                    disabled={state.status === "loading"}
                    onClick={() => runVerify(r)}
                    className="rounded-full border border-slate-300 px-3 py-1 text-xs font-medium text-ink transition hover:border-brand hover:text-brand disabled:opacity-50"
                  >
                    {state.status === "loading" ? "Verifying…" : "Verify On-Chain"}
                  </button>
                )}
                <a href={r.explorerUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand hover:underline">View on CCDExplorer: {short(r.txHash, 6)}</a>
              </div>
            </div>
            {state.status === "matched" && (
              <p className="rounded-xl bg-green-50 px-3 py-2 text-xs text-ok">
                On-chain verified on Concordium Testnet ({state.data.transactionType}) · policy v{state.data.onChainPayload?.pv} &amp; policyHash prefix <code>{state.data.onChainPayload?.ph}</code> match finalized block {short(state.data.blockHash ?? "", 6)}.
              </p>
            )}
            {state.status === "error" && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-danger">
                Verification failed: {state.message}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export const PolicySummary = ({ p }: { p: Policy }) => (
  <dl className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
    {[["Version", `v${p.policyVersion}`], ["Max amount", `${p.maxAmountCcd} CCD`], ["ZKP attribute", p.requiredZkpAttribute], ["Verified payees only", p.verifiedCounterpartyOnly ? "Yes" : "No"]].map(([k, v]) => (
      <div key={k}><dt>{k}</dt><dd className="font-sans text-lg text-ink">{v}</dd></div>
    ))}
    <div className="col-span-2 md:col-span-4"><dt>Policy hash</dt><dd className="break-all font-mono text-xs text-ink">{p.policyHash}</dd></div>
  </dl>
);
