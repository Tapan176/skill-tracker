---
title: "Express and Fastify"
summary: "The two most common Node web frameworks: routing, middleware and hooks, request validation, centralised error handling, and how to choose between Express 5 and Fastify 5."
parent: http-module
order: 10
level: intermediate
tags: [backend]
updated: 2026-12-09
sources:
  - https://expressjs.com/en/guide/routing.html
  - https://expressjs.com/en/guide/using-middleware.html
  - https://expressjs.com/en/guide/error-handling.html
  - https://expressjs.com/en/guide/migrating-5.html
  - https://fastify.dev/docs/latest/Reference/Routes/
  - https://fastify.dev/docs/latest/Reference/Hooks/
  - https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/
  - https://fastify.dev/docs/latest/Reference/Plugins/
---

## TL;DR

Express and Fastify are libraries that sit on top of Node's built-in `http` module and take care of the boring parts of a web server: matching URLs to handler functions, parsing JSON bodies, running shared logic before handlers, and turning errors into proper HTTP responses. **Express** is the minimal, older, everywhere-in-tutorials option built around a chain of middleware functions. **Fastify** is newer, faster, and schema-driven: you describe the shape of requests and responses with JSON Schema, and it validates and serialises for you. Both are fine for production; pick Express for familiarity and ecosystem size, Fastify for speed, built-in validation and a stricter plugin structure.

## Explained simply

### The problem, before any jargon

Node comes with a built-in `http` module that can run a web server. It hands you one function call per request and a raw stream of bytes. Everything else is your job: read the URL, split out the path, check whether it is a GET or a POST, collect the body in pieces, parse the JSON, check that the input makes sense, set headers, and turn any crash into a sensible error reply. Write that by hand for twenty endpoints and you get a long, fragile `if/else` chain that repeats the same plumbing everywhere.

A **web framework** is a library that does this plumbing so you only write the part that is specific to your app. **Express** and **Fastify** are the two most common ones for Node. Both sit on top of `node:http`; neither replaces it.

### The picture to keep in your head

Picture a restaurant. Raw `node:http` is a single cook who also greets guests, takes coats, reads orders, checks allergies and washes dishes. A framework hires staff.

- The guest is the **request**. The plate that goes back out is the **response**.
- The guest's order, "the soup at table 12", is a method plus a path such as `GET /users/12`. A **route** is a rule that says which cook handles which kind of order: `app.get('/users/:id', handler)`. The `:id` part is a **route parameter**, a placeholder whose actual value (`12`) arrives as `req.params.id`. Anything after a `?` in the URL is the **query string**, available as `req.query`.
- The cook for that dish is the **handler**: the function with your business logic.
- Staff who deal with every guest on the way in (taking coats, checking reservations, writing names in a book) are **middleware**: shared code that runs before (or around) handlers, such as JSON body parsing, logging and authentication.
- The manager who deals with dropped plates is the **error handler**: one central place that turns any failure into a proper error reply.

The two restaurants are organised differently:

- **Express** is a single corridor. Each middleware is a function `(req, res, next)`. It can serve the guest itself, or call `next()` to send them to the next person. The corridor order is exactly the order you registered things with `app.use(...)`. The manager stands at the very end, and Express recognises the manager because the function takes four parameters: `(err, req, res, next)`.
- **Fastify** has a printed checklist of stages, the **lifecycle**: arrive (`onRequest`), parse the body, validate it, a last check before cooking (`preHandler`), cook (the handler), plate (serialise the response), send. You attach staff to a stage with a **hook**. A strict waiter compares every order against the menu before the kitchen sees it: that menu is a **JSON Schema**, a JSON description of what valid input looks like. Fastify rejects anything that does not match with `400 Bad Request` automatically.

### Step by step: three requests through an Express app

Take an Express 5 app registered in this order: (1) `express.json()` to parse bodies, (2) a logger middleware, (3) `POST /users` and `GET /users/:id` handlers, (4) a "route not found" middleware that replies 404, (5) the error middleware with four parameters.

**Request A: `POST /users` with body `{"name":"Ana","email":"ana@example.com"}`**

1. `express.json()` reads the body and sets `req.body` to the object, then calls `next()`.
2. The logger notes the start time and calls `next()`.
3. The `POST /users` route matches. The handler validates the body, stores the user with id `1`, and calls `res.status(201).json(...)`.
4. The response is sent, so nothing further runs. The log shows `POST /users 201`.

**Request B: `POST /users` with body `{"name":"","email":"x"}`**

1. and 2. are the same as above.
3. The handler's validation fails and it throws an error carrying status 400.
4. Express 5 catches the throw (even from an `async` handler) and skips straight to the error middleware.
5. The error middleware reads the status and replies `400` with `{"error": ...}`.

**Request C: `GET /nope`**

1. and 2. are the same.
3. No route matches, so the request walks past the handlers.
4. The "route not found" middleware replies `404`.

| Request | Body parser | Logger | Matching handler | 404 middleware | Error middleware | Status |
| --- | --- | --- | --- | --- | --- | --- |
| A | ran | ran | sent reply | skipped | skipped | 201 |
| B | ran | ran | threw | skipped | sent reply | 400 |
| C | ran | ran | none | sent reply | skipped | 404 |

Now imagine you had registered `express.json()` *after* the routes. In request A, the handler would run before the parser, `req.body` would be `undefined`, and validation would fail. In Express, order is behaviour.

### What Fastify adds out of the box

- **Validation from schemas.** Attach a schema to a route's `body`, `params` or `querystring`, and bad input never reaches your handler.
- **Response schemas.** Describe what a reply should contain and Fastify uses a pre-built, faster converter to JSON that also **drops any field not listed**. If a user record contains a password hash and the schema does not mention it, it is never sent.
- **Plugins with walls.** Routes and hooks are grouped with `app.register(plugin)`. Each plugin is its own dining room: a hook added inside it applies only there (this is **encapsulation**). The `fastify-plugin` helper removes the wall when something, such as a database connection, should be shared everywhere.
- **Return to reply.** A Fastify handler can just `return` an object; Fastify sends it as JSON.
- **A built-in logger** (Pino) when you pass `logger: true`.

Express leaves validation and logging to libraries you choose, such as Zod for validation.

### Choosing between them

- Pick **Express** for the gentlest learning curve, the largest pool of tutorials and middleware, and maximum familiarity in a team.
- Pick **Fastify** for higher raw speed, validation and safe serialisation by default, and a stricter structure.

In most apps the database is the bottleneck, not the framework, so the one your team will use well is usually the right one. Both current major versions (Express 5 from October 2024, Fastify 5 from September 2024, which needs Node 20 or newer) are fine for production.

### How to spot it

- `app.use(...)` and functions with `(req, res, next)`: Express middleware. Read them top to bottom; that is the order they run.
- A function with four parameters `(err, req, res, next)`: the Express error handler. Drop the unused `next` and it stops being one.
- `schema: { body: ..., response: ... }` on a route, `addHook('onRequest', ...)` and `app.register(...)`: Fastify.
- `req.body` is `undefined` in Express: the body parser is missing or registered too late.
- Old tutorials with `app.get('*', ...)` or async wrapper packages: written for Express 4. Express 5 needs named wildcards such as `/files/*filepath` and catches async errors on its own.
- "Headers already sent" or "reply already sent": the code tried to answer the same request twice.

## Core idea

### What a framework adds on top of `node:http`

With only `node:http` (see [[http-module]]) you get one callback per request and a raw stream of bytes. You must read the URL, split the path, compare the method, collect the body chunks, parse JSON, set headers and catch errors yourself. A **web framework** is a library that does this plumbing so you write only the business logic.

The four jobs every framework does:

| Job | Meaning | Express 5 | Fastify 5 |
| --- | --- | --- | --- |
| **Routing** | Map method + path to a handler | `app.get('/users/:id', fn)` | `app.get('/users/:id', opts, fn)` |
| **Middleware / hooks** | Shared code that runs around handlers | `app.use(fn)` chain | Lifecycle **hooks** like `onRequest`, `preHandler` |
| **Validation** | Reject bad input early | Not built in (use Zod, Joi, express-validator) | Built in via JSON Schema (Ajv) |
| **Error handling** | Turn exceptions into HTTP responses | 4-argument error middleware | `setErrorHandler` |

A **route** is the pair of an HTTP method (GET, POST...) and a path pattern. A **route parameter** is a named placeholder in the path such as `:id`; the actual value is exposed as `req.params.id` (Express) or `request.params.id` (Fastify). A **query string** is the part after `?`, available as `req.query`.

### Express: everything is middleware

A **middleware** in Express is a function `(req, res, next)`. It can read or change the request, send a response, or call `next()` to pass control to the next function in the chain. Route handlers are just middleware that usually end the chain by sending a response. The order you register them in is the order they run.

```mermaid
flowchart LR
  A["Incoming request"] --> B["express.json()"]
  B --> C["logger"]
  C --> D{"route matches?"}
  D -->|yes| E["handler"]
  D -->|no| F["404 middleware"]
  E -->|"throws or next(err)"| G["error middleware (err, req, res, next)"]
  E --> H["res.json()"]
  G --> H2["error response"]
```

Key points about **Express 5** (released October 2024, the default `npm install express` since early 2025):

- **Async errors are caught.** If an `async` handler throws or returns a rejected promise, Express 5 forwards the error to your error middleware automatically. In Express 4 you had to wrap handlers or call `next(err)` yourself, otherwise the request hung.
- Path syntax got stricter (it uses a newer `path-to-regexp`): a bare `*` wildcard must now be named, e.g. `/files/*filepath`, and optional parts use braces, e.g. `/users{/:id}`.
- `req.body` is `undefined` unless a body parser such as `express.json()` ran.
- An **error-handling middleware** is recognised by having exactly four parameters `(err, req, res, next)` and must be registered after the routes.

### Fastify: a request lifecycle with hooks and schemas

Fastify replaces the single middleware chain with a defined **lifecycle**: a fixed sequence of stages, each of which you can tap into with a **hook**. The common ones are `onRequest` (very early, good for auth), `preValidation`, `preHandler` (after the body is parsed and validated), `onSend` (just before the response leaves) and `onResponse` (after it is sent, good for metrics).

```mermaid
sequenceDiagram
  participant C as Client
  participant F as Fastify
  participant H as Handler
  C->>F: POST /users
  F->>F: onRequest hooks
  F->>F: parse JSON body
  F->>F: validate body against schema
  F->>F: preHandler hooks
  F->>H: handler(request, reply)
  H-->>F: return object
  F->>F: serialize with response schema
  F-->>C: 201 JSON
```

Three Fastify ideas worth naming:

- **JSON Schema validation.** A **JSON Schema** is a JSON document that describes what valid data looks like (types, required fields, string formats). You attach one to a route's `body`, `params`, `querystring` or `headers`; Fastify compiles it with the Ajv library and replies `400` automatically when input does not match.
- **Response serialisation.** If you give a `response` schema, Fastify uses a pre-compiled serialiser (fast-json-stringify) that is quicker than `JSON.stringify` and, importantly, **drops any field not in the schema**. That protects you from accidentally leaking, say, a password hash.
- **Plugins and encapsulation.** Everything in Fastify (routes, decorators, hooks) is registered through `app.register(plugin)`. Each plugin gets its own **encapsulated context**: hooks and decorators added inside a plugin apply only to that plugin and its children, not to siblings. The helper `fastify-plugin` opts out of this when you want something shared app-wide (like a database connection).

Fastify handlers can simply `return` a value (or a promise of one); Fastify sends it as the response. Fastify 5 (September 2024) requires Node 20 or newer.

### Error handling compared

| Situation | Express 5 | Fastify 5 |
| --- | --- | --- |
| Sync throw in handler | Goes to error middleware | Goes to `setErrorHandler` |
| Async rejection | Goes to error middleware (new in v5) | Goes to `setErrorHandler` |
| Validation failure | You decide (no built-in) | Automatic `400` with details |
| Unknown route | Add a final `app.use((req,res)=>res.status(404)...)` | Built-in 404, customisable with `setNotFoundHandler` |
| Set status on error | `res.status(500).json(...)` in error middleware | `err.statusCode` is respected automatically |

### Choosing between them

| Consideration | Express | Fastify |
| --- | --- | --- |
| Learning curve | Very gentle, tiny API | A bit more to learn (plugins, schemas, hooks) |
| Ecosystem | Huge; most tutorials and middleware target it | Large official plugin set (`@fastify/cors`, `@fastify/helmet`, ...) |
| Raw throughput | Good enough for most apps | Noticeably higher in benchmarks, lower overhead per request |
| Validation | Bring your own | Built in |
| TypeScript | Types via `@types/express` | Types shipped in the package, type providers for schemas |
| Logging | Bring your own | Pino logger built in (`logger: true`) |

A practical rule: most apps are limited by the database, not the framework, so pick the one your team will use well. If you are starting fresh and like structure and validation by default, Fastify is a strong choice; if you need maximum familiarity or a specific Express middleware, use Express. Larger structured frameworks such as [[nestjs]] run on top of either one.

## Example

All three examples use ES modules (`"type": "module"` in `package.json`) and Node 22 or newer.

### 1. Simple: the same tiny API in both frameworks

```bash
npm install express fastify
```

```js
// express-hello.mjs
import express from 'express';

const app = express();
app.use(express.json()); // parse JSON bodies into req.body

app.get('/hello/:name', (req, res) => {
  // req.params comes from the :name placeholder, req.query from ?shout=1
  const text = `Hello, ${req.params.name}`;
  res.json({ message: req.query.shout ? text.toUpperCase() : text });
});

app.listen(3000, () => console.log('Express on http://localhost:3000'));
```

```js
// fastify-hello.mjs
import Fastify from 'fastify';

const app = Fastify({ logger: false });

app.get('/hello/:name', async (request) => {
  const text = `Hello, ${request.params.name}`;
  // returning an object sends it as JSON with status 200
  return { message: request.query.shout ? text.toUpperCase() : text };
});

await app.listen({ port: 3001 });
console.log('Fastify on http://localhost:3001');
```

```bash
curl "http://localhost:3000/hello/tapan?shout=1"
curl "http://localhost:3001/hello/tapan"
```

Expected output:

```text
{"message":"HELLO, TAPAN"}
{"message":"Hello, tapan"}
```

### 2. Typical: middleware, validation and errors in Express 5

Here we add a request logger, validate input with Zod (a popular schema library), and centralise errors.

```bash
npm install express zod
```

```js
// express-users.mjs
import express from 'express';
import { z } from 'zod';

const app = express();
app.use(express.json());

// A middleware: runs for every request, then calls next()
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => console.log(`${req.method} ${req.url} ${res.statusCode} ${Date.now() - start}ms`));
  next();
});

const users = new Map();
const NewUser = z.object({ name: z.string().min(1), email: z.string().email() });

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

app.post('/users', async (req, res) => {
  const parsed = NewUser.safeParse(req.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
  const id = String(users.size + 1);
  users.set(id, { id, ...parsed.data });
  res.status(201).json(users.get(id));
});

app.get('/users/:id', async (req, res) => {
  const user = users.get(req.params.id);
  if (!user) throw new HttpError(404, 'User not found'); // Express 5 catches this async throw
  res.json(user);
});

// 404 for anything not matched above
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// Error middleware: four parameters, registered last
app.use((err, req, res, next) => {
  const status = err.status ?? 500;
  res.status(status).json({ error: status === 500 ? 'Internal error' : err.message });
});

app.listen(3000);
```

```bash
curl -s -X POST localhost:3000/users -H 'content-type: application/json' -d '{"name":"Ana","email":"ana@example.com"}'
curl -s -X POST localhost:3000/users -H 'content-type: application/json' -d '{"name":"","email":"x"}'
curl -s localhost:3000/users/99
```

Expected output (client side, then server log):

```text
{"id":"1","name":"Ana","email":"ana@example.com"}
{"error":"Too small: expected string to have >=1 characters"}
{"error":"User not found"}

POST /users 201 4ms
POST /users 400 1ms
GET /users/99 404 0ms
```

The exact Zod message text varies by Zod version; the status codes are what matter.

### 3. Real-world: the same API in Fastify with schemas, a plugin and hooks

```js
// fastify-users.mjs
import Fastify from 'fastify';

const app = Fastify({ logger: { level: 'info' } }); // Pino JSON logs

// A plugin groups related routes; its hooks only apply inside it
async function usersPlugin(app) {
  const users = new Map();

  // Runs before every route in this plugin (e.g. auth)
  app.addHook('onRequest', async (request, reply) => {
    if (request.headers['x-api-key'] !== 'dev-key') {
      return reply.code(401).send({ error: 'Missing or bad API key' });
    }
  });

  const userSchema = {
    type: 'object',
    properties: { id: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' } },
  };

  app.post('/users', {
    schema: {
      body: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', minLength: 1 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8 },
        },
        additionalProperties: false, // reject unknown fields
      },
      response: { 201: userSchema }, // password is not listed, so it is never sent
    },
  }, async (request, reply) => {
    const id = String(users.size + 1);
    users.set(id, { id, ...request.body });
    reply.code(201);
    return users.get(id); // contains password, but the serializer strips it
  });

  app.get('/users/:id', {
    schema: { params: { type: 'object', properties: { id: { type: 'string', pattern: '^[0-9]+$' } } } },
  }, async (request) => {
    const user = users.get(request.params.id);
    if (!user) {
      const err = new Error('User not found');
      err.statusCode = 404; // Fastify uses statusCode for the reply
      throw err;
    }
    return user;
  });
}

app.register(usersPlugin, { prefix: '/api' });

app.setErrorHandler((err, request, reply) => {
  request.log.warn({ err }, 'request failed');
  reply.code(err.statusCode ?? 500).send({ error: err.statusCode ? err.message : 'Internal error' });
});

await app.listen({ port: 3001 });
```

```bash
H='-H content-type:application/json -H x-api-key:dev-key'
curl -s -X POST localhost:3001/api/users $H -d '{"name":"Ana","email":"ana@example.com","password":"s3cretpass"}'
curl -s -X POST localhost:3001/api/users $H -d '{"name":"Ana","email":"nope","password":"short"}'
curl -s localhost:3001/api/users/1
```

Expected output:

```text
{"id":"1","name":"Ana","email":"ana@example.com"}
{"error":"body/email must match format \"email\""}
{"error":"Missing or bad API key"}
```

Note how the first response has no `password`, the second request never reaches your handler, and the third is rejected by the plugin's hook because the API key header is missing.

## Pitfalls

- **Registering middleware in the wrong order (Express).** `express.json()` registered after your routes means `req.body` is `undefined` inside them. Register parsers, CORS and security headers first, routes next, then the 404 handler, then the error handler last.
- **Error middleware with three parameters.** Express detects error handlers by `fn.length === 4`. If you drop the unused `next`, Express treats it as normal middleware and your errors are never handled there. Keep all four parameters even if you do not use `next`.
- **Assuming Express 4 tutorials still apply.** Many examples online use `app.get('*', ...)`, `req.param()` or wrap async handlers in `express-async-handler`. In Express 5 bare `*` throws at startup, `req.param()` is gone, and async wrappers are unnecessary. Check the migration guide when copying old code.
- **Sending two responses.** Calling `res.json()` and then `next()` (or returning a value from a Fastify handler after calling `reply.send()`) causes "headers already sent" or "reply already sent" errors. In Fastify, either `return` the value or call `reply.send`, not both.
- **Forgetting `fastify-plugin` for shared things.** A decorator such as `app.decorate('db', pool)` registered inside a normal plugin is invisible to sibling plugins because of encapsulation. Wrap that plugin with `fastify-plugin` when you want it global.
- **No response schema in Fastify.** Without one you lose the speed of the compiled serialiser and the field-stripping safety net. Define response schemas for anything returning user records.
- **Leaking error details.** Sending `err.message` or stack traces for unexpected 500 errors can expose internals. Only show the message for errors you created deliberately (with a status); log the rest.
- **Blocking the event loop inside a handler.** A framework cannot save you from a synchronous `bcrypt.hashSync` or a big `JSON.parse` in a handler; every other request waits. See [[performance-node]] and [[worker-threads-cluster]].

> **Note:** In both frameworks, the safest structure is: parse and validate input at the edge, keep handlers thin, throw errors with a status code, and let one central error handler decide what the client sees.

## Revision questions

<details>
<summary>What is middleware in Express, and how does control move from one middleware to the next?</summary>

A middleware is a function `(req, res, next)` registered with `app.use` or on a route. It can modify the request or response, end the request by sending a response, or call `next()` to hand control to the next registered function. Calling `next(err)` skips ordinary middleware and jumps to error-handling middleware.

</details>

<details>
<summary>Why did many Express 4 apps hang when an async handler threw, and what changed in Express 5?</summary>

Express 4 did not look at the promise returned by a handler, so a rejection was never passed to `next`, no response was sent, and the client waited until timeout. Express 5 detects returned promises and forwards rejections to the error middleware automatically.

</details>

<details>
<summary>What two benefits does a Fastify response schema give you?</summary>

Speed, because Fastify compiles a dedicated serialiser that is faster than `JSON.stringify`, and safety, because only properties listed in the schema are sent, so extra fields like password hashes are dropped.

</details>

<details>
<summary>What would happen if you declared a decorator inside a Fastify plugin and tried to use it in a sibling plugin?</summary>

It would be undefined in the sibling, because each plugin has an encapsulated context and only its children inherit what it registers. Wrap the declaring plugin with `fastify-plugin` to share it.

</details>

<details>
<summary>Which Fastify hook would you use for authentication, and why that one?</summary>

`onRequest`, because it runs first, before the body is parsed and validated. Rejecting unauthenticated requests there avoids wasting work on parsing bodies from callers you will refuse anyway. Use `preHandler` instead if your auth check needs the parsed body.

</details>

<details>
<summary>Practical: add a `DELETE /users/:id` route to the Express example that returns 204 on success and 404 if the user does not exist.</summary>

```js
app.delete('/users/:id', async (req, res) => {
  if (!users.delete(req.params.id)) throw new HttpError(404, 'User not found');
  res.status(204).end(); // 204 has no body
});
```

Register it before the 404 and error middleware.

</details>

## Related

- [[http-module]]
- [[nestjs]]
- [[testing-node]]
- [[security-node]]
- [[backend/rest-api-design]]
- [[backend/http-fundamentals]]
