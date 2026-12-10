---
title: "NestJS"
summary: "An opinionated TypeScript framework on top of Express or Fastify: modules, controllers, providers, dependency injection, pipes, guards and interceptors, and when that structure is worth it."
parent: http-module
order: 20
level: advanced
tags: [backend]
updated: 2026-12-09
sources:
  - https://docs.nestjs.com/first-steps
  - https://docs.nestjs.com/modules
  - https://docs.nestjs.com/providers
  - https://docs.nestjs.com/fundamentals/custom-providers
  - https://docs.nestjs.com/faq/request-lifecycle
  - https://docs.nestjs.com/pipes
  - https://docs.nestjs.com/guards
  - https://docs.nestjs.com/fundamentals/testing
---

## TL;DR

**NestJS** is a framework for building server-side Node applications in TypeScript with a fixed, Angular-inspired structure. You split the app into **modules**; each module has **controllers** (which handle HTTP routes) and **providers** (services that hold business logic). Nest creates and wires these objects for you through **dependency injection**, so classes ask for what they need in their constructor instead of building it. Under the hood it still runs on Express (default) or Fastify. Use it for medium to large teams and codebases where consistency matters more than minimalism.

## Explained simply

### The problem, before any jargon

Small Node servers written with Express or Fastify are easy: a file of routes, each one a function. Trouble starts when the server grows to hundreds of routes and several developers. Where does the database code go? How does the billing code get hold of the user code without creating its own copy? How do you test the order logic without a real database? Every team answers these differently, so every codebase looks different, and joining a new one means learning its home-grown rules.

**NestJS** is a framework that answers those questions for you. It runs on top of Express (by default) or Fastify, but adds a fixed structure written in TypeScript: every feature lives in the same kind of box, every class gets its helpers handed to it in the same way, and every request passes through the same checkpoints in the same order. You give up some freedom and gain consistency and easy testing.

### The picture to keep in your head

Think of a large office building.

- Each **department** (users, orders, billing) is a **module**. It groups the staff for one feature and decides which of its staff other departments may borrow (its **exports**). Another department must formally **import** a department to borrow from it.
- Each department's **reception desk** is a **controller**. It receives visitors (HTTP requests) at a certain address, like `/users`, reads what they want, and hands the work to a specialist. It does not do the real work itself.
- The **specialists** are **providers**, most often called **services**. They do the real work: create a user, compute an invoice.
- Nobody hires their own assistant. The building's **HR office** does it. A specialist writes on a form "I need a users service" (by listing it in the class's **constructor**, the function that sets up a new object), and HR delivers one. This is **dependency injection** (**DI**), and HR is the **IoC container** (Inversion of Control: the framework builds objects, not your code). By default HR makes exactly one of each specialist and shares it (a **singleton**).
- During a fire drill (a **test**), HR can deliver a toy version instead of the real specialist, and nobody's code changes.
- At the door, **security guards** check badges (**guards**: may this request go on?). A **form checker** rejects or fixes badly filled forms (**pipes**: validate and convert inputs). A **complaints desk** turns any accident into a polite letter (**exception filters**: turn errors into HTTP responses). An assistant who times every meeting is an **interceptor** (code that runs before and after the handler).

Labels on doors and desks are written with **decorators**: the `@Something()` lines above a class or method, such as `@Controller('users')` or `@Get(':id')`. They attach information Nest reads at startup.

### Step by step: three requests to a users module

A `UsersModule` has a `UsersController` at `/users` and a `UsersService` that keeps users in memory. A global `ValidationPipe` is switched on. The incoming data shape is described by a **DTO** (Data Transfer Object), a small class `CreateUserDto` whose fields carry rules: `name` must be a non-empty string, `email` must look like an email.

**At startup:**

1. Nest reads `AppModule`, sees it imports `UsersModule`, and reads that module's list of controllers and providers.
2. It sees that `UsersController`'s constructor asks for a `UsersService`. It creates one `UsersService`, then creates the controller and hands the service in.

**Request 1:** `POST /users` with body `{"name":"Ana","email":"ana@example.com"}`

1. No guard is on this route, so it passes.
2. The `ValidationPipe` turns the body into a `CreateUserDto` and checks the rules. Both pass.
3. The controller's `create` method calls `this.users.create(dto)`.
4. The service stores `{ id: 1, name: "Ana", email: "ana@example.com" }` and returns it.
5. Nest turns the object into JSON with status **201** (the default for POST).

**Request 2:** same, but `"email":"bad"`

1. The pipe's check fails on `email`. The handler never runs.
2. The pipe throws an error. The built-in exception filter turns it into **400 Bad Request** with the message `email must be an email`.

**Request 3:** `GET /users/9`

1. The route `@Get(':id')` uses `ParseIntPipe`, which converts the text `"9"` into the number 9. (For `/users/abc` it would stop here with a 400.)
2. The service finds no user 9 and throws `NotFoundException`.
3. The exception filter turns that into **404** with `User 9 not found`.

| Request | Stops at | Status |
| --- | --- | --- |
| Valid POST | reaches the service | 201 |
| POST with bad email | validation pipe | 400 |
| GET /users/abc | `ParseIntPipe` | 400 |
| GET /users/9 | service throws | 404 |

### The checkpoint order

Every request travels the same path: **middleware** (plain Express-style functions, like logging), then **guards**, then the "before" half of **interceptors**, then **pipes**, then your **handler** (which calls services), then the "after" half of interceptors. If anything throws along the way, **exception filters** build the response. Knowing this order tells you where code belongs: login checks in a guard, input rules in a pipe, timing and response reshaping in an interceptor.

### Why the injection matters for tests

Because the controller never creates its own service, a test can build a tiny module and say "when someone asks for `UsersService`, give them this fake object" (`{ provide: UsersService, useValue: fake }`). The controller is tested alone, with no database. The same mechanism lets you register plain values (an API key, a config object) under a name and inject them anywhere.

### When it fits

Nest pays off for teams and long-lived codebases. For a 50-line webhook receiver or a single serverless function, its modules and decorators are overhead, and plain Fastify is lighter.

### How to spot it

- Files named `*.module.ts`, `*.controller.ts`, `*.service.ts`, and lots of `@` decorators: a Nest app.
- Error "Nest can't resolve dependencies of X": a provider is used outside its module without being exported, or its module is not imported.
- Invalid data reaches your service: no `ValidationPipe` is applied.
- Business logic inside controllers: move it to a service so queue workers and other entry points can reuse it.
- Injection fails with `import type`: Nest needs the real import at runtime to read the class.

## Core idea

### The problem Nest solves

Express and Fastify (see [[express-fastify]]) tell you nothing about how to organise a big codebase. Two teams will invent two different folder layouts, two ways to share a database connection, and two ways to test. NestJS is **opinionated**: it decides the architecture for you. That trades some freedom for consistency, built-in testability, and a large set of official integrations (config, TypeORM/Prisma, GraphQL, WebSockets, microservices, queues).

Nest relies on two TypeScript features:

- **Decorators**: functions written as `@Something()` above a class, method or parameter that attach metadata to it. `@Controller('users')` marks a class as a controller for the `/users` path.
- **Metadata reflection**: with `emitDecoratorMetadata` on in `tsconfig.json`, the TypeScript compiler records the types of constructor parameters, so Nest can tell that `constructor(private users: UsersService)` needs a `UsersService`. (Nest uses the older "experimental" decorators, so `experimentalDecorators: true` is required.)

The current major version is **NestJS 11** (released January 2025), which uses Express 5 by default and requires Node 20 or newer.

### The building blocks

| Piece | Decorator | Job |
| --- | --- | --- |
| **Module** | `@Module({...})` | A box that groups related controllers and providers, and declares what it imports from and exports to other modules |
| **Controller** | `@Controller('path')` | Receives requests, reads params and body, calls services, returns the result |
| **Provider** | `@Injectable()` | Any class Nest can create and inject: services, repositories, helpers |
| **Pipe** | `@UsePipes`, `ValidationPipe` | Transforms or validates input before the handler runs |
| **Guard** | `@UseGuards` | Decides whether a request may proceed (authentication, roles) |
| **Interceptor** | `@UseInterceptors` | Wraps the handler: timing, caching, reshaping responses |
| **Exception filter** | `@Catch` | Turns thrown exceptions into HTTP responses |

```mermaid
classDiagram
  class AppModule {
    imports UsersModule
  }
  class UsersModule {
    controllers UsersController
    providers UsersService
    exports UsersService
  }
  class UsersController {
    +findOne(id)
    +create(dto)
  }
  class UsersService {
    +findOne(id)
    +create(dto)
  }
  class UsersRepository {
    +save(user)
  }
  AppModule --> UsersModule : imports
  UsersModule *-- UsersController
  UsersModule *-- UsersService
  UsersController --> UsersService : injected
  UsersService --> UsersRepository : injected
```

### Dependency injection and the IoC container

**Dependency injection (DI)** means a class receives the objects it depends on from outside rather than creating them with `new`. The thing that creates and hands out those objects is the **IoC container** (Inversion of Control container): you invert control by letting the framework, not your code, build the object graph.

When the app starts, Nest:

1. Reads each module's metadata to learn which providers exist.
2. Looks at each provider's constructor parameter types.
3. Creates providers in dependency order, by default **once per application** (the **singleton scope**), and caches them.
4. Injects the same instance wherever it is requested.

Why bother? Because in a test you can tell the container "when someone asks for `UsersRepository`, give them this fake", and none of the production code changes. Swapping implementations becomes configuration instead of editing classes.

A provider is registered with a **token** (usually the class itself). Custom providers let you control what the token resolves to:

| Form | Example | Use |
| --- | --- | --- |
| Class | `providers: [UsersService]` | Normal case |
| `useValue` | `{ provide: 'CONFIG', useValue: { port: 3000 } }` | Constants, test fakes |
| `useClass` | `{ provide: Mailer, useClass: SmtpMailer }` | Swap implementation |
| `useFactory` | `{ provide: 'DB', useFactory: async () => connect(), inject: [...] }` | Async or computed setup |

Providers are **private to their module** unless listed in `exports`. Another module must `import` the exporting module to use them. This is how Nest enforces boundaries.

### The request lifecycle

Every request passes through layers in a fixed order. Knowing this order tells you where to put each kind of logic.

```mermaid
flowchart LR
  A["Request"] --> B["Middleware"]
  B --> C["Guards"]
  C --> D["Interceptors (before)"]
  D --> E["Pipes"]
  E --> F["Controller handler"]
  F --> G["Service"]
  G --> F
  F --> H["Interceptors (after)"]
  H --> I["Response"]
  C -.->|"throws"| X["Exception filters"]
  E -.->|"throws"| X
  F -.->|"throws"| X
  X --> I
```

- **Middleware** is plain Express/Fastify-style middleware (logging, CORS).
- **Guards** return `true` or `false` (or throw) to allow or block, for example "is there a valid JWT?".
- **Interceptors** run code before and after the handler, using RxJS observables to wrap the result.
- **Pipes** validate and transform arguments, for example turning the string `"42"` into the number `42` with `ParseIntPipe`.
- **Exception filters** catch anything thrown and build the response. Nest's built-in filter turns `HttpException` subclasses such as `NotFoundException` into the right status code and JSON body.

### DTOs and validation

A **DTO** (Data Transfer Object) is a class that describes the shape of data coming in or going out. Combined with the `class-validator` and `class-transformer` packages and Nest's `ValidationPipe`, decorators on the DTO's properties become runtime validation rules. This is Nest's equivalent of Fastify's JSON Schema.

### When Nest fits, and when it does not

| Good fit | Poor fit |
| --- | --- |
| Several developers or teams on one backend | A tiny service or a single serverless function |
| Long-lived codebase that must stay consistent | Prototypes where speed of first version matters most |
| You want built-in patterns for testing, config, queues, GraphQL, microservices | You dislike decorators, classes or heavy abstractions |
| Team already knows Angular or Spring-style DI | You need the smallest possible cold start or bundle |

## Example

These examples use the Nest CLI and TypeScript. Node 20 or newer is required.

### 1. Simple: a generated project and one route

```bash
npx @nestjs/cli new hello-nest --package-manager npm
cd hello-nest
npm run start:dev   # watches files and restarts on change
```

The generator creates `src/main.ts`, `src/app.module.ts`, `src/app.controller.ts` and `src/app.service.ts`. Replace the controller with:

```ts
// src/app.controller.ts
import { Controller, Get, Param } from '@nestjs/common';
import { AppService } from './app.service';

@Controller() // no prefix: routes start at /
export class AppController {
  // Nest sees the AppService type and injects the singleton instance
  constructor(private readonly appService: AppService) {}

  @Get('hello/:name')
  hello(@Param('name') name: string) {
    return { message: this.appService.greet(name) }; // objects become JSON
  }
}
```

```ts
// src/app.service.ts
import { Injectable } from '@nestjs/common';

@Injectable() // marks the class as a provider Nest can create
export class AppService {
  greet(name: string) {
    return `Hello, ${name}`;
  }
}
```

```bash
curl localhost:3000/hello/tapan
```

Expected output:

```text
{"message":"Hello, tapan"}
```

### 2. Typical: a feature module with DTO validation and exceptions

```bash
npm install class-validator class-transformer
npx nest generate module users      # creates users.module.ts and adds it to AppModule imports
npx nest generate controller users --no-spec
npx nest generate service users --no-spec
```

```ts
// src/users/create-user.dto.ts
import { IsEmail, IsString, MinLength } from 'class-validator';

export class CreateUserDto {
  @IsString() @MinLength(1) name!: string;
  @IsEmail() email!: string;
}
```

```ts
// src/users/users.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateUserDto } from './create-user.dto';

@Injectable()
export class UsersService {
  private users = new Map<number, CreateUserDto & { id: number }>();

  create(dto: CreateUserDto) {
    const user = { id: this.users.size + 1, ...dto };
    this.users.set(user.id, user);
    return user;
  }

  findOne(id: number) {
    const user = this.users.get(id);
    if (!user) throw new NotFoundException(`User ${id} not found`); // becomes a 404
    return user;
  }
}
```

```ts
// src/users/users.controller.ts
import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './create-user.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto); // POST returns 201 by default
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) { // "7" -> 7, "abc" -> 400
    return this.users.findOne(id);
  }
}
```

```ts
// src/main.ts
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // whitelist strips properties that have no decorator in the DTO
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
  await app.listen(3000);
}
bootstrap();
```

```bash
curl -s -X POST localhost:3000/users -H 'content-type: application/json' -d '{"name":"Ana","email":"ana@example.com"}'
curl -s -X POST localhost:3000/users -H 'content-type: application/json' -d '{"name":"Ana","email":"bad"}'
curl -s localhost:3000/users/abc
curl -s localhost:3000/users/9
```

Expected output:

```text
{"id":1,"name":"Ana","email":"ana@example.com"}
{"message":["email must be an email"],"error":"Bad Request","statusCode":400}
{"message":"Validation failed (numeric string is expected)","error":"Bad Request","statusCode":400}
{"message":"User 9 not found","error":"Not Found","statusCode":404}
```

### 3. Real-world: a guard, a custom provider, and a unit test that swaps a dependency

First, a guard that checks an API key read from an injected config value.

```ts
// src/auth/api-key.guard.ts
import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';

export const API_KEY = 'API_KEY'; // a string token for a non-class value

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(@Inject(API_KEY) private readonly expected: string) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    if (req.headers['x-api-key'] !== this.expected) throw new UnauthorizedException();
    return true;
  }
}
```

```ts
// src/users/users.module.ts
import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { API_KEY, ApiKeyGuard } from '../auth/api-key.guard';

@Module({
  controllers: [UsersController],
  providers: [
    UsersService,
    ApiKeyGuard,
    { provide: API_KEY, useFactory: () => process.env.API_KEY ?? 'dev-key' }, // computed at startup
  ],
  exports: [UsersService], // other modules that import UsersModule may inject UsersService
})
export class UsersModule {}
```

Add `@UseGuards(ApiKeyGuard)` above `@Controller('users')` to protect every route in that controller. Then test the controller in isolation by replacing the real service with a fake:

```ts
// src/users/users.controller.spec.ts  (run with: npm test)
import { Test } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { API_KEY } from '../auth/api-key.guard';

describe('UsersController', () => {
  it('returns what the service returns', async () => {
    const fakeService = { findOne: jest.fn().mockReturnValue({ id: 1, name: 'Fake' }) };

    const moduleRef = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: fakeService }, // the swap: no real service created
        { provide: API_KEY, useValue: 'test' },
      ],
    }).compile();

    const controller = moduleRef.get(UsersController);
    expect(controller.findOne(1)).toEqual({ id: 1, name: 'Fake' });
    expect(fakeService.findOne).toHaveBeenCalledWith(1);
  });
});
```

Expected output:

```text
 PASS  src/users/users.controller.spec.ts
  UsersController
    ✓ returns what the service returns (12 ms)

Tests:       1 passed, 1 total
```

## Pitfalls

- **Forgetting to export or import a provider.** The error "Nest can't resolve dependencies of the X (?). Please make sure that the argument Y at index [0] is available in the Z context" almost always means module A uses a provider from module B, but B does not `export` it or A does not `import` B.
- **Circular dependencies.** Two services that inject each other (or two modules importing each other) cause resolution errors. Prefer extracting the shared logic into a third provider; `forwardRef()` exists but is a smell.
- **Using `import type` for injected classes.** DI relies on runtime type metadata. `import type { UsersService }` erases the import, so Nest sees `Object` and cannot inject. Use a normal import for anything you inject. Similarly, tools that strip types without emitting metadata (plain esbuild, Node's built-in type stripping) break Nest's DI; use `tsc`, SWC with decorator metadata, or the Nest CLI build.
- **Putting business logic in controllers.** Controllers should translate HTTP to method calls. Logic in controllers cannot be reused by a queue worker or a GraphQL resolver. Keep it in services.
- **Accidental request scope.** Marking a provider `Scope.REQUEST` makes Nest create a new instance for every request, and the scope "bubbles up" to every class that depends on it. This can cost a lot of performance. Keep providers singletons unless you really need per-request state.
- **Validation silently off.** DTO decorators do nothing unless a `ValidationPipe` is applied (globally or per route). Without `whitelist: true`, extra properties pass straight through to your service.
- **Overusing Nest for tiny services.** A 50-line webhook receiver does not need modules and DI. The structure pays off with size; for small things, plain Fastify is lighter.

> **Note:** Most Nest confusion comes from module boundaries. A provider is visible only inside its own module unless that module exports it and the consuming module imports that module.

## Revision questions

<details>
<summary>What is dependency injection, and how does Nest know what to inject into a constructor?</summary>

Dependency injection means a class receives its dependencies from outside instead of creating them. Nest reads the constructor parameter types from metadata that TypeScript emits when `emitDecoratorMetadata` is enabled, finds the provider registered under that type (the token), and passes in its instance, which is a singleton by default.

</details>

<details>
<summary>In what order do guards, pipes and interceptors run for a request?</summary>

Middleware first, then guards, then interceptors (the "before" part), then pipes, then the handler. After the handler, interceptors run their "after" part. Exception filters handle anything thrown along the way.

</details>

<details>
<summary>Why would you register a provider with `useValue` instead of a class?</summary>

To inject a constant (such as a config object or API key) or, most often in tests, to replace a real dependency with a fake object without changing the code that depends on it.

</details>

<details>
<summary>What would happen if `OrdersService` injects `UsersService`, but `UsersModule` does not list `UsersService` in `exports`?</summary>

The app fails at startup with "Nest can't resolve dependencies of the OrdersService", because providers are private to their module unless exported, even if `OrdersModule` imports `UsersModule`.

</details>

<details>
<summary>Nest runs on top of which HTTP libraries, and how do you switch?</summary>

Express by default (via `@nestjs/platform-express`). To use Fastify, install `@nestjs/platform-fastify` and create the app with `NestFactory.create(AppModule, new FastifyAdapter())`. Code that touches the raw request object may need changes because the request types differ.

</details>

<details>
<summary>Practical: write an interceptor that logs how long each handler took.</summary>

```ts
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { tap } from 'rxjs';

@Injectable()
export class TimingInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler) {
    const start = Date.now();
    return next.handle().pipe(tap(() => console.log(`${ctx.getHandler().name} took ${Date.now() - start}ms`)));
  }
}
// main.ts: app.useGlobalInterceptors(new TimingInterceptor());
```

</details>

## Related

- [[express-fastify]]
- [[typescript-node]]
- [[testing-node]]
- [[http-module]]
- [[backend/architecture-styles]]
- [[backend/orm-migrations]]
