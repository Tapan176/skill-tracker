---
title: "Errors and exceptions"
summary: "How Python signals and handles errors: try/except/else/finally, raising and chaining, custom exception classes, context managers with `with`, and exception groups for many errors at once."
parent: null
order: 40
level: beginner
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/tutorial/errors.html
  - https://docs.python.org/3/library/exceptions.html
  - https://docs.python.org/3/reference/compound_stmts.html#the-try-statement
  - https://docs.python.org/3/library/contextlib.html
  - https://peps.python.org/pep-0654/
  - https://peps.python.org/pep-0343/
---

## TL;DR

When something goes wrong, Python **raises** an **exception**: an object describing the problem that travels up the call stack until some code **catches** it with `try`/`except`, or the program stops with a **traceback**. Catch only errors you can actually handle, as specifically as possible; use `else` for the success path and `finally` (or better, a `with` block) for cleanup. Define your own exception classes so callers can tell your errors apart, and chain them with `raise ... from e` so the original cause is never lost.

## Explained simply

### The problem, before any jargon

Programs constantly meet situations they cannot handle on the spot: a user types "abc" where a number was expected, a file is missing, a network call times out. The function that notices the problem is often the wrong place to decide what to do about it. `int("abc")` has no idea whether your program should ask the user again, use a default, or give up.

So Python separates the two jobs. The code that hits the problem **raises an exception**: it creates an object describing what went wrong and stops what it was doing. Code further up, which knows the bigger picture, can **catch** that object and decide. If nobody catches it, the program stops and prints a report. Without this mechanism, every function would have to return special "it failed" values and every caller would have to check them, which people forget.

### The picture to keep in your head

Picture a restaurant kitchen with a chain of command: junior cook, sous-chef, head chef.

- A junior cook discovers the fish is off. They cannot fix it, so they stop cooking that dish and shout a specific complaint up the line. Shouting is **raising**. The complaint itself is the **exception**, an object such as `ValueError` or `FileNotFoundError` that carries a message.
- The complaint travels upward until someone says "I know what to do with that". That person **catches** it with a `try`/`except` block. Travelling upward through callers, each one stopping mid-task, is called **propagating** (or unwinding the stack).
- If it reaches the top and nobody handles it, the restaurant closes for the night: the program exits and prints a **traceback**, the record of who passed the problem to whom, ending with the line that failed. Read it from the bottom up.
- Complaint forms come in families. "Missing ingredient" is a kind of "supply problem". In Python, `KeyError` is a kind of `LookupError`, which is a kind of `Exception`. A handler for the family catches every member. This family tree is the **exception hierarchy**.
- Some rules apply whatever happens: "turn the gas off before you leave the station". That is the **`finally`** clause. Even better is a cooker that switches itself off when you walk away: a **context manager**, used with `with open(path) as f:`, which closes the file however the block ends.
- You can print your own complaint forms, like `FishSpoiledError`. That is a **custom exception**: a class that inherits from `Exception`. When you replace a low-level complaint with your own, you staple the original to it with `raise MyError(...) from e`. That staple is **exception chaining**.

Note that a **syntax error** (a missing colon, an unclosed bracket) is not part of this picture: Python cannot even read the recipe, so nothing runs at all.

### Step by step: tracing try, except, else and finally

```python
def read_port(text):
    return int(text)              # raises ValueError for "abc"

def load(text):
    try:
        port = read_port(text)
    except ValueError:
        print("bad port, using 8000")
        port = 8000
    else:
        print("port ok")
    finally:
        print("load finished")
    return port

print(load("8080"))
print(load("abc"))
```

First call, `load("8080")`:

1. `try` calls `read_port("8080")`, which returns the integer 8080. No exception.
2. Because `try` finished cleanly, `except` is skipped and **`else`** runs: prints `port ok`.
3. **`finally`** always runs: prints `load finished`.
4. `return port` returns 8080, and the outer `print` shows `8080`.

Second call, `load("abc")`:

1. `try` calls `read_port("abc")`. Inside it, `int("abc")` raises `ValueError`. `read_port` has no `try`, so it stops immediately and the exception propagates to `load`.
2. Python checks the `except` clauses of `load` from top to bottom. `except ValueError` matches, so it runs: prints `bad port, using 8000`, sets `port = 8000`.
3. `else` is skipped, because there was an exception.
4. `finally` runs: prints `load finished`.
5. `return port` returns 8000.

| Call | try outcome | except | else | finally | Returns |
| --- | --- | --- | --- | --- | --- |
| `load("8080")` | ok | skipped | runs | runs | 8080 |
| `load("abc")` | ValueError | runs | skipped | runs | 8000 |

Output:

```text
port ok
load finished
8080
bad port, using 8000
load finished
8000
```

If `load` had caught `KeyError` instead, nothing would match, `finally` would still print `load finished`, and the `ValueError` would continue up to the top and end the program with a traceback.

### Why each clause exists

- **`try`** holds only the risky line. Keep it short: if you wrap twenty lines, an unrelated error on line 15 gets treated as the one you meant.
- **`except`** lists the exact types you can actually deal with. Put specific types before general ones, because the first match wins.
- **`else`** holds the success path, so its own mistakes are not caught by the `except` meant for the risky line.
- **`finally`** releases things (files, locks, connections). Most of the time a `with` block does this for you more safely.

### Catching wide or narrow

`except Exception:` is the widest catch you should normally write. A bare `except:` also catches `KeyboardInterrupt` (Ctrl+C) and `SystemExit`, so the user can no longer stop the program. Writing `except Exception: pass` is worse: it hides real bugs silently. A good rule: catch an exception only where you can do something useful (retry, fall back, add context, tell the user). Everywhere else, let it propagate.

Python style also prefers to just try the operation and handle failure ("easier to ask forgiveness than permission") rather than check first. Checking `exists()` and then calling `open()` can still fail if the file is deleted in between.

### Many errors at once

Sometimes several independent things fail together, such as three of twenty downloads, or several bad fields in one form. Since Python 3.11 you can bundle them in an **`ExceptionGroup`** and handle each kind with **`except*`**, where several handlers can each run for the same group.

### How to spot it

- A traceback ending in `ValueError`, `KeyError` or `FileNotFoundError`: read the last line for the type and message, then the lines above for where it came from.
- "The above exception was the direct cause of the following exception": chaining with `from` was used on purpose.
- "During handling of the above exception, another exception occurred": your `except` block itself failed, which usually means a bug in the handler.
- A program that "runs but does nothing" may be swallowing errors with a broad `except`.
- Any time you open a file, lock or connection, reach for `with`.

## Core idea

### Syntax errors versus exceptions

A **syntax error** means Python could not even parse your file (a missing colon, an unclosed bracket). Nothing runs. An **exception** happens while the program is running: dividing by zero, opening a file that does not exist, calling a method on `None`. Exceptions are objects, instances of classes like `ZeroDivisionError` or `FileNotFoundError`, and you can catch them.

### What happens when an exception is raised

When a line raises, Python stops executing the current function immediately and looks for an enclosing `try` block whose `except` clause matches the exception's type. If the current function has none, the exception **propagates**: the function exits and Python searches in its caller, then the caller's caller, and so on. This process is called **unwinding the stack**. If nothing catches it, Python prints a **traceback** (the list of calls from the outermost to the line that failed, read it bottom-up) and the program exits with a non-zero status.

```mermaid
sequenceDiagram
  participant M as main
  participant L as load_config
  participant J as json.loads
  M->>L: call
  L->>J: call
  J-->>L: raises JSONDecodeError
  Note over L: no matching except here
  L-->>M: exception propagates
  Note over M: except ConfigError handles it
```

### The four clauses of `try`

| Clause | Runs when | Typical use |
| --- | --- | --- |
| `try:` | always, first | the code that might fail, kept as short as possible |
| `except SomeError as e:` | an exception of that type (or a subclass) was raised in `try` | recover, log, translate into another error |
| `else:` | `try` finished **without** an exception | the success path, kept out of `try` so its own errors are not caught by mistake |
| `finally:` | always, last: after success, after a handled error, after an unhandled error, even after `return` | release resources (close, unlock) |

You can have several `except` clauses; Python checks them top to bottom and runs the **first** match, so put specific types before general ones. One clause can catch several types: `except (KeyError, IndexError):`. Since Python 3.14 the parentheses are optional when there is no `as` (PEP 758), but the parenthesised form works in every version.

```mermaid
flowchart TD
  T[try block] -->|no error| E[else block]
  T -->|error matches| X[except block]
  T -->|error does not match| F2["finally, then propagate"]
  E --> F[finally block]
  X --> F
  F --> N[continue after try]
```

### The exception hierarchy

Every exception class inherits from `BaseException`. Almost everything you will ever catch inherits from its subclass `Exception`. A few classes sit outside `Exception` on purpose: `KeyboardInterrupt` (Ctrl+C), `SystemExit` (raised by `sys.exit()`) and `GeneratorExit`. That is why `except Exception:` is the widest catch you should normally write: it leaves Ctrl+C and clean exits working.

| Family | Examples | Typical cause |
| --- | --- | --- |
| `ArithmeticError` | `ZeroDivisionError`, `OverflowError` | bad maths |
| `LookupError` | `KeyError`, `IndexError` | missing dict key or list index |
| `OSError` | `FileNotFoundError`, `PermissionError`, `TimeoutError`, `ConnectionError` | the operating system said no |
| `ValueError` | `UnicodeDecodeError`, `json.JSONDecodeError` | right type, wrong value |
| `TypeError` | | wrong type, e.g. `"a" + 1` |
| `AttributeError`, `NameError` | | typo or `None` where an object was expected |

Because `except LookupError:` also catches `KeyError` and `IndexError`, the hierarchy lets you choose how broad a net to cast.

### Raising, re-raising and chaining

`raise ValueError("age must be positive")` creates and raises an exception. Inside an `except` block, a bare `raise` re-raises the current exception unchanged, which is how you log something and still let it propagate.

When you catch a low-level error and raise a higher-level one, use **exception chaining**: `raise ConfigError("bad config") from e`. The new exception's `__cause__` attribute points to the original, and the traceback shows both, joined by "The above exception was the direct cause of the following exception". If you raise inside an `except` block without `from`, Python still links them through `__context__` but prints "During handling of the above exception, another exception occurred", which suggests a bug in your handler. `raise NewError() from None` hides the original deliberately.

### Custom exceptions

A **custom exception** is just a class inheriting from `Exception` (or a more specific built-in). Libraries usually define one **base exception** per package (`requests.RequestException`, `sqlite3.Error`) with specific subclasses, so callers can catch everything from your library with one clause or pick precise cases. You can add attributes (an HTTP status, a field name) to carry structured data, not only a message.

### EAFP versus LBYL

**LBYL** ("look before you leap") checks first: `if key in d: value = d[key]`. **EAFP** ("easier to ask forgiveness than permission") just tries and handles failure: `try: value = d[key] except KeyError: ...`. Python style leans towards EAFP, especially for files and networks, where the check and the action can race: a file can be deleted between `exists()` and `open()`.

### Context managers and `with`

A **context manager** is an object that sets something up when a block starts and tears it down when the block ends, whatever happened inside. The `with` statement drives it: it calls `__enter__()` at the start (whatever it returns is bound by `as`) and `__exit__(exc_type, exc, traceback)` at the end. If `__exit__` returns `True`, the exception is swallowed; otherwise it continues propagating. `with open(path) as f:` guarantees the file is closed, which is the same as a `try`/`finally` but shorter and impossible to forget.

You can write one as a class with those two methods, or as a generator function decorated with `@contextlib.contextmanager`: code before `yield` is setup, code after is teardown. `contextlib` also gives you `suppress(SomeError)` to ignore an expected error, `ExitStack` to manage a dynamic number of resources, and `closing()` for objects that only have `.close()`.

### Exception groups (Python 3.11+)

Sometimes several independent things fail at once: five of twenty concurrent downloads, or three fields in one form. An **`ExceptionGroup`** (PEP 654) bundles several exceptions into one. You handle it with **`except*`**, which picks out the matching exceptions from the group; several `except*` clauses can each run for the same group. `asyncio.TaskGroup` raises exception groups, so you will meet them in [[asyncio]]. Python 3.11 also added `e.add_note("extra context")`, which attaches lines that the traceback prints under the message.

## Example

### 1. try, except, else, finally in order

```python
def parse_age(text: str) -> int:
    try:
        age = int(text)                 # the only line that may raise ValueError
    except ValueError:
        print(f"  {text!r} is not a number")
        return -1
    else:
        print(f"  parsed {age}")        # runs only if no exception happened
        return age
    finally:
        print("  done")                 # always runs, even after a return

for t in ["42", "forty"]:
    print(t)
    parse_age(t)
```

```text
42
  parsed 42
  done
forty
  'forty' is not a number
  done
```

Notice that `finally` prints "done" after both `return` statements: it runs on the way out no matter what.

### 2. Custom exceptions and chaining

A small config loader with its own exception family. Callers can catch the precise `MissingKeyError` (and read its `.key`), or the broader `ConfigError` for anything config-related.

```python
import json

class ConfigError(Exception):
    """Base class for all configuration problems in this app."""

class MissingKeyError(ConfigError):
    def __init__(self, key: str):
        super().__init__(f"missing required key: {key}")   # sets the message
        self.key = key                                     # structured data for callers

def load_config(text: str) -> dict:
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ConfigError("config is not valid JSON") from e   # keep the original cause
    for key in ("host", "port"):
        if key not in data:
            raise MissingKeyError(key)
    return data

for text in ['{"host": "a", "port": 1}', '{"host": "a"}', "{oops"]:
    try:
        print(load_config(text))
    except MissingKeyError as e:          # specific first
        print("Missing:", e.key)
    except ConfigError as e:              # then the general family
        print("Config problem:", e, "| caused by:", type(e.__cause__).__name__)

load_config("{oops")                      # uncaught: see the chained traceback
```

```text
{'host': 'a', 'port': 1}
Missing: port
Config problem: config is not valid JSON | caused by: JSONDecodeError
Traceback (most recent call last):
  File "config.py", line 13, in load_config
    data = json.loads(text)
  ...
json.decoder.JSONDecodeError: Expecting property name enclosed in double quotes: line 1 column 2 (char 1)

The above exception was the direct cause of the following exception:

Traceback (most recent call last):
  File "config.py", line 29, in <module>
    load_config("{oops")
  File "config.py", line 15, in load_config
    raise ConfigError("config is not valid JSON") from e
ConfigError: config is not valid JSON
```

### 3. Writing your own context managers

A class-based timer and a generator-based "transaction" that commits on success and rolls back on error. Both run their cleanup even when the block fails.

```python
import time
from contextlib import contextmanager, suppress
from pathlib import Path


class Timer:
    """Class-based context manager: measures how long the block took."""
    def __enter__(self):
        self.start = time.perf_counter()
        return self                      # bound to the name after "as"

    def __exit__(self, exc_type, exc, tb):
        self.elapsed = time.perf_counter() - self.start
        status = "failed" if exc_type else "ok"
        print(f"block {status} after {self.elapsed:.2f}s")
        return False                     # False: do not swallow the exception


@contextmanager
def transaction(log: list[str]):
    """Generator-based context manager: commit on success, roll back on error."""
    log.append("BEGIN")
    try:
        yield log                        # the with-block runs at this point
    except Exception:
        log.append("ROLLBACK")
        raise                            # re-raise so the caller still sees the error
    else:
        log.append("COMMIT")


with Timer():
    time.sleep(0.1)

log: list[str] = []
with transaction(log):
    log.append("INSERT 1")

try:
    with Timer(), transaction(log):      # two context managers in one with
        log.append("INSERT 2")
        raise RuntimeError("disk full")
except RuntimeError as e:
    print("caught:", e)

print(log)

with suppress(FileNotFoundError):        # ignore one specific, expected error
    Path("does-not-exist.tmp").unlink()
print("cleanup finished")
```

```text
block ok after 0.10s
block failed after 0.00s
caught: disk full
['BEGIN', 'INSERT 1', 'COMMIT', 'BEGIN', 'INSERT 2', 'ROLLBACK']
cleanup finished
```

Managers in one `with` exit in reverse order: the transaction rolled back first, then the timer reported.

### 4. Real world: report every validation error at once

Stopping at the first bad field is annoying for users. Collect all problems into an `ExceptionGroup` and handle each kind with `except*` (Python 3.11+).

```python
def validate(row: dict) -> None:
    errors = []
    if row.get("email", "").count("@") != 1:
        errors.append(ValueError(f"bad email: {row.get('email')!r}"))
    if not isinstance(row.get("age"), int):
        errors.append(TypeError(f"age must be int, got {type(row.get('age')).__name__}"))
    if errors:
        raise ExceptionGroup(f"row {row.get('id')} invalid", errors)

rows = [
    {"id": 1, "email": "a@x.io", "age": 30},
    {"id": 2, "email": "nope", "age": "thirty"},
    {"id": 3, "email": "c@x.io", "age": None},
]

for row in rows:
    try:
        validate(row)
        print(f"row {row['id']} ok")
    except* ValueError as eg:            # receives a group of only the ValueErrors
        for e in eg.exceptions:
            print(f"  value problem: {e}")
    except* TypeError as eg:             # runs too, for the TypeErrors in the same group
        for e in eg.exceptions:
            e.add_note(f"while validating row {row['id']}")   # extra context, 3.11+
            print(f"  type problem: {e} ({e.__notes__[0]})")
```

```text
row 1 ok
  value problem: bad email: 'nope'
  type problem: age must be int, got str (while validating row 2)
  type problem: age must be int, got NoneType (while validating row 3)
```

Row 2 triggered both handlers from a single raise, which a normal `except` chain cannot do.

## Pitfalls

- **Bare `except:` or `except BaseException:`.** These also catch `KeyboardInterrupt` and `SystemExit`, so Ctrl+C stops working and bugs vanish. Catch the narrowest type you can handle, and at most `except Exception:` at the top level of a program, where you log and exit.
- **Swallowing errors silently.** `except Exception: pass` hides real bugs for months. If you truly expect and want to ignore one error, use `contextlib.suppress(ThatError)` so the intent is explicit; otherwise log with `logger.exception(...)`, which records the traceback.
- **A huge `try` block.** Wrapping twenty lines means an unrelated `KeyError` on line 15 is handled as if it were the error you meant. Keep only the risky call in `try`, and put the rest in `else`.
- **Losing the original cause.** `raise MyError(str(e))` throws away the original traceback. Write `raise MyError("...") from e`.
- **`return` inside `finally`.** It silently discards any in-flight exception and overrides earlier returns. Python 3.14 emits a `SyntaxWarning` for `return`, `break` or `continue` in `finally` (PEP 765). Keep `finally` for cleanup only.
- **Wrong order of `except` clauses.** `except Exception` before `except ValueError` means the second clause never runs. Specific first, general last.
- **Using exceptions for normal control flow in hot loops.** Raising is cheap in modern Python but not free, and it obscures intent. `dict.get(key, default)` is clearer than a try/except for "maybe missing" lookups.
- **Forgetting cleanup.** Opening files, locks, or connections without `with` leaks them when an error occurs. If an object supports `with`, use it.

> **Note:** Only catch an exception where you can do something useful about it (retry, use a fallback, add context, report it to the user). Everywhere else, let it propagate: a clear crash with a traceback is far easier to debug than a program that continued in a broken state.

## Revision questions

<details>
<summary>In what order do `try`, `except`, `else` and `finally` run, and when does `else` run?</summary>

`try` runs first. If it raises a matching exception, that `except` runs; if it completes without raising, `else` runs. `finally` runs last in every case, including after a `return` or an unhandled exception.

</details>

<details>
<summary>Why is `except Exception:` preferred over a bare `except:`?</summary>

A bare `except:` catches `BaseException`, which includes `KeyboardInterrupt` and `SystemExit`, so the user cannot stop the program with Ctrl+C and `sys.exit()` can be blocked. `Exception` excludes those control-flow exceptions.

</details>

<details>
<summary>What is the difference between `raise NewError() from e` and raising `NewError()` inside an `except` block without `from`?</summary>

With `from e`, `__cause__` is set and the traceback says the first error was the direct cause, signalling a deliberate translation. Without it, Python sets `__context__` and prints "During handling of the above exception, another exception occurred", which reads like an accidental second failure. `from None` suppresses the link.

</details>

<details>
<summary>What would happen if a context manager's `__exit__` returned `True` for every exception?</summary>

Every exception raised inside the `with` block would be silently swallowed and execution would continue after the block, hiding bugs. That is why `__exit__` should normally return `False` (or `None`) and only suppress specific, expected errors, as `contextlib.suppress` does.

</details>

<details>
<summary>When would you use an `ExceptionGroup` and `except*` instead of a normal exception?</summary>

When several independent operations can fail at the same time and you want to report or handle all failures, for example concurrent tasks in an `asyncio.TaskGroup` or validation of many fields. `except*` lets several handlers each process their matching subset of the group.

</details>

<details>
<summary>Practical: write `safe_divide(a, b)` that returns `None` for division by zero, re-raises anything else with a note, and always prints "attempted".</summary>

```python
def safe_divide(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        return None
    except Exception as e:
        e.add_note(f"inputs were {a!r} and {b!r}")
        raise
    finally:
        print("attempted")

print(safe_divide(6, 3))   # attempted, then 2.0
print(safe_divide(1, 0))   # attempted, then None
```

</details>

## Related

- [[functions-and-scope]]
- [[file-io]]
- [[asyncio]]
- [[testing-pytest]]
- [[golang/error-handling-go]]
- [[nodejs/async-patterns]]
