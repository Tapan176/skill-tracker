---
title: "asyncio"
summary: "Single-threaded concurrency with async/await: coroutines, the event loop, tasks, gather and TaskGroup, timeouts, cancellation, semaphores, and how to call blocking code without freezing everything."
parent: concurrency
order: 10
level: advanced
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/asyncio.html
  - https://docs.python.org/3/library/asyncio-task.html
  - https://docs.python.org/3/library/asyncio-sync.html
  - https://docs.python.org/3/library/asyncio-dev.html
  - https://docs.python.org/3/howto/a-conceptual-overview-of-asyncio.html
  - https://peps.python.org/pep-0492/
  - https://docs.python.org/3/whatsnew/3.14.html
---

## TL;DR

`asyncio` runs many I/O-bound tasks concurrently on **one thread**. You write **coroutines** with `async def`; inside them, `await` marks the points where a task pauses while waiting (for the network, a timer, a database) and hands control back to the **event loop**, which runs another task that is ready. Start everything with `asyncio.run(main())`, run things concurrently with `asyncio.gather` or, better, `asyncio.TaskGroup`, bound waits with `asyncio.timeout`, and never call blocking functions (like `time.sleep` or `requests.get`) inside a coroutine: use async libraries or `asyncio.to_thread`.

## Explained simply

### The problem, before any jargon

Many programs spend most of their time waiting. A scraper sends a request and waits for the web server. An API server asks the database for a row and waits. While a normal Python function waits, it does nothing else: ask for ten pages one after another, each taking 1 second, and the program takes 10 seconds, of which almost all is idle.

One fix is threads: give each request its own thread so the waits overlap. That works, but every thread costs memory, the operating system can switch between them at any instruction, and shared data then needs locks. Ten threads are fine; ten thousand are not. asyncio is Python's other answer: keep a **single thread**, and let each piece of work politely say "I am about to wait, someone else can run now". Because switches only happen at those announced points, one process can juggle thousands of waiting connections cheaply.

### The picture to keep in your head

Picture a restaurant with a **single waiter** and many tables.

- The waiter is the **event loop**: the scheduler that decides what runs next. There is only one, and it can do one thing at a time.
- Each table's order is a **task**: one piece of work the loop is juggling.
- The recipe for serving a table is a **coroutine**: a function defined with `async def`. Calling it does not serve anyone; it only hands you a paused, ready-to-go **coroutine object**. Something has to drive it.
- **`await`** is the waiter handing the order to the kitchen and saying "I will come back". The current task pauses at that line, and the waiter goes to serve another table. When the kitchen rings the bell (the network replied, a timer expired), the paused task becomes ready again and the waiter resumes it exactly where it stopped. Things you can `await` are called **awaitables**.
- A **blocking call**, like `time.sleep(5)` or `requests.get(...)`, is the waiter deciding to cook the steak personally. Every other table waits until it is done. This is the one thing you must never do inside a coroutine.
- **`asyncio.run(main())`** opens the restaurant: it creates the loop, runs `main()` until it finishes, and closes up.

Where the picture breaks: a real waiter can be interrupted. The event loop cannot. It only switches tasks at an `await`, so code between two `await`s always runs uninterrupted.

### Step by step: two tables, one waiter

```python
import asyncio, time

async def order(table, cook_time):
    print(f"{time.perf_counter() - t0:.1f}s table {table}: order sent")
    await asyncio.sleep(cook_time)
    print(f"{time.perf_counter() - t0:.1f}s table {table}: food served")
    return table

async def main():
    results = await asyncio.gather(order(1, 2), order(2, 1))
    print(results)

t0 = time.perf_counter()
asyncio.run(main())
```

1. `asyncio.run(main())` starts the loop and begins running `main`.
2. `order(1, 2)` and `order(2, 1)` are called. Neither prints anything yet: each just returns a coroutine object.
3. `asyncio.gather(...)` wraps both in tasks and schedules them. `main` then awaits the gather, so `main` pauses.
4. The loop runs table 1's task. It prints `0.0s table 1: order sent`, reaches `await asyncio.sleep(2)`, and pauses. The loop notes "wake table 1 at 2 s".
5. The loop runs table 2's task. It prints `0.0s table 2: order sent`, reaches `await asyncio.sleep(1)`, and pauses until 1 s.
6. Nothing is ready, so the loop sleeps until the earliest timer.
7. At 1 s, table 2 wakes, prints `1.0s table 2: food served`, and returns 2.
8. At 2 s, table 1 wakes, prints `2.0s table 1: food served`, and returns 1.
9. Both tasks are done, so `gather` hands `main` the results **in the order they were passed in**, not the order they finished: `[1, 2]`.

```text
0.0s table 1: order sent
0.0s table 2: order sent
1.0s table 2: food served
2.0s table 1: food served
[1, 2]
```

Total time: 2 seconds, the slowest wait, not 3. Now replace `asyncio.sleep` with `time.sleep`: the waiter would stand in the kitchen for 2 s on table 1 before even taking table 2's order, and the run would take 3 s. And if `main` had written `await order(1, 2)` then `await order(2, 1)` on two lines, that would also take 3 s: each `await` waits for its coroutine to finish before the next line runs. Concurrency needs tasks.

### Ways to run several tasks

- **`asyncio.gather(a, b, c)`**: run them all, get results in argument order. With `return_exceptions=True`, a failure comes back as a value in the list instead of being raised, which is handy when you want partial results.
- **`asyncio.TaskGroup`** (Python 3.11+): an `async with` block that waits for every task created inside it. If one task fails, the others are **cancelled** and you get all the errors together in an `ExceptionGroup`. Tasks cannot outlive the block, which is called **structured concurrency**. Prefer it for new code.
- **`asyncio.create_task(coro)`**: start a task in the background and await it later. Keep a reference to it, or it may be garbage-collected.

### Stopping, limiting and escaping

- **Cancellation**: `task.cancel()` makes a `CancelledError` appear inside the task at its next `await`, so `finally` blocks can clean up. If you catch it, re-raise it.
- **Timeouts**: `async with asyncio.timeout(5):` cancels whatever is inside after 5 seconds and raises `TimeoutError`.
- **Limits**: an `asyncio.Semaphore(3)` lets at most 3 tasks into a block at once, for example to respect an API's rate limit.
- **Blocking code you cannot avoid**: `await asyncio.to_thread(func, arg)` runs it in a helper thread so the loop keeps serving. For heavy computation, use a process pool; asyncio itself never speeds up CPU work.

### How you will use this

- Web frameworks like FastAPI: your `async def` route handlers are coroutines on a loop the framework runs for you.
- Calling many APIs or URLs at once: `gather` or a `TaskGroup`, with a `Semaphore` to cap how many are in flight.
- Choosing libraries: use async ones (`httpx.AsyncClient`, `aiohttp`, `asyncpg`, `asyncio.sleep`) inside coroutines.
- Warning `coroutine '...' was never awaited`: you called an `async def` without `await`.
- A whole async server freezing: look for a blocking call (`time.sleep`, `requests`, a synchronous database driver) in some coroutine. Debug mode (`asyncio.run(main(), debug=True)`) logs anything that holds the loop for more than 100 ms.

## Core idea

### Why asyncio exists

A web scraper or API server spends almost all its time **waiting**: for a TCP connection, for a response, for a database. With threads (see [[concurrency]]) each waiting request occupies a whole OS thread, which costs memory and context switches, and you must guard shared data with locks. asyncio takes a different approach: one thread, and tasks that **explicitly** say "I'm going to wait now, run someone else". Because switches only happen at `await`, code between two `await`s runs without interruption, so most race conditions disappear. A single process can comfortably juggle thousands of open connections this way.

The cost: everything in the chain must cooperate. One function that blocks without `await` freezes every other task.

### Coroutines

A **coroutine function** is defined with `async def`. Calling it does **not** run its body; it returns a **coroutine object**, a paused computation. The body only runs when something drives it: `await`ing it from another coroutine, wrapping it in a task, or passing it to `asyncio.run`.

`await x` means: "run `x` until it completes, and while it is waiting, let the event loop do other work". You can only use `await` inside `async def`. The things you can await are called **awaitables**: coroutines, **Tasks**, and **Futures** (low-level placeholders for results that will arrive later).

### The event loop

The **event loop** is the scheduler at the heart of asyncio. Conceptually it is a loop that:

1. Runs each **ready** task until that task reaches an `await` on something not yet finished.
2. Registers what the task is waiting for (a socket becoming readable, a timer expiring) with the operating system.
3. Asks the OS which waits have completed (using mechanisms like epoll or kqueue), marks those tasks ready again, and repeats.

`asyncio.run(main())` creates a loop, runs `main()` until it finishes, then cleans up (cancels leftover tasks, closes the loop). Call it once, at the top of your program. Frameworks like FastAPI run the loop for you.

```mermaid
stateDiagram-v2
  [*] --> Pending: create_task
  Pending --> Running: loop picks it
  Running --> Waiting: await on I/O or timer
  Waiting --> Pending: I/O ready
  Running --> Done: return
  Running --> Failed: raises
  Waiting --> Cancelled: task.cancel()
  Done --> [*]
  Failed --> [*]
  Cancelled --> [*]
```

### Tasks: running coroutines concurrently

`await coro()` runs one coroutine to completion before moving on, so two awaits in a row are **sequential**. To run things **concurrently**, wrap coroutines in **Tasks**. A Task schedules a coroutine on the loop right away and lets you await its result later.

| Tool | Since | What it does | On error |
| --- | --- | --- | --- |
| `await coro()` | 3.5 | run one, wait for it | exception propagates |
| `asyncio.create_task(coro())` | 3.7 | start in background, returns a Task | stored in the Task until awaited |
| `asyncio.gather(*coros)` | 3.4 | run all, return results in argument order | first exception propagates, others keep running; or `return_exceptions=True` |
| `asyncio.TaskGroup()` | 3.11 | `async with` block; waits for all tasks | cancels the remaining tasks, raises an `ExceptionGroup` |
| `asyncio.as_completed(aws)` | 3.4 | iterate results as they finish | per item |
| `asyncio.wait_for(aw, t)` / `asyncio.timeout(t)` | 3.4 / 3.11 | deadline | raises `TimeoutError` |

**TaskGroup** gives **structured concurrency**: tasks cannot outlive the block that created them, and if one fails, its siblings are cancelled and you get every error in an `ExceptionGroup` (handled with `except*`, see [[errors-exceptions]]). Prefer it for new code. Python 3.15 added `TaskGroup.cancel()` to stop a group early on purpose.

### Cancellation and timeouts

`task.cancel()` asks a task to stop: the next time it is suspended at an `await`, a `CancelledError` is raised inside it. That lets `try`/`finally` and `async with` blocks clean up (close connections, release locks). `async with asyncio.timeout(5):` cancels whatever is running inside after 5 seconds and converts the cancellation into a `TimeoutError` at the block. If you catch `CancelledError` for cleanup, re-raise it; swallowing it breaks timeouts and TaskGroups.

### Synchronisation, queues and limits

asyncio has async versions of the threading tools: `asyncio.Lock`, `Event`, `Condition`, `Semaphore` and `Queue`. They are not thread-safe; they coordinate tasks on one loop. The most common one in practice is the **Semaphore**, which limits how many tasks can be inside a block at once, for example "at most 10 requests to this API at a time". `asyncio.Queue` builds producer/consumer pipelines with a fixed number of worker tasks.

### Blocking code: the cardinal sin

A **blocking** call holds the thread until it finishes without ever yielding to the loop: `time.sleep`, `requests.get`, a synchronous database driver, `open().read()` of a large file, or a heavy loop of computation. Inside a coroutine it freezes **every** task. The fixes:

- Use async libraries: `asyncio.sleep`, `httpx.AsyncClient` or `aiohttp` for HTTP, `asyncpg` or SQLAlchemy's async mode for databases.
- Push unavoidable blocking calls to a thread with `await asyncio.to_thread(func, *args)` (3.9+).
- Push heavy CPU work to a process pool with `loop.run_in_executor(ProcessPoolExecutor(), func, arg)`.

**Debug mode** (`asyncio.run(main(), debug=True)` or `PYTHONASYNCIODEBUG=1`) logs callbacks that hold the loop for more than 100 ms and warns about coroutines that were never awaited. Since Python 3.14, `python -m asyncio ps <PID>` and `python -m asyncio pstree <PID>` show the tasks of a running process, which helps find stuck ones.

```mermaid
sequenceDiagram
  participant L as Event loop
  participant A as Task A
  participant B as Task B
  participant OS as OS sockets
  L->>A: run
  A->>OS: send request
  A-->>L: await response
  L->>B: run
  B->>OS: send request
  B-->>L: await response
  OS-->>L: data for A arrived
  L->>A: resume
  A-->>L: done
  OS-->>L: data for B arrived
  L->>B: resume
```

### asyncio versus threads

| | asyncio | threads |
| --- | --- | --- |
| Who switches | the task, at `await` | the OS, at any instruction |
| Scale | thousands of tasks cheaply | hundreds of threads |
| Shared-state bugs | rare (switches are visible) | common, need locks |
| Library needs | async-aware libraries | any blocking library works |
| CPU-bound work | no help | no help with the GIL |

## Example

### 1. Coroutines, sequential awaits and gather

```python
import asyncio
import time


async def brew(drink: str, seconds: float) -> str:
    print(f"start {drink}")
    await asyncio.sleep(seconds)           # pause here; the loop runs other tasks
    print(f"done  {drink}")
    return f"{drink} ready"


async def one_by_one() -> None:
    start = time.perf_counter()
    await brew("tea", 1)                   # waits fully before the next line runs
    await brew("coffee", 1)
    print(f"sequential: {time.perf_counter() - start:.1f}s\n")


async def together() -> None:
    start = time.perf_counter()
    results = await asyncio.gather(brew("tea", 1), brew("coffee", 1), brew("cocoa", 0.5))
    print(results)                         # in argument order, not finishing order
    print(f"gathered:   {time.perf_counter() - start:.1f}s")


coro = brew("water", 0)
print(type(coro).__name__)                 # calling an async def does not run it
coro.close()                               # discard it without a "never awaited" warning

asyncio.run(one_by_one())                  # create the event loop and run until done
asyncio.run(together())
```

```text
coroutine
start tea
done  tea
start coffee
done  coffee
sequential: 2.0s

start tea
start coffee
start cocoa
done  cocoa
done  tea
done  coffee
['tea ready', 'coffee ready', 'cocoa ready']
gathered:   1.0s
```

`gather` finished in the time of the slowest drink, because all three sleeps overlapped.

### 2. TaskGroup, failures and timeouts

```python
import asyncio


async def fetch_price(symbol: str, delay: float) -> float:
    await asyncio.sleep(delay)             # stands in for a network call
    if symbol == "BAD":
        raise ValueError(f"unknown symbol {symbol}")
    return round(100 * delay, 2)


async def all_or_nothing(symbols: dict[str, float]) -> None:
    try:
        async with asyncio.TaskGroup() as tg:        # 3.11+: structured concurrency
            tasks = {s: tg.create_task(fetch_price(s, d)) for s, d in symbols.items()}
        # reaching this line means every task finished successfully
        print({s: t.result() for s, t in tasks.items()})
    except* ValueError as eg:                        # TaskGroup raises an ExceptionGroup
        print("failed:", [str(e) for e in eg.exceptions])
        print("cancelled siblings:", [s for s, t in tasks.items() if t.cancelled()])


async def with_deadline() -> None:
    try:
        async with asyncio.timeout(0.5):             # 3.11+: cancel the block after 0.5 s
            await fetch_price("SLOW", 2.0)
    except TimeoutError:
        print("gave up after 0.5s")


async def main() -> None:
    await all_or_nothing({"AAA": 0.1, "BBB": 0.2})
    await all_or_nothing({"AAA": 0.1, "BAD": 0.2, "CCC": 1.0})
    await with_deadline()


asyncio.run(main())
```

```text
{'AAA': 10.0, 'BBB': 20.0}
failed: ['unknown symbol BAD']
cancelled siblings: ['CCC']
gave up after 0.5s
```

When `BAD` failed, the group cancelled `CCC` (still sleeping) instead of letting it run on unattended. `AAA` had already finished, so it is neither failed nor cancelled.

### 3. Real world: bounded concurrent downloads with blocking post-processing

Fetch ten URLs with at most three in flight (to respect an API rate limit), hash each body in a worker thread so the loop stays responsive, and keep going when one URL fails.

```python
import asyncio
import hashlib
import random
import time

MAX_IN_FLIGHT = 3
in_flight = 0
peak = 0


async def download(url: str, limiter: asyncio.Semaphore) -> bytes:
    """Stand-in for `await client.get(url)` with an async HTTP client such as httpx."""
    global in_flight, peak                     # safe: only one task runs at a time
    async with limiter:                        # at most MAX_IN_FLIGHT tasks inside at once
        in_flight += 1
        peak = max(peak, in_flight)
        await asyncio.sleep(random.uniform(0.1, 0.3))
        in_flight -= 1
        if url.endswith("7"):
            raise ConnectionError(f"{url}: connection reset")
        return url.encode() * 10_000


def checksum(data: bytes) -> str:
    """Ordinary blocking function: must not run on the event-loop thread."""
    return hashlib.sha256(data).hexdigest()[:12]


async def process(url: str, limiter: asyncio.Semaphore) -> str:
    body = await download(url, limiter)
    digest = await asyncio.to_thread(checksum, body)   # run in a worker thread
    return f"{url} {len(body):>7} bytes sha256={digest}"


async def main() -> None:
    random.seed(1)
    limiter = asyncio.Semaphore(MAX_IN_FLIGHT)
    urls = [f"https://api.example.com/items/{i}" for i in range(10)]
    start = time.perf_counter()
    results = await asyncio.gather(
        *(process(u, limiter) for u in urls),
        return_exceptions=True,                # errors come back as values; nothing is cancelled
    )
    for r in results:
        print(f"ERROR {r}" if isinstance(r, Exception) else r)
    print(f"{len(urls)} urls in {time.perf_counter() - start:.1f}s, peak concurrency {peak}")


asyncio.run(main())
```

```text
https://api.example.com/items/0  310000 bytes sha256=05a54ddbc28c
https://api.example.com/items/1  310000 bytes sha256=43f3addef8bd
https://api.example.com/items/2  310000 bytes sha256=3eaa056154a6
https://api.example.com/items/3  310000 bytes sha256=d8cc23c745d1
https://api.example.com/items/4  310000 bytes sha256=9d661b3a34c4
https://api.example.com/items/5  310000 bytes sha256=1fc532da55ca
https://api.example.com/items/6  310000 bytes sha256=daadf8a5eab0
ERROR https://api.example.com/items/7: connection reset
https://api.example.com/items/8  310000 bytes sha256=cbcc5bcac4c5
https://api.example.com/items/9  310000 bytes sha256=7b5fb887cfdf
10 urls in 0.7s, peak concurrency 3
```

Here `gather(..., return_exceptions=True)` is the right choice because we want partial results; a `TaskGroup` would cancel everything on the first failure. With a real client you would create one `httpx.AsyncClient()` in `main` with `async with` and pass it in, so connections are reused.

## Pitfalls

- **Calling blocking functions in a coroutine.** `time.sleep(1)` or `requests.get(...)` inside `async def` freezes every task. Use `await asyncio.sleep`, async libraries, or `await asyncio.to_thread(...)`. Enable debug mode to spot slow callbacks.
- **Forgetting `await`.** `fetch()` without `await` creates a coroutine object that never runs; you get `RuntimeWarning: coroutine 'fetch' was never awaited` and a coroutine where you expected data.
- **Sequential awaits when you wanted concurrency.** `a = await f(); b = await g()` runs one after the other. Start both with a TaskGroup or `gather` if they are independent.
- **Fire-and-forget tasks that disappear.** The loop keeps only a weak reference to tasks from `create_task`, so an unreferenced task can be garbage-collected mid-run, and its exceptions go unnoticed. Keep a reference, or better, use a `TaskGroup`.
- **Swallowing `CancelledError`.** A bare `except Exception` does not catch it (it inherits from `BaseException` since 3.8), but `except BaseException` or a bare `except:` does, which breaks timeouts and TaskGroups. Clean up in `finally` and re-raise.
- **Unbounded concurrency.** `gather` over 50,000 URLs opens 50,000 connections and gets you rate-limited or out of file descriptors. Limit with a `Semaphore` or a fixed pool of worker tasks reading from an `asyncio.Queue`.
- **Calling `asyncio.run` inside a running loop.** In Jupyter or inside a framework, the loop is already running and `asyncio.run` raises `RuntimeError`. Just `await` the coroutine there.
- **Expecting asyncio to speed up CPU work.** It is single-threaded; a heavy loop blocks it. Use a process pool via `run_in_executor` for CPU-bound jobs.

> **Note:** asyncio only helps if every slow operation in the chain is awaitable. One blocking call anywhere stalls the whole program, so check that your HTTP client, database driver and file access are async (or wrapped with `to_thread`) before choosing asyncio.

## Revision questions

<details>
<summary>What does calling an `async def` function return, and when does its body run?</summary>

It returns a coroutine object and runs nothing. The body runs only when the coroutine is driven: awaited from another coroutine, wrapped in a Task (`create_task` or a TaskGroup), or passed to `asyncio.run`.

</details>

<details>
<summary>Why do two consecutive `await` statements not run concurrently, and how do you fix it?</summary>

Each `await` waits for its coroutine to complete before the next line executes. To overlap them, schedule both as tasks first, for example with `asyncio.gather(f(), g())` or by creating both in a `TaskGroup`, then wait for them together.

</details>

<details>
<summary>What would happen if one coroutine in a server called `time.sleep(5)`?</summary>

The event loop's only thread would be stuck for 5 seconds, so no other task could run: every request being served would freeze. `await asyncio.sleep(5)` instead suspends just that task.

</details>

<details>
<summary>How does `TaskGroup` differ from `gather` when one task raises?</summary>

`TaskGroup` cancels the remaining tasks, waits for them, and raises an `ExceptionGroup` with all errors. `gather` (without `return_exceptions`) propagates the first exception to the awaiting code but leaves the other tasks running; with `return_exceptions=True` it returns exceptions as values in the result list.

</details>

<details>
<summary>Why should you re-raise `CancelledError` if you catch it?</summary>

Cancellation is how timeouts, TaskGroups and shutdown stop tasks. If a task swallows `CancelledError`, it keeps running, so `asyncio.timeout` cannot enforce its deadline and a TaskGroup may hang. Clean up in `finally` or catch, clean up, and `raise`.

</details>

<details>
<summary>Practical: write `main()` that runs `brew("tea", 1)` and `brew("coffee", 2)` concurrently with a TaskGroup and gives up after 1.5 seconds.</summary>

```python
import asyncio

async def brew(drink, seconds):
    await asyncio.sleep(seconds)
    return drink

async def main():
    try:
        async with asyncio.timeout(1.5):
            async with asyncio.TaskGroup() as tg:
                tea = tg.create_task(brew("tea", 1))
                coffee = tg.create_task(brew("coffee", 2))
        print(tea.result(), coffee.result())
    except TimeoutError:
        print("too slow")   # printed: coffee needs 2 s

asyncio.run(main())
```

</details>

## Related

- [[concurrency]]
- [[iterators-generators]]
- [[errors-exceptions]]
- [[web-frameworks]]
- [[nodejs/event-loop]]
- [[golang/goroutines-and-channels]]
