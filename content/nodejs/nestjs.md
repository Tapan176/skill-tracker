---
title: "NestJS"
summary: "An opinionated TypeScript framework on top of Express or Fastify: modules, controllers, providers, dependency injection, pipes, guards and interceptors, and when that structure is worth it."
parent: http-module
order: 20
level: advanced
tags: [backend]
updated: 2026-12-06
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

## Explained simply

Imagine a big office building.

- Each **department** (sales, billing, support) is a **module**. It has its own staff and decides which staff can be borrowed by other departments (exports).
- The **reception desk** of each department is the **controller**: it greets visitors (HTTP requests), figures out what they want, and passes the work to the right specialist.
- The **specialists** are **providers/services**: they do the real work, like calculating an invoice.
- The **HR department** is the **IoC container**. Nobody hires their own assistant. If the billing specialist needs a calculator, they write "I need a calculator" on a form (the constructor), and HR delivers one. During a fire drill (a test), HR can deliver a toy calculator instead, and the specialist never notices.
- **Security at the door** are **guards**; the **form checker** who rejects badly filled forms is a **pipe**; the **complaints desk** that turns any accident into a polite letter is an **exception filter**.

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
