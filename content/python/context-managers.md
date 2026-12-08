---
title: "Context managers and the with statement"
summary: "Guarantee setup and cleanup with the with statement: the __enter__/__exit__ protocol, contextlib.contextmanager, ExitStack, suppress, closing, async context managers, exception handling inside __exit__, and resource cleanup patterns."
parent: errors-exceptions
order: 10
level: intermediate
tags: [python, context-managers, contextlib, resources, errors]
updated: 2026-12-08
sources:
  - https://docs.python.org/3/reference/compound_stmts.html#the-with-statement
  - https://docs.python.org/3/reference/datamodel.html#with-statement-context-managers
  - https://docs.python.org/3/library/contextlib.html
  - https://peps.python.org/pep-0343/
  - https://peps.python.org/pep-0492/
---

## TL;DR

A **context manager** is an object that sets something up when a `with` block starts and always cleans it up when the block ends, even if an exception is raised. You use them for files, locks, database transactions, temporary state and timers. Write your own either with a class that defines `__enter__` and `__exit__`, or, more easily, with a generator function decorated by `@contextlib.contextmanager`. Use `contextlib.ExitStack` when the number of resources is not known in advance.

## Core idea

### The problem: cleanup that must always happen

Some resources must be released: a file must be closed, a lock released, a database transaction committed or rolled back. The manual version uses `try`/`finally` (see [[errors-exceptions]]):

```python
f = open("data.txt")
try:
    data = f.read()
finally:
    f.close()          # runs whether or not read() raised
```

This is easy to forget or get wrong. The `with` statement packages the pattern:

```python
with open("data.txt") as f:
    data = f.read()
# f is closed here, no matter what happened inside
```

### The protocol

A **context manager** is any object with two special methods (see [[data-model-dunder]]):

- `__enter__(self)` runs when the block begins. Whatever it returns is bound to the name after `as`.
- `__exit__(self, exc_type, exc_value, traceback)` runs when the block ends, **always**. If the block finished normally, the three arguments are `None`. If an exception escaped the block, they describe it.

What `__exit__` returns controls the exception:

- Return a **falsy** value (`False`, `None`, nothing): the exception, if any, **propagates** normally after cleanup. This is the right default.
- Return a **truthy** value: the exception is **suppressed** and execution continues after the `with` block. Do this only when you mean it.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant CM as Context manager
  Code->>CM: __enter__()
  CM-->>Code: value for "as"
  Code->>Code: run the with body
  alt body raised an exception
    Code->>CM: __exit__(type, value, tb)
    CM-->>Code: True suppresses, False re-raises
  else body finished normally
    Code->>CM: __exit__(None, None, None)
  end
```

`with A() as a, B() as b:` is shorthand for nesting. Managers are entered left to right and exited in **reverse** order, like stacking and unstacking plates. Since Python 3.10 you can wrap several managers in parentheses across lines:

```python
with (
    open("in.txt") as src,
    open("out.txt", "w") as dst,
):
    dst.write(src.read())
```

### Writing a class-based context manager

Define the two methods. `__exit__` must not raise just because an exception arrived; its job is cleanup. Examples and a transaction sketch are in the Example section. Class-based managers are best when the manager holds state or needs to be reusable, or when you want to expose extra methods.

### Writing one with @contextmanager

`contextlib.contextmanager` turns a **generator function** (see [[iterators-generators]]) with a single `yield` into a context manager:

```python
from contextlib import contextmanager

@contextmanager
def tag(name):
    print(f"<{name}>")          # setup: runs on enter
    try:
        yield name.upper()      # the yielded value is bound by "as"
    finally:
        print(f"</{name}>")     # cleanup: runs on exit
```

- Everything before `yield` is the `__enter__` part.
- The value you yield becomes the `as` target.
- Everything after `yield` is the `__exit__` part.
- If the body raises, the exception is thrown into the generator **at the `yield` line**. Wrap the `yield` in `try`/`finally` so cleanup always runs. Without it, an exception in the body skips the code after `yield`.
- To suppress an exception, catch it around the `yield` with `except` and do not re-raise.

The decorated function can also be used as a **decorator** thanks to `ContextDecorator` (the object returned by `@contextmanager` supports `@tag("p")` on functions).

### Handy tools in contextlib

| Tool | Purpose |
| --- | --- |
| `suppress(*exceptions)` | Ignore the listed exceptions inside the block |
| `closing(thing)` | Call `thing.close()` on exit, for objects with `close()` but no `with` support |
| `redirect_stdout(f)` / `redirect_stderr(f)` | Temporarily send output to another file |
| `chdir(path)` (3.11+) | Temporarily change the working directory |
| `nullcontext(value)` | A do-nothing manager, handy for optional context managers |
| `ExitStack` | Manage a dynamic number of managers and callbacks |
| `ContextDecorator` | Base class to make a manager usable as a decorator |
| `aclosing`, `asynccontextmanager`, `AsyncExitStack` | Async counterparts |

### ExitStack: a dynamic number of resources

If you do not know at coding time how many files or connections you will open, a fixed `with` line cannot express it. **`ExitStack`** is a stack of cleanups that you add to at runtime and that are all executed, in reverse order, when the `with` block exits:

- `stack.enter_context(cm)` enters a context manager and registers its exit.
- `stack.callback(func, *args)` registers an arbitrary cleanup function.
- `stack.push(exit_func)` registers an `__exit__`-style callback.
- `stack.pop_all()` transfers everything to a new stack, so you can **conditionally** keep resources open after the block (for example, a constructor that opens several resources and must close them only if a later step fails).

If one cleanup raises, the remaining cleanups still run, and the exceptions are chained. This makes `ExitStack` the safest way to acquire several resources in a loop.

### Async context managers

In `asyncio` code (see [[asyncio]]), setup and cleanup may themselves need to wait on I/O, for example closing a network connection. An **async context manager** defines `async def __aenter__` and `async def __aexit__` and is used with **`async with`** inside an `async def` function. You can write one with `@contextlib.asynccontextmanager` on an `async def` generator, just like the sync version. A single `async with` can mix several managers, and `AsyncExitStack` is the async `ExitStack`.

### Resource cleanup patterns

The same idea shows up across the standard library and third-party packages:

- Files: `with open(...)` (see [[file-io]]).
- Locks and semaphores in `threading` and `asyncio` (see [[concurrency]]): `with lock:`.
- Database transactions: `with connection:` commits on success and rolls back on exception for `sqlite3`.
- Temporary files and directories: `tempfile.TemporaryDirectory()`.
- Test fixtures and mocks: `unittest.mock.patch(...)` and `pytest.raises(...)` (see [[testing-pytest]]).
- Timers, logging context, and "restore the previous setting" patterns.

## Explained simply

Think of **borrowing a library book with a return slip**. The moment you walk out the door (`__enter__`), the librarian stamps the book out and hands it to you. You read it inside the building (the `with` block). The book *must* go back on the shelf when you leave, whether you finished the chapter, got called away, or tripped over a chair (an exception). The `with` statement is a promise that the return desk (`__exit__`) is always visited.

The return slip also records *how* you left. If you left normally the slip is blank. If you tripped, the slip describes the accident. The librarian can either note it and let the accident continue to the manager (returning `False`) or say "no harm done, forget it" (returning `True`, suppressing the error). Most of the time you want the first option so problems are not hidden.

`@contextmanager` is a shortcut: instead of writing a form with two sections, you write one short story with a pause in the middle (`yield`): what to do before, `yield` while the reader is busy, and what to do after.

## Example

### Example 1: a class-based context manager and exception control

```python
class Demo:
    def __enter__(self):
        print("enter")
        return self                      # becomes the "as" value

    def __exit__(self, exc_type, exc_value, traceback):
        # exc_type is None when the block succeeded
        print("exit", exc_type.__name__ if exc_type else None, exc_value)
        return False                     # False/None: let exceptions propagate


with Demo() as d:
    print("body")

try:
    with Demo():
        raise ValueError("boom")         # __exit__ still runs first
except ValueError as e:
    print("caught", e)


class IgnoreKeyError:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return exc_type is KeyError      # True only for KeyError: suppress it


with IgnoreKeyError():
    {}["missing"]                        # raises KeyError, silently swallowed
print("continued after the block")
```

Expected output:

```text
enter
body
exit None None
enter
exit ValueError boom
caught boom
continued after the block
```

### Example 2: @contextmanager, suppress, nesting and a temporary directory change

```python
import os
from contextlib import contextmanager, suppress


@contextmanager
def tag(name):
    print(f"<{name}>")
    try:
        yield name.upper()               # value for "as"
    finally:
        print(f"</{name}>")              # runs even if the body raises


with tag("p") as shout:
    print(shout)

try:
    with tag("b"):
        raise RuntimeError("fail")
except RuntimeError:
    print("exception propagated; closing tag was still printed")


@contextmanager
def cd(path):
    old = os.getcwd()
    os.chdir(path)
    try:
        yield
    finally:
        os.chdir(old)                    # always restore the old directory


with cd("/tmp"):
    print(os.getcwd())
print(os.getcwd() != "/tmp")             # we are back where we started

# suppress: a tidy replacement for try/except/pass
with suppress(FileNotFoundError):
    os.remove("/tmp/this-file-does-not-exist")
print("no error raised")

# Multiple managers: exit order is the reverse of entry order
@contextmanager
def label(n):
    print("open", n)
    yield
    print("close", n)

with label(1), label(2):
    print("inside")
```

Expected output:

```text
<p>
P
</p>
<b>
</b>
exception propagated; closing tag was still printed
/tmp
True
no error raised
open 1
open 2
inside
close 2
close 1
```

### Example 3: ExitStack and an async context manager

```python
import asyncio
import tempfile
from contextlib import ExitStack, asynccontextmanager

# ExitStack: open a number of files that is only known at runtime
with tempfile.TemporaryDirectory() as tmp, ExitStack() as stack:
    files = [
        stack.enter_context(open(f"{tmp}/part{i}.txt", "w"))
        for i in range(3)
    ]
    stack.callback(print, "cleanup callback ran")     # extra cleanup step
    for i, f in enumerate(files):
        f.write(f"chunk {i}")
    print(all(not f.closed for f in files))           # all open inside
print(all(f.closed for f in files))                   # all closed after


# Async context manager built from an async generator
@asynccontextmanager
async def connection(name):
    print("open", name)
    try:
        yield name
    finally:
        print("close", name)


class Session:
    """Class-based version using the async protocol."""

    async def __aenter__(self):
        print("session start")
        return self

    async def __aexit__(self, exc_type, exc_value, tb):
        print("session end")
        return False


async def main():
    async with Session() as s, connection("db") as conn:  # async with
        await asyncio.sleep(0)                            # awaiting is allowed
        print("using", conn)


asyncio.run(main())
```

Expected output:

```text
True
cleanup callback ran
True
session start
open db
using db
close db
session end
```

## Pitfalls

- **Forgetting `try`/`finally` around `yield`.** In a `@contextmanager` generator, an exception raised in the body is thrown in at the `yield`. Code after a bare `yield` is skipped, so the cleanup never runs. Always wrap the `yield` in `try`/`finally`.
- **Accidentally suppressing exceptions.** Returning a truthy value from `__exit__` (for example `return exc_type is not None` or ending with `return True`) hides every error. Return `False`/`None` unless you deliberately handle a specific exception type.
- **Yielding more than once.** A `@contextmanager` generator must `yield` exactly once. Zero or two yields raise `RuntimeError`.
- **Reusing a one-shot manager.** Many context managers, including generator-based ones, cannot be entered twice. Create a new instance each time you need one.
- **Using the resource after the block.** `with open(p) as f:` closes `f` at the end; reading from it afterward raises `ValueError: I/O operation on closed file`. Finish all work inside the block or return the data.
- **Assuming `with` creates a new scope.** Names assigned inside the block (including the `as` name) remain defined afterward. Only the resource is cleaned up.
- **Blocking calls in async cleanup, or mixing sync and async.** `with` on an object that only defines `__aenter__` fails with a `TypeError` (it needs `async with`), and a blocking `time.sleep` in `__aexit__` stalls the event loop. Use the async APIs.

> **Note:** If `__exit__` itself raises a new exception while another is in flight, the new one replaces the original (the original is kept as `__context__`). Keep cleanup code simple and defensive, and use `ExitStack` when several cleanups must all run even if some fail.

## Revision questions

<details>
<summary>What do __enter__ and __exit__ receive and return, and what does a truthy return from __exit__ mean?</summary>

`__enter__` takes only `self` and returns the value bound by `as`. `__exit__` receives the exception type, value and traceback (all `None` if the block succeeded). If `__exit__` returns a truthy value, the exception is suppressed and execution continues after the `with` block; if it returns a falsy value or `None`, the exception propagates after the cleanup has run.

</details>

<details>
<summary>How does a generator decorated with @contextmanager map onto the context manager protocol?</summary>

Code before the `yield` runs as `__enter__`, the yielded value becomes the `as` target, and code after the `yield` runs as `__exit__`. If the body raises, the exception is raised at the `yield` expression inside the generator, so cleanup that must always run belongs in a `finally` block around the `yield`. The generator must yield exactly once.

</details>

<details>
<summary>In what order are multiple context managers in one with statement exited?</summary>

In reverse order of entry (last in, first out). In `with A() as a, B() as b:`, `A` is entered first and exited last. Since Python 3.10 the managers can be wrapped in parentheses to span several lines.

</details>

<details>
<summary>When would you use ExitStack?</summary>

When the number of resources is only known at runtime (for example opening every file from a list), when you need to register ad-hoc cleanup callbacks, or when a function should close several resources only on failure and hand them over on success via `pop_all()`. It guarantees that all registered cleanups run in reverse order, even if some of them raise.

</details>

<details>
<summary>What is an async context manager and when do you need one?</summary>

It is an object with `__aenter__` and `__aexit__` coroutine methods, used with `async with`. You need one when acquiring or releasing the resource requires awaiting, such as opening and closing a network connection or an async database transaction. You can write one with `@contextlib.asynccontextmanager` on an async generator.

</details>

<details>
<summary>Why is `with suppress(FileNotFoundError): os.remove(path)` preferable to a bare try/except/pass?</summary>

It names exactly which exception is ignored, is shorter, and cannot accidentally swallow other errors the way a bare `except:` can. The scope of the suppression is limited to the lines inside the block.

</details>

## Related

- [[errors-exceptions]] for `try`, `except` and `finally`, which `with` builds on
- [[file-io]] for the most common context manager, `open()`
- [[iterators-generators]] for the generators that power `@contextmanager`
- [[asyncio]] for coroutines and the event loop behind `async with`
- [[decorators]] for how `ContextDecorator` lets a manager double as a decorator
- [[logging-python]] for logging exceptions and cleanup problems safely
- [[data-model-dunder]] for the special-method protocols
