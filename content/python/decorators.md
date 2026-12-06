---
title: "Decorators"
summary: "Functions that wrap other functions to add behaviour: the @ syntax, writing wrappers with *args/**kwargs, functools.wraps, decorators with arguments, stacking, class decorators, and built-ins like lru_cache and property."
parent: functions-and-scope
order: 10
level: intermediate
tags: [python]
updated: 2026-12-06
sources:
  - https://docs.python.org/3/glossary.html#term-decorator
  - https://docs.python.org/3/reference/compound_stmts.html#function-definitions
  - https://docs.python.org/3/library/functools.html
  - https://peps.python.org/pep-0318/
  - https://peps.python.org/pep-0614/
---

## TL;DR

A **decorator** is a callable that takes a function and returns a replacement function, usually a **wrapper** that runs extra code before and after calling the original. `@timer` above `def f` is just shorthand for `f = timer(f)`. Always apply `functools.wraps` inside your wrapper so the result keeps the original's name and docstring. A decorator that takes its own arguments (`@retry(times=3)`) is a function that *returns* a decorator, so it has three layers.

## Core idea

### The building blocks you already know

Decorators combine three ideas from [[functions-and-scope]]:

1. **Functions are objects**: they can be passed as arguments and returned.
2. **Closures**: an inner function remembers variables from the function that created it.
3. **`*args, **kwargs`**: a wrapper can accept any arguments and forward them unchanged.

### What the @ syntax does

```python
@log_calls
def add(a, b):
    return a + b
```

is exactly equivalent to:

```python
def add(a, b):
    return a + b
add = log_calls(add)      # rebind the name to whatever log_calls returns
```

The decorator runs **once, at definition time** (usually when the module is imported). It returns a new object, and the name `add` now refers to that new object. Every later call to `add(...)` calls the wrapper, which decides when (and whether) to call the original.

```mermaid
sequenceDiagram
  participant Caller
  participant W as wrapper
  participant F as original add
  Caller->>W: add(2, 3)
  W->>W: before, log arguments
  W->>F: func(2, 3)
  F-->>W: 5
  W->>W: after, log result
  W-->>Caller: 5
```

### Anatomy of a decorator

```python
import functools

def log_calls(func):                      # 1. receives the original function
    @functools.wraps(func)                # 3. copy name, docstring etc. onto wrapper
    def wrapper(*args, **kwargs):         # 2. accepts any arguments
        print(f"calling {func.__name__}{args}")
        result = func(*args, **kwargs)    #    call the original (closure over func)
        print(f"{func.__name__} returned {result!r}")
        return result                     #    always return the result!
    return wrapper                        # 4. the replacement
```

### Why functools.wraps matters

Without `wraps`, the decorated function's `__name__` becomes `"wrapper"`, its docstring disappears, and tools that inspect functions (debuggers, `help()`, test runners, web frameworks that route by function name, `inspect.signature`) see the wrapper instead of your function. `functools.wraps(func)` copies `__name__`, `__qualname__`, `__doc__`, `__module__`, `__dict__` and annotations, and sets `wrapper.__wrapped__ = func` so you can reach the original if needed.

### Decorators with arguments: three layers

`@retry(times=3)` first *calls* `retry(times=3)`. That call must return the actual decorator, which then receives the function. So you write a **decorator factory**:

```mermaid
flowchart LR
  A["retry(times=3)"] -->|returns| B["decorator(func)"]
  B -->|returns| C["wrapper(*args, **kwargs)"]
  C -->|calls| D["original func"]
```

| Layer | Receives | Runs when |
| --- | --- | --- |
| Factory `retry(times)` | Decorator settings | The `@retry(...)` line is executed |
| Decorator `decorator(func)` | The function | Immediately after, at definition time |
| Wrapper `wrapper(*args, **kwargs)` | Call arguments | Every call |

### Stacking decorators

```python
@a
@b
def f(): ...
```

means `f = a(b(f))`. The decorator **closest to `def` is applied first**, and the outermost one runs first at call time. Order matters: `@cache` on top of `@log` caches the logged function (logs only on cache misses); the other way round logs every call.

### Decorators that keep state

Because the wrapper is a closure, it can keep state between calls with `nonlocal`, or by storing attributes on the wrapper itself (`wrapper.calls = 0`). That is how `functools.lru_cache` exposes `cache_info()`.

### Class-based decorators and decorating classes

Any **callable** can be a decorator. A class with `__call__` works (the instance is the wrapper and can keep state in attributes). Decorators can also be applied to **classes**: the decorator receives the class and returns it (often modified). `@dataclasses.dataclass` is the best-known example (see [[dataclasses-typing]]). Since Python 3.9 (PEP 614) the expression after `@` can be any expression, such as `@buttons["save"].on_click`.

### Decorators you will meet in the standard library

| Decorator | What it does |
| --- | --- |
| `@functools.cache` / `@functools.lru_cache(maxsize=128)` | **Memoisation**: remembers results for given arguments (arguments must be hashable) |
| `@functools.wraps(func)` | Copies metadata onto a wrapper |
| `@functools.singledispatch` | Picks an implementation by the first argument's type |
| `@property`, `@x.setter` | Turn methods into attribute access (see [[oop]]) |
| `@staticmethod`, `@classmethod` | Change how methods receive their first argument |
| `@contextlib.contextmanager` | Turns a generator into a `with` context manager |
| `@dataclasses.dataclass` | Generates `__init__`, `__repr__`, `__eq__` for a class |

In frameworks you see the same pattern: `@app.get("/users")` in FastAPI or Flask registers a route, `@pytest.fixture` registers a fixture. Registration decorators often return the function **unchanged** after recording it somewhere.

## Explained simply

Think of a decorator as gift wrapping. The present (your function) stays the same inside. The wrapping can add a card that is read before the box is opened (log the call), a timer that starts when someone begins unwrapping and stops when they finish (measure duration), or a security check that refuses to let certain people open it at all (authorisation).

`@wrap` is the shop assistant who wraps the gift as soon as you put it on the counter (definition time). From then on, everyone receives the wrapped version.

A decorator with arguments, like `@wrap(colour="red")`, is first asking the shop "give me a wrapping service set up for red paper", and then that service wraps the gift. Two steps, hence the extra layer.

`functools.wraps` copies the label from the present onto the outside of the wrapping, so people can still read whose gift it is.

## Example

### 1. A timing decorator, with and without wraps

```python
import functools
import time

def timer(func):
    @functools.wraps(func)                       # keep func's name and docstring
    def wrapper(*args, **kwargs):
        start = time.perf_counter()              # high-resolution clock for durations
        try:
            return func(*args, **kwargs)
        finally:                                 # runs even if func raises
            elapsed = time.perf_counter() - start
            verdict = "under" if elapsed < 0.5 else "over"   # real code would print elapsed
            print(f"{func.__name__} took {verdict} 0.5s")
    return wrapper

def no_wraps(func):
    def wrapper(*args, **kwargs):
        return func(*args, **kwargs)
    return wrapper

@timer
def slow_sum(n):
    """Add the numbers 0..n-1 slowly."""
    time.sleep(0.1)
    return sum(range(n))

@no_wraps
def other():
    """Docs that will be lost."""

print(slow_sum(1000))
print(slow_sum.__name__, "|", slow_sum.__doc__)
print(other.__name__, "|", other.__doc__)
```

Expected output:

```text
slow_sum took under 0.5s
499500
slow_sum | Add the numbers 0..n-1 slowly.
wrapper | None
```

### 2. A decorator with arguments: retry on failure

```python
import functools

def retry(times=3, exceptions=(Exception,)):
    """Factory: returns a decorator that retries the call up to `times` attempts."""
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except exceptions as e:              # only catch the listed types
                    print(f"attempt {attempt} failed: {e}")
                    if attempt == times:
                        raise                        # give up: re-raise the last error
        return wrapper
    return decorator

calls = {"n": 0}

@retry(times=3, exceptions=(ConnectionError,))
def flaky_fetch(url):
    calls["n"] += 1
    if calls["n"] < 3:                               # fail twice, then succeed
        raise ConnectionError("timeout")
    return f"200 OK from {url}"

print(flaky_fetch("https://example.com"))
```

Expected output:

```text
attempt 1 failed: timeout
attempt 2 failed: timeout
200 OK from https://example.com
```

### 3. Real-world: stacking a registry, a permission check and caching

```python
import functools

ROUTES = {}

def route(path):
    """Registration decorator: records the function and returns it unchanged."""
    def decorator(func):
        ROUTES[path] = func
        return func
    return decorator

def require_role(role):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(user, *args, **kwargs):
            if role not in user["roles"]:
                return f"403 Forbidden for {user['name']}"
            return func(user, *args, **kwargs)
        return wrapper
    return decorator

@functools.lru_cache(maxsize=None)                # memoise an expensive pure function
def report_data(year):
    print(f"  (computing report for {year})")
    return {"year": year, "total": year * 3}

@route("/reports")                                 # applied last: registers the checked version
@require_role("admin")                             # applied first: wraps the view
def reports_view(user, year):
    return f"200 {report_data(year)}"

alice = {"name": "alice", "roles": {"admin"}}
bob = {"name": "bob", "roles": set()}

handler = ROUTES["/reports"]                       # look up the view like a web framework would
print(handler(alice, 2026))
print(handler(alice, 2026))                        # cached: no recomputation line
print(handler(bob, 2026))
print(handler.__name__, report_data.cache_info().hits)
```

Expected output:

```text
  (computing report for 2026)
200 {'year': 2026, 'total': 6078}
200 {'year': 2026, 'total': 6078}
403 Forbidden for bob
reports_view 1
```

Because `@route` is on top, it registers the already permission-checked wrapper. Swap the two lines and the registry would hold the unprotected function.

## Pitfalls

- **Forgetting to return the result.** A wrapper that calls `func(*args, **kwargs)` but does not `return` it turns every decorated function into one that returns `None`.
- **Forgetting `functools.wraps`.** Names, docstrings and signatures get lost, which breaks debugging, `help()`, and frameworks that rely on function names. Make `@functools.wraps(func)` a habit.
- **Writing `@retry` when the decorator needs arguments.** If `retry` is a factory, `@retry` (no parentheses) passes your function in as `times`, and things fail confusingly. Use `@retry()` or support both forms deliberately.
- **Doing expensive work at decoration time.** Code in the decorator body (outside the wrapper) runs on import. Keep side effects in the wrapper unless you really mean "once at startup".
- **Wrong stacking order.** `@a @b def f` is `a(b(f))`. Think about which behaviour should be outermost (for example, authorisation before caching so you do not cache forbidden responses).
- **Caching with mutable or unhashable arguments.** `lru_cache` raises `TypeError` for list or dict arguments, and caching methods on instances keeps those instances alive. Cache pure functions of hashable inputs.
- **Hiding the signature from type checkers.** A plain `*args, **kwargs` wrapper loses parameter types. Use `typing.ParamSpec` (3.10+) when typing matters.

> **Note:** `@deco` above `def f` means exactly `f = deco(f)`, executed once at definition time. If you can rewrite a decorator in that form in your head, you understand it.

## Revision questions

<details>
<summary>What is @decorator syntax equivalent to?</summary>

`@decorator` above `def f` is equivalent to defining `f` and then running `f = decorator(f)`. The decorator runs once at definition time and its return value replaces the function.

</details>

<details>
<summary>Why does a decorator with arguments need three nested functions?</summary>

The outer factory receives the decorator's settings and returns the real decorator; that decorator receives the function and returns the wrapper; the wrapper receives each call's arguments. `@retry(times=3)` calls the factory first, then applies its result.

</details>

<details>
<summary>What does functools.wraps do, and what breaks without it?</summary>

It copies `__name__`, `__doc__`, `__qualname__`, `__module__` and other metadata from the original onto the wrapper and sets `__wrapped__`. Without it, the function appears as `wrapper` with no docstring, confusing debuggers, docs and frameworks.

</details>

<details>
<summary>In what order are stacked decorators applied and run?</summary>

They are applied bottom-up (closest to `def` first), so `@a @b def f` gives `a(b(f))`. At call time the outermost wrapper (`a`) runs first and calls inward.

</details>

<details>
<summary>What would happen if a wrapper forgot to accept **kwargs?</summary>

Any call that passes keyword arguments to the decorated function would fail with `TypeError: wrapper() got an unexpected keyword argument`, even though the original function accepts it.

</details>

<details>
<summary>Practical: write a count_calls decorator that stores the number of calls on wrapper.calls.</summary>

```python
import functools

def count_calls(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        wrapper.calls += 1
        return func(*args, **kwargs)
    wrapper.calls = 0
    return wrapper
```

</details>

## Related

- [[functions-and-scope]]
- [[iterators-generators]]
- [[oop]]
- [[dataclasses-typing]]
- [[testing-pytest]]
- [[web-frameworks]]
