---
title: "Building MCP servers"
summary: "Write an MCP server in Python (mcp 2.x, MCPServer) or TypeScript (v2 packages): define tools, resources and prompts, return structured output and errors, test in memory, and connect it to Claude Code."
parent: mcp
order: 10
level: intermediate
tags: [mcp]
updated: 2026-12-09
sources:
  - https://py.sdk.modelcontextprotocol.io/
  - https://py.sdk.modelcontextprotocol.io/get-started/first-steps/
  - https://py.sdk.modelcontextprotocol.io/servers/structured-output/
  - https://py.sdk.modelcontextprotocol.io/servers/handling-errors/
  - https://py.sdk.modelcontextprotocol.io/get-started/testing/
  - https://py.sdk.modelcontextprotocol.io/handlers/progress/
  - https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-server.html
  - https://ts.sdk.modelcontextprotocol.io/v2/testing.html
  - https://code.claude.com/docs/en/mcp
  - https://academy.claude.com/courses/introduction-to-model-context-protocol
---

## TL;DR

An MCP server is a small program where you register functions as **tools**, data as **resources** and templates as **prompts**; the SDK turns your type hints into JSON Schemas and handles the protocol. In Python (SDK 2.x) you decorate functions on an `MCPServer`; in TypeScript (SDK v2) you call `registerTool` with a Zod schema. Test it in memory with the SDK's `Client`, try it in the MCP Inspector, then register the launch command with a host such as Claude Code.

## Explained simply

### The problem, before any jargon

A language model on its own can only produce text. To look up a customer, read a file or check stock, something has to run real code on its behalf. Every AI app used to solve this its own way: one plugin format for one chat app, a different function-calling format for another, and you rewrote the same integration for each.

The **Model Context Protocol (MCP)** is a shared standard for this. You write one small program, an **MCP server**, that offers some abilities, and any app that speaks MCP (Claude Code, Claude Desktop, IDEs, your own agent) can connect to it and use them. This topic is about writing that server. The good news is that the official software kits (**SDKs**) handle almost all of the protocol; you mostly write ordinary functions and describe them well.

### The picture to keep in your head

Think of an MCP server as a vending machine you build for a robot customer (the model), installed in a shop (the **host**, the app such as Claude Code that starts your server and talks to it).

- Each button on the machine is a **tool**: a function the model can ask to run, such as `search_books` or `get_author`. A button needs a clear label (the tool's **name** and **description**, which in Python is the function's docstring) and a sign saying which coins it accepts (the **input schema**, a JSON Schema describing the arguments). The SDK builds that schema for you from type hints like `title: str`.
- The robot cannot see inside the machine. It only reads the labels and signs. So the description and argument descriptions are the only documentation the model ever gets, and they matter as much as the code.
- A display window shows read-only items the host can fetch, such as a list of all titles at `catalog://titles`. These are **resources**.
- A menu of ready-made combo orders a human can pick by name are **prompts**: reusable message templates.
- What comes out of the slot is the **result**. It has two trays: `content`, text (or images) meant for the model to read, and optional `structuredContent`, JSON for application code, which must match an **output schema** if you declared one.
- If an item is sold out, the machine should light a "sold out" sign the robot can read: a result marked `isError: true`. It should not drop an empty wrapper that looks like a normal sale (an error message returned as a normal result).
- The coin slot and wiring are the **transport**. **stdio** means the host starts your program and they talk over its standard input and output (good for local use). **Streamable HTTP** means your server listens on a URL (good for sharing with a team).

### Step by step: one tool call, from list to answer

Take the bookshop server with two tools, `search_books(query: str)` and `get_author(title: str)`, and a catalog of three books (Dune, Neuromancer, The Left Hand of Darkness). A user in Claude Code asks "who wrote Dune, and who wrote Nothing?".

1. **The host starts the server.** With stdio, Claude Code launches your command (for example `uv run server.py`) as a child process. The SDK answers the opening handshake and agrees on a protocol version.
2. **The host asks what is available** with a `tools/list` request. The SDK replies with, for each tool, its name, its description, and the input schema it built from your type hints, for example `{"title": {"type": "string"}}` marked as required.
3. **The model decides.** It reads "Look up the author of a book by its exact title" and chooses `get_author` with arguments `{"title": "Dune"}`.
4. **The host sends `tools/call`.** The SDK checks the arguments against the schema, then calls your Python function `get_author("Dune")`.
5. **Your function returns `"Frank Herbert"`.** The SDK wraps it: `content` gets a text block "Frank Herbert", and because a plain string is not a JSON object, `structuredContent` becomes `{"result": "Frank Herbert"}`.
6. **Second call: `{"title": "Nothing"}`.** Your function raises `ToolError("No book titled 'Nothing' in the catalog.")`. The SDK turns this into a normal result with `isError: true` and that message as text.
7. **The model reacts.** It sees a failure it can read, so it can tell the user, or try `search_books` with a looser query instead.

| Call | Your code does | `isError` | What the model reads |
| --- | --- | --- | --- |
| `get_author {"title": "Dune"}` | returns `"Frank Herbert"` | false | Frank Herbert |
| `get_author {"title": "Nothing"}` | raises `ToolError` | true | No book titled 'Nothing' in the catalog. |
| same, but `return "not found"` | returns a string | false | "not found", treated as success |

The third row is the classic bug: the host and the model both think the call worked.

### Two kinds of failure

A **tool error** means the tool ran but could not do the job (unknown title, an outside API returned 404). It should come back as a result with `isError: true`, so the model can adapt. A **protocol error** means the request itself was broken (unknown method, malformed message). The SDK turns that into a low-level JSON-RPC error that the model usually never sees. Use the first kind for anything the model could fix by trying differently.

### The SDKs in one paragraph (as of December 2026)

In Python, the `mcp` package version 2.x gives you an `MCPServer` class; you decorate functions with `@mcp.tool()`, `@mcp.resource(...)` and `@mcp.prompt()`, and call `mcp.run()`. In TypeScript, the v2 package `@modelcontextprotocol/server` gives you `McpServer`; you call `registerTool` with a Zod schema. Old tutorials use v1 names (`FastMCP` in Python, `@modelcontextprotocol/sdk` and `server.tool(...)` in TypeScript), which no longer match. A handler can also accept a **Context** object to report progress or read request details; the model never sees that parameter.

### What makes a tool easy for a model to use

- A few task-shaped tools (`find_overdue_invoices(customer)`) beat dozens of thin wrappers around every API endpoint.
- Every argument has a description; names state the action (`delete_note`, not `do_thing`).
- Results contain what the model needs, not everything; offer `limit` and paging for big lists.
- Side effects are obvious in the name and description, so hosts can ask the user for approval.

### How you will use this

- Write the handler functions first, then names, docstrings and typed arguments.
- Test with the SDK's in-memory `Client`, which runs the real protocol without starting a process, so it fits in CI.
- Explore by hand in the **MCP Inspector** (`uv run mcp dev server.py`).
- Register with Claude Code: `claude mcp add name -- command` for stdio (use absolute paths), or `claude mcp add --transport http name URL` for HTTP.
- On stdio, never print to standard output; log to standard error instead, or one stray `print` breaks the connection.
- Before exposing an HTTP server beyond your own machine, add authentication.

## Core idea

### What you actually write

The SDK does the protocol work: JSON-RPC framing, version negotiation, `tools/list`, schema generation, capability declaration. You write three kinds of things:

1. **Handlers**: plain functions that do the work (query a DB, call an API, read a file).
2. **Metadata**: names, descriptions and argument types. This is what the model reads to decide when and how to call a tool, so it is as important as the code.
3. **A run line**: how the server is served (stdio for local, Streamable HTTP for remote).

### The current SDKs (late 2026)

| | Python | TypeScript |
| --- | --- | --- |
| Package | `mcp` 2.x (`pip install "mcp[cli]"`, Python 3.11+) | `@modelcontextprotocol/server` (v2), plus `zod` |
| Server class | `from mcp.server import MCPServer` | `import { McpServer } from '@modelcontextprotocol/server'` |
| Define a tool | `@mcp.tool()` decorator; schema from type hints | `server.registerTool(name, config, handler)`; schema from Zod |
| stdio | `mcp.run()` | `serveStdio(createServer)` from `@modelcontextprotocol/server/stdio` |
| HTTP | `mcp.run(transport="streamable-http")` | `createMcpHandler(factory)` plus an adapter (Node, Express, Hono, Fastify) |
| v1 names you will see in old tutorials | `FastMCP`, `mcp.server.fastmcp` | `@modelcontextprotocol/sdk`, `server.tool(...)` |

Both v2 SDKs implement the stateless **2026-07-28** spec and can still serve older clients.

### Anatomy of a tool

A tool has four parts that the client sees in `tools/list`:

- **name**: a stable identifier, ideally namespaced and descriptive (`search_books`, not `search`).
- **description**: when to use it and what it returns. In Python this is the docstring.
- **inputSchema**: a JSON Schema for the arguments. Python builds it from type hints (`query: str, limit: int = 10`); TypeScript builds it from a Zod object.
- **outputSchema** (optional): a JSON Schema for the structured result. Python builds it from the return annotation.

A tool result has two channels:

| Field | Audience | Example |
| --- | --- | --- |
| `content` | The model; a list of text, image or resource blocks | `[TextContent(text="17")]` |
| `structuredContent` (`structured_content` in Python) | Application code; JSON matching `outputSchema` | `{"result": 17}` |

Scalars like `int` or `str` are wrapped as `{"result": ...}`. A Pydantic model or `TypedDict` return type becomes the schema directly.

### Errors the model can see

There are two kinds of failure, and mixing them up is a classic bug:

- **Tool errors**: the tool ran but could not do the job (bad title, API returned 404). These should come back as a normal result with `isError: true` so the model can read the message and try something else. In Python, `raise ToolError("...")`; in TypeScript, return `{ content: [...], isError: true }`.
- **Protocol errors**: the request itself was invalid (unknown method, malformed JSON). These become JSON-RPC errors and the model typically never sees them.

Returning an error *string* as a normal result is wrong: it arrives with `isError: false`, so the host treats it as success.

### Context: progress, request info, dependencies

A handler can ask for a **Context** object by adding a parameter typed `Context` (Python) or reading the handler's `ctx` argument (TypeScript). It gives access to the request ID, progress reporting, and in v2 Python, **dependencies** that ask the user for input through elicitation. The model never sees the `ctx` parameter; it is not part of the input schema.

```mermaid
flowchart TD
  A["Write handler functions"] --> B["Add names, docstrings, type hints"]
  B --> C["Register with decorators or registerTool"]
  C --> D["Unit test with in-memory Client"]
  D --> E["Explore in MCP Inspector"]
  E --> F{"Who will use it?"}
  F -->|"Just me, locally"| G["stdio: claude mcp add name -- command"]
  F -->|"Team or public"| H["Streamable HTTP + auth, deploy"]
```

### Designing good tools

- **Fewer, task-shaped tools beat many thin wrappers.** `find_overdue_invoices(customer)` is easier for a model than exposing your whole REST API one endpoint at a time.
- **Describe every argument** (Python `Field(description=...)`, Zod `.describe(...)`). Argument descriptions are the only documentation the model gets.
- **Return what the model needs, not everything.** Trim large payloads; offer a `limit` argument and pagination.
- **Make side effects obvious** in names and descriptions (`delete_note`, "Permanently deletes...") so hosts and users can apply approval rules.

## Example

All Python examples use `mcp` 2.x. Install with `uv add "mcp[cli]"` (or `pip install "mcp[cli]"`) inside a project.

### 1. A bookshop server with a tool, an error and a resource

```python
# server.py
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

mcp = MCPServer("Bookshop")

CATALOG = {
    "Dune": "Frank Herbert",
    "Neuromancer": "William Gibson",
    "The Left Hand of Darkness": "Ursula K. Le Guin",
}


@mcp.tool()
def search_books(query: str) -> list[str]:
    """Search the catalog by title or author. Returns matching titles."""
    needle = query.lower()
    return [t for t, a in CATALOG.items() if needle in t.lower() or needle in a.lower()]


@mcp.tool()
def get_author(title: str) -> str:
    """Look up the author of a book by its exact title."""
    if title not in CATALOG:
        # ToolError -> result with is_error=True; the model reads this message
        raise ToolError(f"No book titled {title!r} in the catalog.")
    return CATALOG[title]


@mcp.resource("catalog://titles")  # a static resource: fixed URI, no placeholders
def titles() -> str:
    """Every title in the catalog, one per line."""
    return "\n".join(sorted(CATALOG))


if __name__ == "__main__":  # guard: hosts and tests import this file
    mcp.run()
```

Run it in the Inspector with `uv run mcp dev server.py`. Expected behaviour:

```text
search_books {"query": "gibson"}  -> ["Neuromancer"]
get_author  {"title": "Dune"}     -> Frank Herbert
get_author  {"title": "Nothing"}  -> error: Error executing tool get_author: No book titled 'Nothing' in the catalog.
read catalog://titles             -> Dune / Neuromancer / The Left Hand of Darkness (one per line)
```

### 2. Structured output, progress and a test

Add a tool with a typed result and progress reporting, then test the server in memory with pytest.

```python
# add to server.py (above the __main__ guard)
from pydantic import BaseModel, Field
from mcp.server.mcpserver import Context


class Stock(BaseModel):
    title: str
    copies: int = Field(description="Copies on the shelf right now.")
    reorder: bool


@mcp.tool()
async def check_stock(titles: list[str], ctx: Context) -> list[Stock]:
    """Check shelf stock for several titles and flag ones to reorder."""
    shelf = {"Dune": 4, "Neuromancer": 0}
    out = []
    for i, t in enumerate(titles, start=1):
        # progress must increase on every call; the client may show a bar
        await ctx.report_progress(i, total=len(titles), message=f"Checked {t}")
        n = shelf.get(t, 0)
        out.append(Stock(title=t, copies=n, reorder=n < 2))
    return out
```

```python
# test_server.py   (uv add --dev pytest)
import pytest
from mcp import Client

from server import mcp


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client():
    async with Client(mcp, raise_exceptions=True) as c:  # in memory, no subprocess
        yield c


@pytest.mark.anyio
async def test_search(client: Client):
    result = await client.call_tool("search_books", {"query": "dune"})
    assert result.structured_content == {"result": ["Dune"]}


@pytest.mark.anyio
async def test_unknown_title_is_tool_error(client: Client):
    result = await client.call_tool("get_author", {"title": "Nothing"})
    assert result.is_error is True  # a result, not an exception


@pytest.mark.anyio
async def test_stock(client: Client):
    result = await client.call_tool("check_stock", {"titles": ["Dune", "Neuromancer"]})
    print(result.structured_content)
```

```bash
uv run pytest -q -s
```

Expected output (order of lines may vary slightly):

```text
{'result': [{'title': 'Dune', 'copies': 4, 'reorder': False}, {'title': 'Neuromancer', 'copies': 0, 'reorder': True}]}
...
3 passed
```

A `list[Stock]` is not a JSON object, so it is wrapped under `result`; a bare `Stock` return would be the object itself. `raise_exceptions=True` makes failures *outside* your tool bodies show their real message in tests.

### 3. The same idea in TypeScript, then serve over HTTP

```bash
mkdir bookshop-ts && cd bookshop-ts
npm init -y && npm pkg set type=module          # the v2 SDK is ES modules only
npm install @modelcontextprotocol/server zod tsx
```

```ts
// src/index.ts
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';

const catalog: Record<string, string> = { Dune: 'Frank Herbert', Neuromancer: 'William Gibson' };

function createServer(): McpServer {
  const server = new McpServer({ name: 'bookshop', version: '1.0.0' });

  server.registerTool(
    'get_author',
    {
      description: 'Look up the author of a book by its exact title',
      inputSchema: z.object({ title: z.string().describe('Exact book title') })
    },
    async ({ title }) => {
      const author = catalog[title];
      if (!author) {
        // isError: true -> the model sees a failure it can react to
        return { content: [{ type: 'text', text: `No book titled ${title}` }], isError: true };
      }
      return { content: [{ type: 'text', text: author }] };
    }
  );
  return server;
}

void serveStdio(createServer);                          // stdin/stdout are the protocol
console.error('bookshop MCP server running on stdio');  // log to stderr, never stdout
```

```bash
npx tsx src/index.ts
npx @modelcontextprotocol/inspector npx tsx src/index.ts   # explore it
```

Expected output of the first command (on stderr, then it waits for a client):

```text
bookshop MCP server running on stdio
```

To share the Python server with a team, serve it over Streamable HTTP and register the URL:

```python
# replace the last line of server.py
if __name__ == "__main__":
    mcp.run(transport="streamable-http", port=3001)  # transport options go to run(), not MCPServer()
```

```bash
uv run python server.py &
claude mcp add --transport http bookshop http://127.0.0.1:3001/mcp
```

Expected output: `Added ...`, and inside Claude Code `/mcp` lists `bookshop` as connected. Before exposing it beyond localhost, add authentication and Host/Origin checks (see [[mcp-advanced]]).

## Pitfalls

- **Writing to stdout on stdio.** Use `logging` (Python) or `console.error` (Node). One stray print breaks the connection.
- **Returning error strings instead of raising.** `return "not found"` arrives with `is_error=False`. Raise `ToolError` in Python or set `isError: true` in TypeScript.
- **Vague names and descriptions.** `do_thing(data: str)` gives the model nothing to reason with. Name the action, describe each argument, say what comes back.
- **Passing transport options to the constructor.** In Python v2, `MCPServer("x", port=3001)` raises `TypeError`; options like `port` and `stateless_http` belong in `run()`.
- **Forgetting the `__main__` guard.** `mcp dev`, `mcp run`, hosts and tests import your file; an unguarded `mcp.run()` would start serving on import.
- **Copying v1 code.** `from mcp.server.fastmcp import FastMCP` and `get_context()` are gone in Python v2; `server.tool()` and `@modelcontextprotocol/sdk/server/mcp.js` are v1 TypeScript. Use the v2 names or the official migration guides.
- **Huge, unpaginated results.** Dumping 10,000 rows into `content` wastes the model's context. Add `limit` and filtering arguments.
- **Relative paths in host config.** Register with absolute paths; hosts start servers from their own working directory.

> **Note:** The model only knows your tool through its name, description and schema. Spend as much care on that metadata as on the handler code, and test both with an in-memory `Client`.

## Revision questions

<details>
<summary>Where does the input schema of a Python MCP tool come from?</summary>

From the function's parameters and type hints (plus `Field` descriptions). The SDK converts them to JSON Schema; parameters typed `Context` are excluded.

</details>

<details>
<summary>Why does a tool returning `int` produce `{"result": 17}` in structured content?</summary>

Structured content must be a JSON object, and an `int` is not one, so the SDK wraps scalars (and lists) under a `result` key. A Pydantic model return type becomes the object directly.

</details>

<details>
<summary>What is the difference between raising ToolError and raising MCPError in a tool?</summary>

`ToolError` produces a normal result with `is_error=True` and your message, which the model can read and act on. `MCPError` fails the whole `tools/call` request with a JSON-RPC error, so there is no result for the model.

</details>

<details>
<summary>What would happen if you registered `server.py` in Claude Code with a relative path?</summary>

The host launches the server from its own working directory, so the relative path usually does not resolve and the server fails to start. `/mcp` would show it as failed; use an absolute path.

</details>

<details>
<summary>Why test with `Client(mcp)` rather than only clicking through the Inspector?</summary>

The in-memory client runs the real protocol path without a subprocess or port, so tests are fast and repeatable in CI. The Inspector is great for exploration but is manual.

</details>

<details>
<summary>Practical: add a prompt `recommend(genre: str)` to the bookshop that asks the model for three book suggestions in that genre.</summary>

```python
@mcp.prompt()
def recommend(genre: str) -> str:
    """Ask for three book recommendations in a genre."""
    return f"Recommend three {genre} books from catalog://titles, one line each with a reason."
```

The returned string becomes a single user message when a client calls `prompts/get`.

</details>

## Related

- [[mcp]]
- [[mcp-advanced]]
- [[tool-use]]
- [[structured-output]]
- [[claude-code-workflows]]
- [[python/testing-pytest]]
