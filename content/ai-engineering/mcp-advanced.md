---
title: "MCP advanced topics"
summary: "Transports in depth, the stateless 2026-07-28 model, asking users for input (elicitation and multi round-trip requests), deprecated sampling and roots, OAuth authorization, and running MCP servers in production."
parent: mcp
order: 20
level: advanced
tags: [mcp]
updated: 2026-12-09
sources:
  - https://modelcontextprotocol.io/specification/2026-07-28/changelog
  - https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices
  - https://modelcontextprotocol.io/docs/learn/architecture
  - https://py.sdk.modelcontextprotocol.io/run/
  - https://py.sdk.modelcontextprotocol.io/run/deploy/
  - https://py.sdk.modelcontextprotocol.io/run/authorization/
  - https://py.sdk.modelcontextprotocol.io/handlers/dependencies/
  - https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/
  - https://py.sdk.modelcontextprotocol.io/handlers/sampling-and-roots/
  - https://ts.sdk.modelcontextprotocol.io/v2/serving/http.html
  - https://academy.claude.com/courses/model-context-protocol-advanced-topics
---

## TL;DR

Once a basic server works, the hard parts are transport, interaction and trust. The **2026-07-28** spec made MCP stateless: no handshake, no sessions, and servers that need input return an "input required" result instead of calling back into the client. Sampling and roots still work but are deprecated. Remote servers act as **OAuth 2.1 resource servers**: they verify bearer tokens issued for them and publish discovery metadata. In production you also need a Host allowlist, shared keys across workers, and observability.

## Explained simply

### The problem, before any jargon

**MCP** (Model Context Protocol) is a standard way for an AI application to use outside tools and data. The AI app (the **host**, such as Claude Desktop or an IDE) contains a **client** that talks to an **MCP server**, a small program that offers **tools** like "delete a note" or "list invoices". The model decides to call a tool, the client sends the request, the server does the work and replies.

A first server usually runs on your own laptop, started by the host and talking through standard input and output (**stdio**). That is simple because there is one user and one connection. Things get harder when the server becomes a web service used by many people:

- Many copies of the server run behind a load balancer. If the server remembers each conversation in memory, the next request may land on a copy that has never heard of it.
- Sometimes a tool needs to stop and ask the human something ("really delete this?") before continuing.
- Anyone on the internet can reach a web service, so the server must know who is calling and refuse everyone else.

This topic is about those three problems, and about how the **2026-07-28** revision of the MCP specification solves them.

### The picture to keep in your head

Picture a bakery with many cashiers serving a long queue.

- **Each cashier is one worker process** of your server. A load balancer sends each customer to whichever cashier is free.
- **The old way (sessions):** older spec revisions started every connection with a handshake called `initialize` and gave it a session ID. Only the cashier who started your order remembered it, so you had to return to that same cashier. That is called **sticky sessions**, and it makes scaling awkward.
- **The new way (stateless):** in 2026-07-28 there is no handshake and no session. Every request carries everything needed, including the protocol version and what the client can do, in a small metadata field called `_meta`. Any cashier can serve any request.
- **Asking the customer a question** is **elicitation**: the server asks the *user* (not the model) for a confirmation, a choice or a missing value. The user can `accept` (with an answer), `decline` or `cancel`.
- **The sealed note** is how a stateless server asks a question. Instead of holding the order open while it waits, the cashier hands back a sealed envelope containing the question and the order details, called `requestState`. The customer answers and returns with the envelope to *any* cashier, who opens it and finishes the order. This pattern is the **Multi Round-Trip Request (MRTR)**. The seal is a secret key, so every cashier (every worker) needs the same key.
- **The membership card** is an **OAuth 2.1** access token. A separate trusted office, the **authorization server** (your identity provider, such as Auth0 or Entra ID), signs people in and issues cards. The bakery, here called the **resource server**, only checks cards. It must check that the card was issued *for this bakery* (the token's **audience**), and it must never hand your card to its suppliers (**no token passthrough**).

### Step by step: a refund that needs confirmation

A support agent asks the AI to refund 120 to a customer. The server has two workers, A and B, sharing one sealing key.

1. **Client to worker A:** `tools/call refund 120`. The request has an `Authorization: Bearer ...` header with the user's token.
2. **Worker A checks the token:** valid signature, audience is this server, scope allows refunds. It passes.
3. **Worker A needs a confirmation.** It does not wait. It replies at once with an "input required" result: the question "Refund 120 to this customer?" plus a sealed `requestState`. Worker A now forgets everything.
4. **Client to user:** the host shows the question in a dialog. The user clicks Yes.
5. **Client to worker B** (the load balancer picked B this time): the same `tools/call refund 120`, now with the answer (`inputResponses`) and the sealed `requestState` echoed back.
6. **Worker B opens the seal** with the shared key, sees that it matches this exact call, re-checks the token and runs the refund.
7. **Worker B replies:** complete, refunded 120.

| Leg | From | To | Holds state? |
| --- | --- | --- | --- |
| 1 | Client | Worker A | No |
| 3 | Worker A | Client | Sealed in `requestState` |
| 5 | Client | Worker B | Client echoes the seal |
| 7 | Worker B | Client | No |

Every leg is an ordinary client-to-server request. Before 2026-07-28 the server instead sent its own request back to the client (`elicitation/create`) while the first call stayed open, which needed a two-way connection and a sticky worker. If worker B had a different key, step 6 would fail with "Invalid or expired requestState".

### How a client finds out where to get a token

A remote server talks over **Streamable HTTP**: the client POSTs JSON to one endpoint, usually `/mcp`, and gets back either one JSON reply or a stream of events if the server sends progress first. The first time, the client has no token:

1. It POSTs without a token and gets `401 Unauthorized` with a header pointing to a discovery document.
2. It reads that document, **Protected Resource Metadata**, served under `/.well-known/oauth-protected-resource`, which names the authorization server and the scopes.
3. The user signs in there and the client receives a token.
4. The client retries with `Authorization: Bearer <token>`.

**Scopes** are permissions written into the token, such as `notes:read`. Ask for the smallest set and request more only when a privileged tool is first used.

### What else changed

- **Explicit handles for real state.** If a tool truly needs memory across calls (a shopping cart), the server returns a random ID and accepts it as a normal tool argument. It must be tied to the signed-in user, so a guessed ID is useless.
- **Deprecated features.** **Sampling** (the server borrowing the host's model) and **roots** (the client telling the server which folders it may use) still work but are deprecated. Call a model provider's API directly and pass paths as tool arguments instead.
- **Host checks.** A trick called **DNS rebinding** lets a malicious web page reach servers on your machine, so the SDKs accept only `localhost` in the `Host` header by default. When you deploy under a real hostname, you must allowlist it, or every request gets `421 Misdirected Request`.

### How you will use this

- Deploying an MCP server with several workers: share the `requestState` key across all of them and keep the server name identical.
- A tool that deletes, pays or sends something: put a confirmation in front of it with elicitation.
- Building a remote server: verify tokens, check the audience, publish the discovery metadata, never forward client tokens downstream.
- A fresh deployment returns 421 on everything: add your hostname to the allowed hosts.
- Supporting older hosts: many still speak 2025-11-25, so test both versions and keep sticky sessions for legacy clients.

## Core idea

### Transports in depth

| | stdio | Streamable HTTP |
| --- | --- | --- |
| Who starts the server | The host, as a child process | You (a web service) |
| Clients per server | Usually one | Many |
| Wire | Newline-delimited JSON-RPC on stdin/stdout | HTTP POST to one endpoint (usually `/mcp`); the response is a single JSON body or a **Server-Sent Events (SSE)** stream when the server sends progress or logs before the result |
| Auth | Inherits the user's OS permissions | OAuth bearer tokens in the `Authorization` header |
| Typical risk | Running untrusted code locally | Exposure to the network: DNS rebinding, token misuse |

In 2026-07-28, Streamable HTTP also requires `Mcp-Method` and `Mcp-Name` headers on POSTs (so gateways can route and log without parsing the body), and it dropped stream resumability: if a response stream breaks, the client re-sends the request with a new ID. The older **HTTP+SSE** transport is deprecated.

### Stateless by design

Older revisions (2025-11-25 and earlier) began each connection with `initialize`, then tracked an `Mcp-Session-Id`. A load balancer had to keep each client on the same worker (**sticky sessions**). In 2026-07-28:

- Each request carries `io.modelcontextprotocol/protocolVersion` and `io.modelcontextprotocol/clientCapabilities` in `_meta`.
- `server/discover` returns versions and capabilities; results such as `tools/list` include `ttlMs` and `cacheScope` hints so clients can cache them.
- If your tool needs cross-call state (a shopping cart, a workflow), mint an explicit **handle** (a random ID), return it, and accept it as an ordinary tool argument. Bind it to the authenticated user server-side so a guessed handle is useless.
- Change notifications are opt-in through one long-lived `subscriptions/listen` request.

### Asking for input: elicitation and MRTR

**Elicitation** lets a server ask the *user* something mid-task: a confirmation, a choice, a missing value. The answer has three outcomes: `accept` (with data), `decline`, or `cancel`.

Before 2026-07-28 the server sent a separate `elicitation/create` request back to the client while the original call was still open. That needs a two-way connection, which breaks statelessness. The new **Multi Round-Trip Request (MRTR)** pattern flips it:

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  participant U as User
  C->>S: tools/call refund 120
  S-->>C: input_required with question and requestState
  C->>U: Show question
  U-->>C: Yes
  C->>S: tools/call refund 120 with inputResponses and requestState
  S-->>C: complete, refunded 120
```

Every leg is a normal client-to-server request. `requestState` is an opaque token the server mints and the client echoes; the SDKs seal it so it cannot be tampered with. The Python SDK hides most of this: a **resolver** (a function that fills a parameter before your tool runs) can return `Elicit(...)`, and the SDK handles both the old and new wire formats.

### Deprecated client features: sampling, roots, logging

| Feature | What it did | Replacement suggested by the spec |
| --- | --- | --- |
| **Sampling** | Server asks the host's model for a completion | Call an LLM provider API directly from the server |
| **Roots** | Client tells the server which folders it may use | Pass paths as tool arguments, resource URIs or config |
| **Logging** (protocol messages) | Server streams log lines to the client | Log to stderr or use OpenTelemetry |

Deprecated features stay for at least twelve months under the spec's lifecycle policy. Long-running work moved into an official **Tasks extension**, which returns a handle the client polls.

### Authorization for remote servers

Remote MCP uses **OAuth 2.1**. The roles:

- **Authorization server**: your identity provider (Auth0, Keycloak, Entra ID...). It signs users in and issues access tokens.
- **Resource server**: your MCP server. It only *verifies* tokens.
- **Client**: the host. It discovers where to get a token, gets one (with PKCE), and sends `Authorization: Bearer <token>`.

```mermaid
flowchart LR
  C[MCP client] -->|"1 POST /mcp, no token"| S[MCP server]
  S -->|"2 401 + resource_metadata URL"| C
  C -->|"3 GET protected resource metadata"| S
  C -->|"4 sign in, get token"| A[Authorization server]
  C -->|"5 POST /mcp + Bearer token"| S
  S -->|"6 verify issuer, audience, scopes"| S
```

Key rules from the spec and its security guidance:

- Publish **Protected Resource Metadata** (RFC 9728) at `/.well-known/oauth-protected-resource...` so clients can find your authorization server.
- **Validate the audience**: accept only tokens issued *for this server*. Never forward ("pass through") a client's token to downstream APIs; get your own token for those.
- Ask for **minimal scopes** and step up when a privileged tool is first used.
- Clients now identify themselves preferably with **Client ID Metadata Documents** (a URL describing the client); Dynamic Client Registration is deprecated.

### Production checklist

| Concern | What to do |
| --- | --- |
| DNS rebinding | Validate `Host` and `Origin`. The SDKs only allow localhost by default, so you must allowlist your real hostname when deploying. |
| Scaling | 2026-07-28 requests can go to any worker. Legacy clients need sticky sessions or a stateless legacy mode. |
| MRTR across workers | All instances must share the `requestState` sealing key (and the same server name, which is the token audience in the Python SDK). |
| Observability | Use OpenTelemetry; trace context can travel in `_meta` (`traceparent`). |
| Limits | Cap request body size, add timeouts and rate limits per user. |
| Supply chain | Pin dependencies, review third-party servers, run local ones with least privilege. |

## Example

Python SDK 2.x (`mcp`), with `uvicorn` for HTTP serving.

### 1. Ask the user before a destructive action

```python
# notes_server.py
from typing import Annotated

from pydantic import BaseModel, Field
from mcp.server import MCPServer
from mcp.server.mcpserver import Elicit, Resolve

mcp = MCPServer("Notes")
NOTES = {"n1": "Buy milk", "n2": "Quarterly report draft"}


class Approval(BaseModel):
    yes: bool = Field(description="Really delete this note?")


async def approve_delete(note_id: str) -> Approval | Elicit[Approval]:
    # resolver: runs before the tool; its note_id is the tool's argument, matched by name
    if note_id not in NOTES:
        return Approval(yes=False)  # unknown note: nothing to ask
    return Elicit(f"Delete note {note_id!r}: {NOTES[note_id]!r}?", Approval)


@mcp.tool()
async def delete_note(note_id: str, approval: Annotated[Approval, Resolve(approve_delete)]) -> str:
    """Permanently delete a note after the user confirms."""
    if not approval.yes:
        return "Nothing deleted."
    del NOTES[note_id]
    return f"Deleted {note_id}."
```

The model only sees `note_id` in the input schema; `approval` can only come from the user. Drive it from a client that answers the question:

```python
# drive.py
import anyio
from mcp import Client
from mcp.client import ClientRequestContext
from mcp.types import ElicitRequestParams, ElicitResult

from notes_server import mcp


async def ask_user(ctx: ClientRequestContext, params: ElicitRequestParams) -> ElicitResult:
    print("QUESTION:", params.message)                     # a real host shows a dialog
    return ElicitResult(action="accept", content={"yes": True})


async def main() -> None:
    async with Client(mcp, elicitation_callback=ask_user) as client:
        result = await client.call_tool("delete_note", {"note_id": "n1"})
        print(result.content[0].text)                       # the retry loop is handled for you


anyio.run(main)
```

Expected output:

```text
QUESTION: Delete note 'n1': 'Buy milk'?
Deleted n1.
```

If the user *declines*, the tool body never runs and the model receives an error result saying the resolver could not resolve, which is the safe default for a precondition.

### 2. Protect a remote server with OAuth

```python
# secure_server.py
from pydantic import AnyHttpUrl
from mcp.server import MCPServer
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings

RESOURCE = "http://127.0.0.1:8000/mcp"  # the exact URL clients connect to


class DemoVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        # real code: verify a JWT signature or call the IdP's introspection endpoint
        if token == "alice-token":
            return AccessToken(token=token, client_id="alice", scopes=["notes:read"], resource=RESOURCE)
        return None  # unknown token -> 401


mcp = MCPServer(
    "SecureNotes",
    token_verifier=DemoVerifier(),
    auth=AuthSettings(
        issuer_url=AnyHttpUrl("https://auth.example.com"),
        resource_server_url=AnyHttpUrl(RESOURCE),
        required_scopes=["notes:read"],
        validate_token_resource=True,  # reject tokens issued for some other resource
    ),
)


@mcp.tool()
def list_notes() -> list[str]:
    """List the caller's notes."""
    return ["Buy milk", "Ship the release"]


if __name__ == "__main__":
    mcp.run(transport="streamable-http")
```

```bash
python secure_server.py &
curl -s http://127.0.0.1:8000/.well-known/oauth-protected-resource/mcp
curl -si -X POST http://127.0.0.1:8000/mcp | grep -iE "^HTTP|www-authenticate"
```

Expected output (abridged):

```text
{"resource":"http://127.0.0.1:8000/mcp","authorization_servers":["https://auth.example.com/"],"scopes_supported":["notes:read"],"bearer_methods_supported":["header"]}
HTTP/1.1 401 Unauthorized
www-authenticate: Bearer error="invalid_token", error_description="Authentication required", resource_metadata="http://127.0.0.1:8000/.well-known/oauth-protected-resource/mcp"
```

The first response is the discovery document a client reads to find your authorization server; the 401 tells it where to look. You never wrote either: the SDK generated them from `AuthSettings`.

### 3. Deploy behind a real hostname with several workers

```python
# app.py
import os

from mcp.server import MCPServer
from mcp.server.mcpserver import RequestStateSecurity
from mcp.server.transport_security import TransportSecuritySettings

# Same secret AND same server name in every worker, or MRTR retries fail on another worker
mcp = MCPServer(
    "notes",
    request_state_security=RequestStateSecurity(keys=[os.environ["MCP_STATE_KEY"]]),
)


@mcp.tool()
def add_note(text: str) -> str:
    """Save a note."""
    return f"Saved: {text}"


security = TransportSecuritySettings(
    allowed_hosts=["mcp.example.com", "mcp.example.com:*"],  # without this, every request gets 421
    allowed_origins=["https://app.example.com"],              # only browsers send Origin
)
app = mcp.streamable_http_app(transport_security=security)    # an ASGI app for uvicorn
```

```bash
export MCP_STATE_KEY=$(python -c "import secrets; print(secrets.token_hex(32))")
uvicorn app:app --workers 4 --proxy-headers --forwarded-allow-ips='10.0.0.5'
```

Expected behaviour: requests with `Host: mcp.example.com` reach the server on any of the four workers; a request with an unlisted Host gets `421 Misdirected Request` with body `Invalid Host header`. Behind a TLS-terminating proxy, `--proxy-headers` keeps redirects on `https://`.

## Pitfalls

- **Deploying with the localhost default.** The SDKs' DNS-rebinding guard only accepts localhost Host headers, so a freshly deployed server rejects everything with 421. Allowlist your hostname explicitly; do not just disable the check unless a proxy already enforces Host.
- **Token passthrough.** Forwarding the client's bearer token to GitHub or your internal API turns your server into a confused deputy. Accept only tokens whose audience is your server, and use separate credentials downstream.
- **Different keys or names per worker.** Multi round-trip retries that land on another worker fail with "Invalid or expired requestState". Share the sealing key and keep the server name identical.
- **Using possession of a handle as authentication.** A cart or workflow ID returned from a tool must be bound to the authenticated user; reject handles presented by anyone else.
- **Building new features on sampling or roots.** They are deprecated in 2026-07-28. Use a provider API and explicit tool arguments.
- **Non-deterministic elicitation questions.** Under MRTR a resolver may run again on the retry; a question that includes a timestamp or random ID looks new each round and gets re-asked until the client's round limit. Build questions only from arguments and stable data.
- **Over-broad scopes.** Requesting `admin:*` up front widens the blast radius of a leaked token. Start minimal and step up.
- **Assuming every client speaks 2026-07-28.** Many hosts still use 2025-11-25. Test against both, and if you serve legacy clients with multiple workers, use sticky sessions or the legacy stateless mode.

> **Note:** A remote MCP server is a public API that an AI drives. Apply normal web security (TLS, Host checks, token audience, scopes, rate limits) before anything MCP-specific.

## Revision questions

<details>
<summary>What did the 2026-07-28 revision remove to make MCP stateless, and what replaced it?</summary>

It removed the `initialize` handshake and the `Mcp-Session-Id` protocol session. Each request now carries its protocol version and capabilities in `_meta`, and `server/discover` advertises versions and capabilities on demand.

</details>

<details>
<summary>Explain the multi round-trip request pattern in two sentences.</summary>

When a server needs input, it returns an `input_required` result listing its questions plus an opaque `requestState`. The client gathers the answers and retries the same request with `inputResponses` and the echoed `requestState`, so every leg is a client-to-server request.

</details>

<details>
<summary>Why must an MCP server reject tokens whose audience is a different service?</summary>

Otherwise any token stolen from or issued to another service could be replayed against it, and if the server forwarded tokens downstream it would act as a confused deputy, bypassing that service's controls and audit trail.

</details>

<details>
<summary>What would happen if you ran four workers without a shared requestState key and a tool asked for confirmation?</summary>

The first round is sealed by one worker's random key. If the retry reaches another worker, it cannot unseal the token and returns "Invalid or expired requestState", so the tool fails intermittently depending on load balancing.

</details>

<details>
<summary>Which deprecated features should a new server avoid, and what should it use instead?</summary>

Avoid sampling (call an LLM API directly), roots (take paths as tool arguments or config), protocol logging (log to stderr or OpenTelemetry) and the HTTP+SSE transport (use Streamable HTTP).

</details>

<details>
<summary>Practical: change `delete_note` so declining is handled inside the tool instead of failing the call.</summary>

Annotate the parameter with the full outcome type so the tool can branch on it:

```python
from mcp.server.mcpserver import (
    AcceptedElicitation, CancelledElicitation, DeclinedElicitation, ElicitationResult,
)

@mcp.tool()
async def delete_note(
    note_id: str,
    approval: Annotated[ElicitationResult[Approval], Resolve(approve_delete)],
) -> str:
    """Permanently delete a note after the user confirms."""
    match approval:
        case AcceptedElicitation(data=Approval(yes=True)):
            NOTES.pop(note_id, None)
            return f"Deleted {note_id}."
        case DeclinedElicitation() | CancelledElicitation():
            return "You chose not to delete it."
        case _:
            return "Nothing deleted."
```

The SDK then passes the accept/decline/cancel outcome instead of aborting on decline.

</details>

## Related

- [[mcp]]
- [[mcp-building-servers]]
- [[agent-safety]]
- [[backend/auth]]
- [[backend/api-security]]
- [[devops/deployment-strategies]]
