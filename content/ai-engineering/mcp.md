---
title: "Model Context Protocol (MCP)"
summary: "An open protocol that connects AI apps to tools and data. Covers hosts, clients and servers, the three primitives (tools, resources, prompts), transports, and what changed in the stateless 2026-07-28 spec."
parent: null
order: 80
level: intermediate
tags: [mcp]
updated: 2026-12-06
sources:
  - https://modelcontextprotocol.io/docs/learn/architecture
  - https://modelcontextprotocol.io/specification/2026-07-28/changelog
  - https://py.sdk.modelcontextprotocol.io/get-started/first-steps/
  - https://py.sdk.modelcontextprotocol.io/get-started/real-host/
  - https://ts.sdk.modelcontextprotocol.io/v2/
  - https://code.claude.com/docs/en/mcp
  - https://academy.claude.com/courses/introduction-to-model-context-protocol
---

## TL;DR

MCP (Model Context Protocol) is an open standard for plugging tools and data into AI applications, the way USB lets any device plug into any computer. You write one **MCP server** that exposes **tools** (actions), **resources** (data) and **prompts** (templates); any MCP-aware app (Claude Code, Claude Desktop, VS Code, Cursor and others) can then use it without custom glue code. The current spec revision is **2026-07-28**, which made the protocol stateless.

## Core idea

### The problem MCP solves

Before MCP, every AI app that wanted to talk to GitHub, a database or Slack needed its own integration for each service. With M apps and N services you end up writing M x N connectors. MCP turns this into M + N: each service ships one server, each app ships one client, and they all speak the same protocol.

This builds on [[tool-use]]. Tool use is the model-level ability to ask for a function call. MCP is the **plumbing** that lets an application discover which tools exist, describe them to the model, run them somewhere else, and get results back in a standard format.

### The three participants

| Term | What it is | Example |
| --- | --- | --- |
| **Host** | The AI application the user talks to. It owns the model and the conversation. | Claude Code, Claude Desktop, VS Code |
| **Client** | A component inside the host that holds one connection to one server. A host creates one client per server. | The object Claude Code creates when you add a GitHub server |
| **Server** | A program that exposes capabilities over MCP. It never talks to the model directly. | A local filesystem server, a remote Sentry server |

```mermaid
flowchart LR
  subgraph Host["Host app (e.g. Claude Code)"]
    M[Model]
    C1[Client 1]
    C2[Client 2]
  end
  C1 -->|stdio| S1["Local server: files"]
  C2 -->|"Streamable HTTP"| S2["Remote server: issue tracker"]
  M -. picks tool .-> C1
  M -. picks tool .-> C2
```

### The three server primitives

A **primitive** is a kind of thing a server can offer. MCP defines three, and the key difference is **who decides to use them**:

| Primitive | Controlled by | Think of it as | Example |
| --- | --- | --- | --- |
| **Tool** | The model | A `POST`: does work, may have side effects | `create_issue`, `run_query` |
| **Resource** | The application | A `GET`: read-only data loaded into context | A file's contents, a DB schema |
| **Prompt** | The user | A saved template the user picks by name | A `/summarize` slash command |

A **resource template** is a resource whose URI has a placeholder, like `greeting://{name}`, so the client fills in the value before reading it.

Each primitive has list and use methods: `tools/list` and `tools/call`, `resources/list` and `resources/read`, `prompts/list` and `prompts/get`. Listing is dynamic, so a server can add or remove tools at runtime.

### Client-side features

The spec also lets a server ask the host for things:

- **Elicitation**: ask the user for input or confirmation mid-task (for example "which region?").
- **Sampling** (deprecated in 2026-07-28): ask the host's model to generate text.
- **Roots** (deprecated in 2026-07-28): ask which folders the server should work in.

Deprecated means "still works, but do not build new things on it". The spec now suggests calling an LLM API directly instead of sampling, and passing folders as tool parameters instead of roots.

### Two layers: data and transport

- The **data layer** is **JSON-RPC 2.0**: every message is a small JSON object with `jsonrpc`, `id`, `method` and `params` (requests) or `result`/`error` (responses). Messages without an `id` are **notifications**, which expect no reply.
- The **transport layer** moves those JSON messages:

| Transport | How it works | Use it for |
| --- | --- | --- |
| **stdio** | The host starts the server as a child process and talks over its stdin/stdout | Local tools on your machine |
| **Streamable HTTP** | The server listens on a URL (usually `/mcp`); clients send HTTP POSTs and may receive a streamed response | Remote, shared, deployed servers |
| HTTP+SSE | The older remote transport | Legacy only; deprecated since 2025-03-26 |

### What changed in 2026-07-28

Older revisions (up to 2025-11-25) started every connection with an `initialize` handshake and kept a session open. The 2026-07-28 revision removed that:

- **Stateless**: every request carries the protocol version and client capabilities in its `_meta` field, so any server instance can answer any request. This makes horizontal scaling easy.
- **`server/discover`**: a new required method that tells a client which versions and **capabilities** (the feature families a side supports, like `tools` or `resources`) the server has.
- **Multi round-trip requests (MRTR)**: instead of the server calling back into the client mid-request, it returns an "input required" result and the client retries with the answer.
- **`subscriptions/listen`**: one opt-in stream for change notifications such as "tool list changed".

Both official SDKs (Python `mcp` 2.x and the TypeScript v2 packages) implement 2026-07-28 and can still serve older clients.

```mermaid
sequenceDiagram
  participant H as Host and client
  participant S as MCP server
  H->>S: server/discover
  S-->>H: versions + capabilities
  H->>S: tools/list
  S-->>H: tool names, descriptions, input schemas
  Note over H: Model picks a tool
  H->>S: tools/call add with a=1 and b=2
  S-->>H: result 3
  Note over H: Result goes back into the model's context
```

### Why it matters for you

- **Reuse**: a server you write once works in many hosts.
- **Separation**: the server holds credentials and business rules; the host holds the model and user consent.
- **Ecosystem**: hundreds of servers already exist for common services, and remote servers can be added to Claude Code with one command.

## Explained simply

Picture a hotel concierge (the host). Guests talk only to the concierge. Behind the desk is a row of telephones, one per partner business (the clients), each with a direct line to a restaurant, a taxi company or a museum (the servers).

When a guest asks "Book me a table", the concierge (the model inside the host) knows from each partner's brochure what they can do. The restaurant's brochure lists actions like "reserve table" (tools), information like "tonight's menu" (resources) and ready-made request forms like "anniversary dinner" (prompts). The concierge picks up the right phone, makes the request in a standard format every partner understands, and relays the answer.

MCP is that standard format and that brochure. A new restaurant just has to answer the phone in the agreed way, and every hotel using the system can work with it. In the newest version the phone calls are "stateless": each call states who is calling and what they can handle, so the restaurant does not need to remember earlier calls.

## Example

The examples use the official Python SDK, version 2.x (`pip install "mcp[cli]"`, Python 3.11+). In v2 the high-level class is `MCPServer` (it was called `FastMCP` in v1).

### 1. A server with all three primitives

```python
# server.py
from mcp.server import MCPServer

mcp = MCPServer("Demo")  # the name hosts show for this server


@mcp.tool()
def add(a: int, b: int) -> int:
    """Add two numbers."""  # the docstring becomes the tool description
    return a + b


@mcp.resource("greeting://{name}")  # {name} makes this a resource template
def greeting(name: str) -> str:
    """Greet someone by name."""
    return f"Hello, {name}!"


@mcp.prompt()
def summarize(text: str) -> str:
    """Summarize a piece of text in one sentence."""
    return f"Summarize the following text in one sentence:\n\n{text}"


if __name__ == "__main__":
    mcp.run()  # stdio by default; blocks until the host disconnects
```

Open it in the **MCP Inspector**, a browser tool for poking at servers:

```bash
uv run mcp dev server.py
```

Expected result: the Inspector opens with three tabs. Tools shows `add` with two integer fields; Resources shows `greeting://{name}` under resource templates; Prompts shows `summarize` with a required `text` argument. Calling `add` with 1 and 2 returns:

```text
3
```

### 2. Talk to it from code, like a host would

The SDK's `Client` can connect to a server object in memory, which is how you explore and test without a subprocess.

```python
# explore.py
import anyio
from mcp import Client

from server import mcp  # import the server object, do not run it


async def main() -> None:
    async with Client(mcp) as client:  # in-memory connection
        tools = await client.list_tools()
        print("tools:", [t.name for t in tools.tools])

        templates = await client.list_resource_templates()
        print("templates:", [t.uri_template for t in templates.resource_templates])

        prompts = await client.list_prompts()
        print("prompts:", [p.name for p in prompts.prompts])

        result = await client.call_tool("add", {"a": 2, "b": 40})
        print("text for the model:", result.content[0].text)
        print("data for the app:", result.structured_content)


anyio.run(main)
```

Expected output:

```text
tools: ['add']
templates: ['greeting://{name}']
prompts: ['summarize']
text for the model: 42
data for the app: {'result': 42}
```

Note the two channels in a tool result: `content` is text the model reads, `structured_content` is JSON your application code can use. The `-> int` return type produced the second one automatically.

### 3. Plug it into a real host

Register the same file with Claude Code. Everything after `--` is the command the host runs to start the server, so use an absolute path:

```bash
claude mcp add demo -- uv run --with "mcp[cli]" mcp run /absolute/path/to/server.py

# Remote servers use a URL instead of a command:
claude mcp add --transport http notion https://mcp.notion.com/mcp
```

Expected output: each command prints an `Added ...` line. Inside a Claude Code session, run `/mcp` to see `demo` as connected with its tool listed. Now ask "use the demo server to add 19 and 23" and Claude calls `add` and answers 42.

## Pitfalls

- **Printing to stdout in a stdio server.** On stdio, stdout *is* the protocol channel, so a stray `print()` or `console.log` corrupts the JSON stream and the host drops the connection. Log to stderr (Python `logging`, Node `console.error`).
- **Relative paths in host config.** Hosts launch your server from their own working directory with a minimal environment. Use absolute paths for the script and, if needed, for `uv` or `node`.
- **Thinking MCP replaces tool use.** The model still decides which tool to call; MCP standardizes how tools are discovered and executed. Good names, descriptions and input schemas still matter most.
- **Building new features on sampling or roots.** Both are deprecated as of 2026-07-28. Call your LLM provider directly and pass folders as tool arguments.
- **Installing servers you have not read.** A local server runs with your user permissions and a remote server sees whatever you send it. Treat servers like any third-party dependency (see [[agent-safety]]).
- **Mixing up v1 and v2 SDK code.** Many blog posts still show `from mcp.server.fastmcp import FastMCP` (Python v1) or `server.tool(...)` from `@modelcontextprotocol/sdk` (TypeScript v1). The current lines are `from mcp.server import MCPServer` and `registerTool` from `@modelcontextprotocol/server`.
- **Loading dozens of servers at once.** Every tool description costs context. Claude Code defers MCP tool definitions and searches them on demand, but other hosts may not; connect only what you need.

> **Note:** Tools are chosen by the model, resources by the application, prompts by the user. If you remember only one thing about MCP design, remember who is in control of each primitive.

## Revision questions

<details>
<summary>What are the host, client and server in MCP, and how many clients does a host create?</summary>

The host is the AI application (for example Claude Code), the server is the program exposing capabilities, and the client is the connection object inside the host. A host creates one client per server it connects to.

</details>

<details>
<summary>Why does MCP split capabilities into tools, resources and prompts instead of making everything a tool?</summary>

Because they have different controllers. Tools are invoked by the model and may have side effects; resources are read-only data the application decides to load; prompts are templates the user chooses. Keeping them separate lets hosts apply the right UI and consent model to each.

</details>

<details>
<summary>When would you choose stdio over Streamable HTTP?</summary>

Use stdio for a local, single-user server that the host can launch as a subprocess. Use Streamable HTTP when the server must be shared, deployed remotely, or protected with OAuth.

</details>

<details>
<summary>What does "stateless" mean in the 2026-07-28 revision, and why is it useful?</summary>

There is no `initialize` handshake or protocol session; each request carries its protocol version and client capabilities in `_meta`. Any server instance can therefore handle any request, so servers scale behind a load balancer without sticky sessions.

</details>

<details>
<summary>What would happen if your stdio server printed a debug message with print() while running?</summary>

The text would land on stdout mixed with JSON-RPC messages. The host would fail to parse it and usually drop the connection. Log to stderr instead.

</details>

<details>
<summary>Practical: write a tool `word_count(text: str) -> int` for the demo server and predict its structured_content for "a b c".</summary>

```python
@mcp.tool()
def word_count(text: str) -> int:
    """Count words separated by whitespace."""
    return len(text.split())
```

`structured_content` would be `{"result": 3}` and the text content would be `"3"`.

</details>

## Related

- [[mcp-building-servers]]
- [[mcp-advanced]]
- [[tool-use]]
- [[claude-code]]
- [[agents]]
- [[agent-safety]]
