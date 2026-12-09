---
title: "Server Actions and mutations in Next.js"
summary: "Server Functions and Server Actions in the Next.js App Router: the use server directive, forms and useActionState, event-handler calls, revalidation and redirects, optimistic UI, and the security checklist for treating every action as a public endpoint."
parent: nextjs-app-router
order: 30
level: advanced
tags: [nextjs, server-actions, forms, security]
updated: 2026-12-09
sources:
  - https://nextjs.org/docs/app/getting-started/mutating-data
  - https://nextjs.org/docs/app/guides/server-actions
  - https://nextjs.org/docs/app/guides/data-security
  - https://react.dev/reference/rsc/server-functions
  - https://react.dev/reference/react/useActionState
---

## TL;DR

A **Server Function** is an async function marked with `"use server"` that runs on the server but can be called from client code like a normal function; when used for a mutation (usually from a form) it is called a **Server Action**. Next.js turns each one into a hidden `POST` endpoint, so you must authenticate, authorise and validate inside every action as if it were a public API. After mutating, call `updateTag`, `revalidateTag`, `revalidatePath` or `refresh`, then optionally `redirect`.

## Explained simply

### The problem, before any jargon

In a normal web app, changing data takes a lot of plumbing. To let a user create a blog post you write a form, a JavaScript function that sends the form to a URL, a server route that receives it, code to show errors, and code to refresh the page afterward. Every piece is boilerplate that has nothing to do with your actual feature.

Next.js offers a shortcut. You write one function that runs on the server, and you let the form call it as if it were a local function. The framework builds the URL, sends the data and refreshes the page for you. That function is called a **Server Action**.

The shortcut hides something important: the function is still reachable over the network, so strangers can call it too. Most of what you need to learn here is how to stay safe while enjoying the convenience.

### The picture to keep in your head

Think of a bank branch.

- Your app is the branch. The form on the page is a paper slip.
- A **Server Function** is a teller window: an `async` function marked with `"use server"` that runs in the back room (the server) but that customers can ask for from the lobby (the browser).
- When that window is used to change something (a **mutation**, meaning create, update or delete), it is called a **Server Action**. Reading data is a different job, done by Server Components.
- Next.js quietly assigns each window a number, the **action ID**. Handing in a slip means sending an HTTP `POST` request that says "window 7, here is the slip".

Where the analogy matters most: you might think "only customers holding my nice slip can use window 7". They are not. Anyone can walk up and say "window 7, here is a slip I wrote myself, with whatever numbers I like". So the teller must check ID, check the account belongs to this person, and check the amount makes sense, every single time. A hidden button or a pretty form is not a lock.

### Step by step: one safe delete, and one attack

Our app has posts. Post `p7` belongs to Alice (user `u1`). Mallory (user `u2`) is signed in too and wants to delete it.

First, the careless version:

```ts
"use server";
export async function deletePost(postId: string) {
  await db.post.delete({ where: { id: postId } });
}
```

1. Alice's page shows a Delete button only on her own posts. Mallory's page does not show one for `p7`.
2. Mallory opens the browser's network tab, copies the request Alice's button would send (the `POST` with the action ID) and replays it with `postId = "p7"`.
3. The server finds the action by its ID and runs it. Nothing in the function asks who is calling. Post `p7` is deleted.

This bug has a name: **IDOR** (insecure direct object reference). One user acts on another user's object just by changing an ID.

Now the safe version:

```ts
"use server";
import { revalidateTag } from "next/cache";

export async function deletePost(postId: string) {
  const user = await getSessionUser();              // who is calling?
  if (!user) throw new Error("Unauthorized");

  const post = await db.post.findUnique({ where: { id: postId } });
  if (!post || post.authorId !== user.id) throw new Error("Forbidden");

  await db.post.delete({ where: { id: postId } });
  revalidateTag("posts", "max");                    // refresh cached lists
}
```

Replaying Mallory's attack against this version:

| Step | What the server checks | Result for Mallory |
| --- | --- | --- |
| 1 | Is there a signed-in session? | Yes, `u2` |
| 2 | Does post `p7` exist? | Yes |
| 3 | Is `p7.authorId` equal to `u2`? | No, it is `u1` |
| 4 | Outcome | `Forbidden`, nothing deleted |

When Alice calls it, step 3 passes, the row is deleted, and `revalidateTag` tells Next.js that cached pages showing posts are out of date.

### How a call actually travels

When you build the app, Next.js replaces your function in the browser bundle with a tiny stub holding the action ID. Using the stub sends a `POST` to the page you are currently on. The server looks up the ID, runs your function, and replies with two things in one round trip: your function's return value and the freshly rendered page. That is why the page updates without you writing a second fetch.

A few facts that follow from this:

- Only `POST` can trigger an action, and Next.js compares the `Origin` header to the host and rejects mismatches. This blocks most **CSRF** (cross-site request forgery: another website tricking your browser into sending a request).
- Calls from one page are sent one at a time. That is fine for writes, and it is why you should not use actions to read data.
- Values captured by an inline action (for example a `userId` from the surrounding component) are encrypted on the way to the browser. If you run several server instances, they must share the same key (`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`), or you will see "Failed to find Server Action" errors.

### Forms, errors and the pending state

The usual way to call an action is the form's `action` prop. The action receives a `FormData` object. Every value in it is a string or file from the user, never trust it as typed data. Parse it with a schema library such as Zod.

To show validation errors and a "Saving..." button, wrap the action with `useActionState`. It gives back three things: the last state your action returned (for example `{ errors }`), a new action function for the form, and a `pending` flag. Your action's first parameter becomes the previous state, so the signature is `(prevState, formData)`.

Return expected problems as data (`{ errors: { title: ["Too short"] } }`). Throw only for unexpected failures. Never return a whole database row: pick the fields the page needs, so password hashes and internal fields never leave the server.

### After the change: telling Next.js what is stale

Next.js caches pages and data. After a successful write, say what changed:

- `updateTag("posts")` expires tagged data immediately, so the author sees their own new post straight away.
- `revalidateTag` and `revalidatePath` mark data or a route as out of date.
- `redirect("/posts/7")` sends the user elsewhere. It works by throwing a special error, so nothing after it runs. Call your revalidation first, and never put `redirect` inside a `try/catch` that swallows errors.

### How you will use this

- Checklist for every action: authenticate, authorise this specific resource, validate input, return safe errors, rate-limit sensitive ones.
- Put the auth check in a shared server-only module (a data access layer) so actions, route handlers and components all go through the same gate.
- Use an action when your own React UI is the caller. If a mobile app or a partner needs the same operation, expose a Route Handler (a plain HTTP endpoint) and let both call the same server function.
- If a mutation "worked" but the page still shows old data, you forgot to revalidate.

## Core idea

### Terminology

- **Server Function**: the React concept. An async function with the `"use server"` directive, callable from the client.
- **Server Action**: a Server Function used as an action, i.e. passed to a form's `action` prop, a button's `formAction`, or wrapped in `startTransition`. Next.js docs use the two terms loosely.
- **Mutation**: any operation that changes data (create, update, delete), as opposed to reading.
- **Progressive enhancement**: a form that works as plain HTML even before JavaScript loads. Forms in Server Components that call Server Actions have this by default; in Client Components submissions are queued until hydration.

Server Components fetch data (reads); Server Actions change data (writes). Do not use Server Actions for reads: they run one at a time (see below) and use `POST`.

### How it works under the hood

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js server
  participant D as Database
  B->>N: POST current page URL with action ID and FormData
  N->>N: Look up action by ID, decrypt bound args
  N->>D: Auth check, validate, write
  D-->>N: Result
  N->>N: updateTag or revalidatePath
  N-->>B: Return value plus updated RSC payload for the page
```

The build step replaces the function on the client with a small reference containing an **action ID**. Calling it sends a `POST` to the page you are on with that ID in a header. Next.js can return both the action's return value and the refreshed UI in a single round trip, so there is no second fetch to update the page. Details worth knowing:

- Action IDs are generated by the build and unused actions are removed from the bundle, but you must never treat an ID as secret: anyone can replay a request they observed.
- Values captured by closure (for example an inline action inside a component that closes over `userId`) are encrypted before being sent to the client, with a per-build key. When you run multiple instances you must set the same key via `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` (base64, 16, 24 or 32 bytes), otherwise you get "Failed to find Server Action" errors.
- Only `POST` can invoke an action. Next.js also compares the `Origin` header with the `Host` (or `X-Forwarded-Host`) and rejects mismatches, which is a CSRF defence. If your app sits behind a proxy with a different host, list trusted origins in `serverActions.allowedOrigins` in `next.config`.
- The request body is limited (1 MB by default); raise it with `serverActions.bodySizeLimit` if you accept uploads.
- The client dispatches actions sequentially, one at a time per page. That is intentional for mutations, but it means actions are the wrong tool for parallel reads.

### Where you can define them

| Location | Allowed? | Notes |
| --- | --- | --- |
| Top of an async function inside a Server Component | Yes | Inline action; closed-over values are encrypted |
| Separate file with `"use server"` at the top | Yes | Every export becomes a Server Function. Only export async functions |
| Inside a Client Component file | No | Import from a `"use server"` file instead |
| Passed as a prop from a Server Component to a Client Component | Yes | Common for reusable client forms |

### Ways to invoke an action

1. **Form `action` prop**: `<form action={createPost}>`. The function receives a `FormData`. Works before hydration.
2. **Button `formAction`**: lets one form have several submit buttons with different actions.
3. **`useActionState`**: wraps an action to keep the last returned state and a `pending` flag; the action receives `(prevState, formData)`.
4. **Event handler**: call it from `onClick` and friends inside a Client Component, ideally within `startTransition`, to get pending state and non-blocking UI.
5. **`useEffect`**: for global triggers such as incrementing a view count on mount; use sparingly.
6. **`useOptimistic`**: show the expected result immediately, then reconcile when the action finishes.
7. **Programmatic form-less call**: a plain `await action(args)` from client code. It works, but then you own validation of the typed arguments (they are still untrusted input).

### After the mutation

Pick the right tool (see [[nextjs-data-caching]] for the details):

| Call | Effect |
| --- | --- |
| `updateTag("posts")` | Immediately expires tagged cache entries; the user reads their own write. Server Actions only |
| `revalidateTag("posts", "max")` | Stale-while-revalidate invalidation by tag |
| `revalidatePath("/posts")` | Invalidates a route's cached data |
| `refresh()` | Refreshes the client router and uncached UI; does not touch tagged data |
| `redirect("/posts")` | Navigates; implemented by throwing, so nothing after it runs. Call revalidation first |
| `cookies().set(...)` | Setting or deleting a cookie re-renders the current page so the UI reflects it |

### Security: an action is a public endpoint

The most important sentence in this topic: **anyone can send a POST that invokes your action with any arguments, whether or not your UI shows the button.** A `proxy.ts` matcher or a hidden button is not protection. Next.js docs state to always verify authentication and authorisation inside every Server Function. Checklist:

1. **Authenticate**: read the session inside the action; throw or return an error if missing.
2. **Authorise**: check the user may act on this specific resource (ownership, role). Without it you have an **IDOR** (insecure direct object reference): user A deletes user B's post by changing an ID.
3. **Validate input**: `FormData` values are `FormDataEntryValue | null` (string or file), never trust them as typed. Parse with a schema library such as Zod.
4. **Return safe errors**: do not leak stack traces or database messages; return `{ ok: false, errors }` for expected failures and throw only for unexpected ones.
5. **Rate-limit and size-limit** sensitive actions (login, password reset, uploads).
6. **Keep secrets server-side**: with `import "server-only"` in data-access modules so they cannot be imported by Client Components.
7. **Do not return whole database rows** to the client; return only what the UI needs (a DTO: data transfer object).
8. **CSRF**: the Origin/Host check covers most cases; for extra safety use `SameSite` cookies and set `allowedOrigins` correctly.

The recommended pattern is a **data access layer (DAL)**: a server-only module where each function performs the auth check itself, so that actions, route handlers and components all go through the same gate.

### Server Actions vs the alternatives

Next.js and React support several ways to change data. Choose by who the caller is.

| Mechanism | What it is | Best for | Drawbacks |
| --- | --- | --- | --- |
| Server Action (Function) | RPC-style `POST` to the page, tightly integrated with forms and caching | First-party UI mutations in a Next.js app | Not a stable public API; sequential; framework-specific |
| Route Handler (`route.ts`) | A plain HTTP endpoint (`GET`, `POST`, ...) | Webhooks, mobile clients, third-party callers, public REST | You write the client fetch, pending state and revalidation yourself |
| Client `fetch` to an external API | Browser calls a separate backend | Existing backend, SPA style | Separate auth and CORS, more boilerplate |
| tRPC or GraphQL mutation | Typed RPC or graph API | Large apps sharing types across clients | Extra layer and tooling |
| Native HTML form `POST` to a route | No JavaScript | Maximum resilience | Full page reload unless enhanced |

## Example

### 1. A form with validation, useActionState and revalidation

```ts
// app/posts/actions.ts
"use server";
import { z } from "zod";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/dal"; // server-only helper

const Schema = z.object({
  title: z.string().min(3).max(120),
  body: z.string().min(1).max(10_000),
});

export type FormState = { errors?: Record<string, string[]>; message?: string };

export async function createPost(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getSessionUser();               // 1. authenticate
  if (!user) return { message: "Please sign in." };

  const parsed = Schema.safeParse({                   // 2. validate untrusted input
    title: formData.get("title"),
    body: formData.get("body"),
  });
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };

  const post = await db.post.create({ data: { ...parsed.data, authorId: user.id } });
  updateTag("posts");                                 // 3. author sees it at once
  redirect(`/posts/${post.id}`);                      // 4. last; it throws
}
```

```tsx
// app/posts/new/form.tsx
"use client";
import { useActionState } from "react";
import { createPost, type FormState } from "../actions";

export function NewPostForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createPost, {});
  return (
    <form action={action}>
      <input name="title" aria-describedby="title-err" />
      <p id="title-err">{state.errors?.title?.join(", ")}</p>
      <textarea name="body" />
      <p>{state.message}</p>
      <button disabled={pending}>{pending ? "Saving..." : "Create"}</button>
    </form>
  );
}
```

Expected behaviour: with a 1-character title the page does not navigate; the error text appears under the input. With valid data and a signed-in user the browser lands on the new post.

### 2. Authorisation on a delete with a bound argument

```ts
"use server";
export async function deletePost(postId: string) {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  const post = await db.post.findUnique({ where: { id: postId } });
  if (!post || post.authorId !== user.id) throw new Error("Forbidden"); // prevent IDOR

  await db.post.delete({ where: { id: postId } });
  revalidateTag("posts", "max");
}
```

```tsx
// Server Component: bind pre-fills an argument; still treat postId as untrusted
<form action={deletePost.bind(null, post.id)}>
  <button>Delete</button>
</form>
```

`bind` arguments are sent from the client (encrypted only for closures, not a substitute for a check), so the ownership test above is what actually protects the row.

### 3. Optimistic like button

```tsx
"use client";
import { useOptimistic, startTransition } from "react";
import { likePost } from "./actions";

export function Like({ postId, likes }: { postId: string; likes: number }) {
  const [optimisticLikes, addLike] = useOptimistic(likes, (n, inc: number) => n + inc);
  return (
    <button
      onClick={() =>
        startTransition(async () => {
          addLike(1);               // show +1 immediately
          await likePost(postId);   // real mutation; UI reconciles when done
        })
      }
    >
      {optimisticLikes} likes
    </button>
  );
}
```

If `likePost` fails, the optimistic value reverts automatically when the transition ends.

## Pitfalls

- Relying on `proxy.ts` (formerly middleware) or on hiding the button for protection. Actions are POSTs to the page route; a matcher change or moving the action can silently remove coverage. Check auth inside the action.
- Trusting `FormData` types or `bind` arguments. Validate every input with a schema and re-check ownership of any ID.
- Putting `"use server"` in a file that also exports non-async values or constants; only async function exports are allowed in such a file.
- Writing `redirect()` or `notFound()` inside `try/catch`: they work by throwing, and a broad catch swallows them. Call them outside the `try` or rethrow.
- Using actions for data reads or expecting parallelism. Calls are dispatched sequentially; fetch in Server Components instead.
- Returning entire ORM objects (password hashes, internal fields) from an action; return a minimal DTO.
- Running several instances without a shared `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, or behind a proxy without `allowedOrigins`, leading to "Failed to find Server Action" or origin-mismatch errors.
- Forgetting to revalidate: the mutation succeeds but the page still shows stale cached data.

> **Note:** Server Actions are an implementation detail of the framework, not a stable public API. If an external client (mobile app, partner) needs to perform the same operation, expose a Route Handler or a real API and have both call the same server-side function.

## Revision questions

<details>
<summary>What is the difference between a Server Function and a Server Action?</summary>

A Server Function is any async function with `"use server"` that the client can call over the network. A Server Action is a Server Function used for mutations as an action, such as passed to `<form action>` or `formAction`, or called inside a transition. The terms are often used interchangeably in Next.js docs.

</details>

<details>
<summary>How does a Server Action execute, and why is it a security concern?</summary>

At build time the client gets a reference with an action ID. Invoking it sends a `POST` to the current route with that ID and the arguments or `FormData`. Next.js runs the function on the server and can return the result plus the updated UI in one round trip. Since it is just an HTTP endpoint, anyone can call it directly with arbitrary input, so each action must authenticate, authorise (ownership/role) and validate by itself.

</details>

<details>
<summary>How do you show validation errors and a pending state with a Server Action?</summary>

Use `useActionState(action, initialState)` in a Client Component. The action takes `(prevState, formData)` and returns a state object such as `{ errors }`; the hook returns `[state, formAction, pending]`. Render `state.errors` near fields and disable the button while `pending`. Because the form uses `action`, it also works before JavaScript loads in Server Components.

</details>

<details>
<summary>What protects Server Actions against CSRF?</summary>

Only `POST` can invoke them, and Next.js compares the `Origin` header to the host (`Host` or `X-Forwarded-Host`), rejecting mismatches. Modern `SameSite` cookie defaults add protection. If you legitimately serve from a different host (reverse proxy, multiple domains), add them to `serverActions.allowedOrigins`.

</details>

<details>
<summary>When would you choose a Route Handler over a Server Action?</summary>

When the caller is not your own React UI: webhooks, mobile apps, third parties, or anything needing a stable URL, custom methods or non-form content negotiation. Also for `GET` endpoints. Server Actions suit first-party form-like mutations that benefit from automatic revalidation and UI refresh.

</details>

<details>
<summary>Why does code after redirect() in an action not run, and what does that imply for caching calls?</summary>

`redirect` throws a framework-handled control-flow exception, so execution stops. Any `updateTag`, `revalidateTag` or `revalidatePath` must come before it. It also means you must not wrap `redirect` in a `try/catch` that swallows the error.

</details>

## Related

- [[nextjs-data-caching]] for the invalidation functions called from actions
- [[react-forms]] for controlled and uncontrolled forms and React Hook Form
- [[react-19-features]] for useActionState, useOptimistic and useFormStatus
- [[react-server-components]] for the server/client boundary actions cross
- [[nextjs-production]] for auth patterns, proxy and multi-instance deployment
- [[backend/web-security-cors-csp]] for CSRF and origin checks in general
- [[backend/api-security]] for authentication and authorisation fundamentals
