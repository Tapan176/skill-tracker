---
title: "API documentation with OpenAPI"
summary: "Describing HTTP APIs in a machine-readable OpenAPI 3.1 file: structure, schemas, Swagger UI and Redoc, design-first vs code-first, generating clients and servers, versioning strategies and a first look at contract testing."
parent: rest-api-design
order: 30
level: intermediate
tags: [backend, api, openapi, documentation]
updated: 2026-12-08
sources:
  - https://spec.openapis.org/oas/v3.1.1.html
  - https://learn.openapis.org/
  - https://swagger.io/docs/open-source-tools/swagger-ui/
  - https://redocly.com/docs/redoc/
  - https://fastapi.tiangolo.com/tutorial/metadata/
  - https://openapi-generator.tech/docs/usage
---

## TL;DR

The **OpenAPI Specification** (OAS) is a standard, language-neutral way to describe an HTTP API in a YAML or JSON file: paths, parameters, request and response bodies, schemas, auth and errors. From that one file you get interactive docs (Swagger UI, Redoc), generated client SDKs and server stubs, request validation, mocks and contract tests. You can write the file first (**design-first**) or have your framework produce it from code (**code-first**).

## Core idea

### Why a machine-readable description

Prose docs go stale and cannot be checked by tools. An **API description** is a structured file that both humans and programs can read. It becomes the **contract** between the team that builds an API and the teams that call it. **OpenAPI** (formerly the Swagger Specification, donated to the Linux Foundation's OpenAPI Initiative in 2015) is the dominant format for REST-style HTTP APIs. **Swagger** now refers to SmartBear's tooling around it (Swagger UI, Swagger Editor). Versions you will meet: **3.0.x** (2017, still widespread), **3.1.x** (2021, fully aligned with JSON Schema 2020-12; 3.1.1 and 3.1.2 are patch clarifications), and **3.2** (2025, adds items such as streaming and tag improvements). This page uses 3.1, which most current tools support. Related but different specs: **AsyncAPI** for event-driven APIs, and GraphQL and gRPC have their own schemas (see [[graphql-grpc]]).

```mermaid
flowchart LR
  S["openapi.yaml<br/>single source of truth"] --> D["Docs<br/>Swagger UI, Redoc"]
  S --> C["Client SDKs"]
  S --> V["Server stubs and<br/>request validation"]
  S --> M["Mock server"]
  S --> T["Contract tests"]
  S --> L["Linting, diffing"]
```

### Anatomy of an OpenAPI 3.1 document

The top-level fields:

- **`openapi`**: the spec version string, such as `3.1.0`.
- **`info`**: `title`, `version` (the version of *your API*, not of OpenAPI), `description`, `license`.
- **`servers`**: base URLs, for example production and staging.
- **`paths`**: each URL path and the **operations** (HTTP methods) it supports.
- **`components`**: reusable pieces: `schemas`, `parameters`, `responses`, `requestBodies`, `securitySchemes`, `examples`. Reuse is done with `$ref` pointers such as `$ref: '#/components/schemas/Book'`.
- **`security`**: which security schemes apply globally.
- **`tags`**: labels for grouping operations in the docs.
- **`webhooks`** (new in 3.1): requests your API sends out to subscribers, described like paths.

An **operation** has an **`operationId`** (a unique name, which code generators turn into function names, so choose it carefully), `summary`, `tags`, `parameters` (in `path`, `query`, `header` or `cookie`), an optional `requestBody` keyed by media type (`application/json`), and `responses` keyed by status code (`200`, `404`, `default`). Always describe error responses, not only success.

**Schemas** use JSON Schema vocabulary: `type`, `properties`, `required`, `enum`, `format` (`date-time`, `uuid`, `email`), `minimum`, `maxLength`, `pattern`, and composition with `allOf`, `oneOf`, `anyOf`. Differences from 3.0 worth knowing: in 3.1 you write nullable fields as `type: [string, "null"]` (3.0 used `nullable: true`), `exclusiveMinimum` is a number rather than a boolean, `examples` is an array, and a schema may use `const`, `$defs` and siblings next to `$ref`.

### Interactive documentation

- **Swagger UI**: renders the spec as a page where you can expand endpoints and press **Try it out** to send real requests. Frameworks like FastAPI serve it at `/docs` automatically.
- **Redoc**: a clean, three-panel read-only reference, preferred for public docs. **Redocly** also offers lint and bundling tools.
- Others: **Scalar**, **Stoplight Elements**, **RapiDoc**, and API clients like Postman or Bruno that import the spec.

Docs generated from the spec cannot drift from it, but they are only as good as the descriptions and examples you write. A reference should be accompanied by guides: authentication, pagination conventions, rate limits, a "first request" tutorial.

### Design-first vs code-first

| | **Design-first** (contract-first) | **Code-first** |
| --- | --- | --- |
| Workflow | Write `openapi.yaml`, review it, then implement | Write handlers and types; the framework emits the spec |
| Strengths | Teams agree before coding, frontend and mobile can start against mocks, spec is deliberately designed, stable contract | Fast, spec always matches code, little extra file to maintain |
| Weaknesses | Risk of the implementation drifting unless validated | Spec reflects implementation accidents, harder to design thoughtfully, annotations can clutter code |
| Typical tools | Stoplight, Redocly, Swagger Editor, openapi-generator server stubs | FastAPI, NestJS (`@nestjs/swagger`), Spring (springdoc-openapi), ASP.NET Core, tsoa, Hono with zod-openapi |
| Best for | Public APIs, many consumers, cross-team APIs | Internal APIs, small teams, rapid iteration |

Both are valid; the key rule is that **one artifact is the source of truth** and CI enforces that code and spec agree. Many teams do a hybrid: sketch the spec, generate stubs, then let code-first tooling keep it up to date and diff it in CI.

### Generating clients and servers

- **Clients**: tools turn the spec into typed SDKs or types. **OpenAPI Generator** supports dozens of languages (`openapi-generator-cli generate -i openapi.yaml -g typescript-fetch`); **openapi-typescript** generates TypeScript types only (tiny, popular with `openapi-fetch`); **Orval** creates React Query or SWR hooks; **Kiota** (Microsoft) and commercial SDK generators (Speakeasy, Stainless, Fern) produce polished SDKs.
- **Servers**: generators create **stubs** (routes and models with empty handlers) so you only implement logic. Validation middleware (such as `express-openapi-validator`, `connexion` for Python) rejects requests that do not match the spec, giving you free input validation.
- **Mocks**: Prism and Microcks serve fake responses from the examples in the spec, so clients can be built before the backend exists.
- **Linting**: **Spectral** and Redocly CLI check rules (every operation has a description, no unused schemas, consistent naming) and fail CI.

Generated code is a build artifact: generate it in CI or a package release, do not hand-edit it.

### API versioning strategies

APIs change, and consumers cannot always update on your schedule. First prefer **non-breaking** (backward-compatible) changes: add optional fields, new endpoints, new enum values (if clients tolerate unknown values). **Breaking** changes include removing or renaming fields, changing types, tightening validation and changing semantics. When you must break, version.

| Strategy | Example | Pros | Cons |
| --- | --- | --- | --- |
| **URI path** | `/v1/books` | Obvious, easy to route, cache and test in a browser | Version spread across all URLs |
| **Header or media type** | `Accept: application/vnd.example.v2+json` | Clean URLs | Hidden, harder to try by hand |
| **Query parameter** | `/books?version=2` | Easy to add | Messy for caching, easy to omit |
| **Date-based version header** | `Stripe-Version: 2024-06-20` | Fine-grained, each client pins a date | Needs compatibility layers on the server |
| **No versioning, evolve only** | additive changes only | Simplest | Cannot ever remove anything |

Practical guidance: use a **major version** only in the URL or header (`v1`, `v2`), keep minor and patch changes backward compatible and document them in a **changelog**, publish a **deprecation policy**, and signal retirement with the `Deprecation` and `Sunset` HTTP headers (RFC 8594 for `Sunset`) plus the `deprecated: true` flag in the spec. Keep one spec file per major version. Tools such as `oasdiff` compare two specs and flag breaking changes automatically in pull requests. More on URL design is in [[rest-api-design]].

### Contract testing, briefly

A **contract test** checks that provider and consumer still agree on the API's shape, without a full end-to-end environment.

- **Spec-based (provider) testing**: tools like **Schemathesis** and **Dredd** read the OpenAPI file, generate requests (including edge cases) and verify the real server's responses match the declared schemas and status codes.
- **Consumer-driven contracts**: with **Pact**, each consumer records the requests it makes and responses it relies on; the provider verifies them in CI, so a change that would break a real consumer fails before release.
- Run both against a staging or ephemeral instance in CI. See [[testing-backend]] for where this sits in the test pyramid.

## Explained simply

Think of a restaurant menu. The menu is the contract: it lists every dish (endpoint), what you must say to order it (parameters and request body), and what arrives on the plate (response). Because the menu is printed in a standard format, a food-delivery app can read it, a waiter can take orders from it, and a kitchen can check that every order is valid before cooking. If the chef starts serving different dishes without updating the menu, customers are surprised. Design-first means writing the menu before building the kitchen; code-first means the menu is printed automatically from what the kitchen can really cook. Versioning is printing a new menu while the old one stays valid for regulars for a while.

## Example

### 1. A small OpenAPI 3.1 document

Save as `openapi.yaml`:

```yaml
openapi: 3.1.0
info:
  title: Library API
  version: 1.0.0            # version of YOUR API, not of OpenAPI
  description: Manage books.
servers:
  - url: https://api.example.com/v1
paths:
  /books:
    get:
      operationId: listBooks              # becomes a function name in generated clients
      summary: List books
      tags: [books]
      parameters:
        - name: limit
          in: query
          schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
      responses:
        "200":
          description: A page of books
          content:
            application/json:
              schema:
                type: array
                items: { $ref: "#/components/schemas/Book" }
    post:
      operationId: createBook
      summary: Create a book
      tags: [books]
      security: [{ bearerAuth: [] }]
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/NewBook" }
      responses:
        "201":
          description: Created
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Book" }
        "422":
          $ref: "#/components/responses/ValidationError"
  /books/{id}:
    get:
      operationId: getBook
      summary: Get one book
      tags: [books]
      parameters:
        - name: id
          in: path
          required: true                  # path parameters are always required
          schema: { type: string, format: uuid }
      responses:
        "200":
          description: The book
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Book" }
        "404":
          description: Not found
components:
  securitySchemes:
    bearerAuth: { type: http, scheme: bearer, bearerFormat: JWT }
  responses:
    ValidationError:
      description: Request body failed validation
      content:
        application/problem+json:
          schema: { type: object, properties: { title: { type: string }, detail: { type: string } } }
  schemas:
    NewBook:
      type: object
      required: [title]
      properties:
        title: { type: string, minLength: 1 }
        subtitle: { type: [string, "null"] }      # 3.1 way to say "nullable"
    Book:
      allOf:
        - $ref: "#/components/schemas/NewBook"    # reuse NewBook, then add server-set fields
        - type: object
          required: [id]
          properties:
            id: { type: string, format: uuid }
```

Validate and preview it:

```bash
npx @redocly/cli lint openapi.yaml           # checks structure and rules
npx @redocly/cli preview-docs openapi.yaml   # serves Redoc docs locally, usually on http://127.0.0.1:8080
```

Expected output of the lint: a summary like `Woohoo! Your API description is valid.` possibly with a few warnings (for example about a missing license), each with a line number.

### 2. Code-first with FastAPI (spec generated for you)

```python
# main.py   pip install "fastapi[standard]" (FastAPI 0.115 or later, Pydantic v2)
from uuid import UUID, uuid4
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="Library API", version="1.0.0")

class NewBook(BaseModel):
    title: str = Field(min_length=1, examples=["Dune"])   # becomes minLength and an example in the spec
    subtitle: str | None = None                            # becomes type [string, null]

class Book(NewBook):
    id: UUID

books: dict[UUID, Book] = {}

@app.post("/books", response_model=Book, status_code=201, operation_id="createBook", tags=["books"])
def create_book(body: NewBook):                            # body is validated against the schema automatically
    book = Book(id=uuid4(), **body.model_dump())
    books[book.id] = book
    return book

@app.get("/books/{id}", response_model=Book, operation_id="getBook", tags=["books"])
def get_book(id: UUID):                                    # a non-UUID path value yields a 422 error
    if id not in books:
        raise HTTPException(404, "Book not found")
    return books[id]
```

```bash
fastapi dev main.py                              # starts on http://127.0.0.1:8000
curl -s http://127.0.0.1:8000/openapi.json | head -c 200     # the generated OpenAPI document
# open http://127.0.0.1:8000/docs   -> Swagger UI, with "Try it out"
# open http://127.0.0.1:8000/redoc  -> Redoc
```

Expected: JSON beginning `{"openapi":"3.1.0","info":{"title":"Library API","version":"1.0.0"},"paths":{...`. FastAPI emits OpenAPI 3.1 by default.

### 3. Generate a client, detect breaking changes, and test the contract

```bash
# a) typed TypeScript API client types from the spec
npx openapi-typescript openapi.yaml -o src/api-schema.d.ts   # creates TypeScript types for every path and schema

# b) a full client SDK in another language
npx @openapitools/openapi-generator-cli generate \
  -i openapi.yaml -g python -o ./client-python               # -g selects the generator; generated code goes in ./client-python

# c) fail CI on breaking changes versus the main branch (oasdiff, https://github.com/oasdiff/oasdiff)
oasdiff breaking origin-openapi.yaml openapi.yaml --fail-on ERR

# d) property-based contract test against a running server
pip install schemathesis
schemathesis run http://127.0.0.1:8000/openapi.json --checks all
```

Expected: (a) and (b) create files; (c) prints nothing and exits 0 if all changes are compatible, otherwise lists lines like `error [response-property-removed] ... removed the required property 'id'`; (d) prints a report of generated test cases and any response that violated the schema, ending with a passed or failed summary.

Using the generated types in application code:

```ts
import createClient from "openapi-fetch";                 // npm i openapi-fetch
import type { paths } from "./api-schema";                // types generated in step (a)

const client = createClient<paths>({ baseUrl: "https://api.example.com/v1" });
const { data, error } = await client.GET("/books/{id}", {
  params: { path: { id: "3f2b8d1e-0000-4000-8000-000000000000" } },  // typed: wrong shape fails to compile
});
```

## Pitfalls

- **Spec and implementation drifting apart.** A stale spec is worse than none. Validate requests and responses against it in tests, run Schemathesis or similar in CI, and lint and diff the spec on every pull request.
- **Generic or missing `operationId`s.** Generated clients then get ugly names like `getBooksIdGet`. Set short, unique, verb-first IDs such as `listBooks`.
- **Only documenting the happy path.** Describe 400, 401, 403, 404, 409, 422 and 429 responses with a shared error schema (Problem Details, see [[rest-api-design]]); clients need it to handle failures.
- **Duplicating schemas instead of using `components` and `$ref`.** Copy-paste causes inconsistencies and bloated generated code. Define each schema once and reference it.
- **Mixing up 3.0 and 3.1 syntax.** `nullable: true` and boolean `exclusiveMinimum` are 3.0 only; some tools still support only 3.0. Check your generator's supported version.
- **Treating generated clients as hand-editable.** Edits are lost on regeneration. Wrap them instead, or customise generator templates.
- **Exposing the spec or "Try it out" in production unthinkingly.** Public docs can leak internal endpoints and the Try it out button can hit real data. Filter internal operations out and restrict docs where needed (see [[api-security]]).

> **Note:** Adding a new required field to a request body, or removing a field from a response, is a breaking change even though no URL changed. Consumers, not the server, decide what breaks, so use a spec diff tool rather than judgement alone.

## Revision questions

<details>
<summary>What is the relationship between OpenAPI and Swagger?</summary>

OpenAPI is the specification (a standard maintained by the OpenAPI Initiative) for describing HTTP APIs. Swagger was its original name and now refers to SmartBear's tools built around it, such as Swagger UI and Swagger Editor. Many other tools consume OpenAPI too.

</details>

<details>
<summary>Name the main top-level parts of an OpenAPI document and what `components` is for.</summary>

`openapi` (version), `info`, `servers`, `paths`, `components`, `security`, `tags` and `webhooks`. `components` holds reusable definitions such as schemas, parameters, responses and security schemes that other parts reference with `$ref`, avoiding duplication.

</details>

<details>
<summary>Compare design-first and code-first. When would you choose each?</summary>

Design-first writes and reviews the spec before coding, so consumers can start with mocks and the contract is deliberate; it suits public or cross-team APIs. Code-first generates the spec from the implementation, which is quick and stays in sync for internal APIs and small teams. In both, CI should ensure the spec and code agree.

</details>

<details>
<summary>What counts as a breaking change in an API, and how do you version and retire it?</summary>

Removing or renaming fields or endpoints, changing types, adding required inputs or changing meaning. Keep changes additive where possible; for breaking ones, introduce a new major version (URL path or header), keep the old one running for a documented deprecation period, mark it `deprecated: true` and send `Deprecation` and `Sunset` headers. Use a diff tool such as oasdiff to catch accidental breaks.

</details>

<details>
<summary>What can you generate from an OpenAPI file?</summary>

Interactive docs (Swagger UI, Redoc), typed client SDKs and TypeScript types, server stubs and validation middleware, mock servers, lint reports and contract tests.

</details>

<details>
<summary>What is the difference between spec-based testing with Schemathesis and consumer-driven contracts with Pact?</summary>

Schemathesis generates requests from the provider's OpenAPI file and checks that responses match it, so the provider verifies itself against its own published contract. Pact has each consumer record the interactions it actually depends on and the provider verifies those, so only real consumer expectations can fail the build.

</details>

## Related

- [[rest-api-design]] for resources, status codes, pagination and error formats that your spec describes
- [[testing-backend]] for where contract tests fit among unit and integration tests
- [[api-security]] for securing the endpoints and defining security schemes
- [[graphql-grpc]] for alternatives with their own schema languages
- [[http-fundamentals]] for the methods, headers and status codes used in a spec
- [[orm-migrations]] for evolving the data model behind an API version
