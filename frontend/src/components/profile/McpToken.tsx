import { useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createToken, getTokenInfo, revokeToken } from "@/api/mcp";
import { problem } from "@/api/client";
import { useAuth } from "@/store/auth";
import { Sheet } from "../ui/Sheet";
export function McpToken() {
  const id = useAuth((s) => s.id);
  const queryKey = ["mcp-token", id];
  const client = useQueryClient();
  const { data, error, refetch, isFetching } = useQuery({
    queryKey,
    queryFn: ({ signal }) => getTokenInfo(signal),
    staleTime: 0,
  });
  const [busy, setBusy] = useState(false);
  const [shown, reveal] = useState("");
  const [confirm, ask] = useState(false);
  const [warning, report] = useState("");
  const [notice, notify] = useState("");
  async function change() {
    if (busy) return;
    setBusy(true);
    report("");
    notify("");
    try {
      if (data) {
        await revokeToken(data.id);
        client.setQueryData(queryKey, null);
        notify("Token revoked.");
      } else {
        const { token, ...info } = await createToken();
        client.setQueryData(queryKey, info);
        reveal(token);
      }
    } catch (err) {
      report(problem(err));
      await refetch();
    } finally {
      setBusy(false);
      ask(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(shown);
      notify("Token copied.");
    } catch {
      notify("Select the token and copy it manually.");
    }
  }
  return (
    <section className="receipt stack">
      <h2 className="row">
        <KeyRound />
        MCP access
      </h2>
      <p className="muted">
        Connect a trusted MCP client to your account. It can read your delivery
        details, edit your cart and place or cancel simulated orders.
      </p>
      {error ? (
        <p className="error" role="alert">
          {error.message}{" "}
          <button className="textlink" onClick={() => void refetch()}>
            Retry
          </button>
        </p>
      ) : data === undefined ? (
        <p>Checking token…</p>
      ) : data ? (
        <>
          <p>
            Active · Expires {new Date(data.expires_at).toLocaleString("en-IN")}
          </p>
          <button
            className="pill"
            disabled={busy || isFetching}
            onClick={() => ask(true)}
          >
            Revoke token
          </button>
        </>
      ) : (
        <button className="pill" disabled={busy || isFetching} onClick={change}>
          Generate MCP token
        </button>
      )}
      {warning && (
        <p className="error" role="alert">
          {warning}
        </p>
      )}
      {notice && !shown && <p role="status">{notice}</p>}
      {shown && (
        <Sheet
          title="Your MCP token"
          close={() => {
            reveal("");
            notify("");
          }}
        >
          <div className="stack">
            <p>
              Copy this token now. You won’t be able to view it again. Keep it
              private.
            </p>
            <label>
              Bearer token
              <input
                readOnly
                autoComplete="off"
                value={shown}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <button className="cta" onClick={copy}>
              <Copy size={17} />
              Copy token
            </button>
            {notice && <p role="status">{notice}</p>}
            <button
              className="textlink"
              onClick={() => {
                reveal("");
                notify("");
              }}
            >
              Done
            </button>
          </div>
        </Sheet>
      )}
      {confirm && (
        <Sheet
          title="Revoke MCP token?"
          dismissible={!busy}
          close={() => ask(false)}
        >
          <div className="stack">
            <p>
              Clients using this token will lose access. Your sign-in session
              stays active.
            </p>
            <button disabled={busy} className="pill" onClick={() => ask(false)}>
              Keep token
            </button>
            <button disabled={busy} className="cta" onClick={change}>
              Yes, revoke
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
