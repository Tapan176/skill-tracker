---
title: "Logging in Python"
summary: "Use the logging module properly: loggers, levels, handlers, formatters, the logger hierarchy and propagation, basicConfig vs dictConfig, logging exceptions with tracebacks, JSON structured logs, and mistakes like print debugging or configuring the root logger in a library."
parent: errors-exceptions
order: 20
level: intermediate
tags: [python, logging, debugging, observability, errors]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/logging.html
  - https://docs.python.org/3/howto/logging.html
  - https://docs.python.org/3/howto/logging-cookbook.html
  - https://docs.python.org/3/library/logging.config.html
---

## TL;DR

The standard `logging` module records what your program is doing, with a **level** (DEBUG, INFO, WARNING, ERROR, CRITICAL), a message, and a destination you can change without editing the code that logs. In every module create `logger = logging.getLogger(__name__)` and call `logger.info("user %s logged in", user)`. Configure handlers and formats **once, in the application entry point** (with `basicConfig` or `dictConfig`), never inside a library. Use `logger.exception(...)` inside `except` blocks to capture the traceback.

## Explained simply

### The problem, before any jargon

When a program misbehaves at 3 a.m. on a server, you cannot watch it. All you have is what it wrote down while it ran. Most beginners write those notes with `print`. That works on your laptop, then falls apart in real use:

- Every message looks the same: you cannot tell "user logged in" from "payment failed".
- There is no time, no file name, no line number.
- You cannot turn the chatty messages off in production without deleting lines of code, and then you cannot turn them back on when you need them.
- Everything goes to the screen. You cannot also send it to a file, or to a log service your team searches.

Python's built-in `logging` module solves this by splitting the job in two. Code all over the program **produces** messages, each tagged with how important it is. One central place **decides** which messages to keep, where to send them, and what they look like. You change the second part without touching the first.

### The picture to keep in your head

Think of a newsroom.

- **Reporters** write notes all day. In code, a reporter is a **logger**, the object you call: `logger.info("...")`. Each module gets its own, created with `logging.getLogger(__name__)`, so its name matches the module, such as `app.db`.
- Every note carries an importance stamp, its **level**. From least to most serious: `DEBUG` (10), `INFO` (20), `WARNING` (30), `ERROR` (40), `CRITICAL` (50). The numbers matter because filtering is just "is this number high enough?".
- A note, once written, becomes a **LogRecord**: the message plus the time, the logger name, the line number and any error details.
- Reporters sit in departments that form a tree by name: `app.db` belongs to `app`, which belongs to the top of the building, the **root logger**. A note filed in `app.db` is passed **up** the tree to each department's mail desk. This is **propagation**.
- The **mail room** is the set of **handlers**. Each handler sends notes to one destination: the console, a file, a file that starts fresh when it gets big (`RotatingFileHandler`), a network service.
- The **style desk** is a **formatter**: it turns each note into the final line, for example `WARNING:app.db:slow query`, or into JSON.
- A department head can say "no notes below INFO from my people": a **logger level**. The mail room can say "only ERROR and above go to the pager": a **handler level**. A note must pass both.
- If a department sets no level of its own (`NOTSET`), it follows its parent's rule. The rule it ends up with is its **effective level**.

Where the picture breaks: propagation is a free ride upward. Once a note passes its own reporter's level check, parent loggers' levels are **not** checked again; only each handler's level is.

### Step by step: which lines actually appear

```python
import logging, sys

logging.basicConfig(level=logging.INFO,
                    format="%(levelname)s:%(name)s:%(message)s",
                    stream=sys.stdout)
log = logging.getLogger("app.db")

log.debug("cache miss for id %d", 42)
log.info("connected to %s", "primary")
log.warning("slow query: %.1f s", 2.5)
logging.getLogger("app").setLevel(logging.DEBUG)
log.debug("cache miss for id %d", 42)
```

`basicConfig` sets the root logger's level to INFO and attaches one console handler to it. Neither `app.db` nor `app` has a level of its own yet.

| Call | Record level | Effective level of `app.db` | Passes? | Printed |
| --- | --- | --- | --- | --- |
| `debug` | 10 | 20 (borrowed from root) | no | nothing |
| `info` | 20 | 20 | yes | `INFO:app.db:connected to primary` |
| `warning` | 30 | 20 | yes | `WARNING:app.db:slow query: 2.5 s` |
| set `app` to DEBUG | | now 10 (borrowed from `app`) | | |
| `debug` | 10 | 10 | yes | `DEBUG:app.db:cache miss for id 42` |

In every row that passed, the record travelled up from `app.db` through `app` to root and was written by root's handler. One line of configuration made a whole package verbose, while other libraries (still borrowing root's INFO) stayed quiet. Notice also the arguments: `"%d", 42` instead of an f-string. The text is only assembled if the record passes, so suppressed DEBUG calls cost almost nothing.

### Who configures, and when

There are two kinds of code. An **application** is the program you run. A **library** is code others import. The rule is simple:

- Libraries create loggers with `getLogger(__name__)`, log freely, and attach at most a `NullHandler` (a handler that discards everything, so nothing appears unless the application asks for it). They never call `basicConfig` or touch the root logger.
- The application configures logging **once**, at the start of `main()`. `basicConfig(...)` is enough for scripts; it only works the first time it is called, unless you pass `force=True`. Larger programs use `logging.config.dictConfig(...)` with a dictionary that names formatters, handlers and loggers. Always set `"disable_existing_loggers": False` in it, or loggers created during imports are silently switched off.

If a library breaks this rule, users get duplicate lines and settings they cannot override.

### Logging errors with the full story

Inside an `except` block, call `logger.exception("what failed")`. It logs at ERROR and attaches the **traceback**, the chain of function calls that led to the error. Log the exception where you actually handle it. Logging and re-raising at every layer prints the same traceback five times.

### Logs for machines

Log search tools index fields, not sentences. **Structured logging** writes each record as one JSON object per line, such as `{"level": "INFO", "logger": "svc", "msg": "started", "port": 8080}`. You get there with a custom formatter that builds a dictionary, or a library like `structlog`, and pass extra fields through `extra={...}`.

### How to spot it

- `logger.info(...)` prints nothing: nobody configured logging, and the default root level is WARNING.
- Every line appears twice: a handler attached to both a child logger and root while propagation is on, or `basicConfig` called in a library and again in the app.
- A module's logs vanished after configuration: `disable_existing_loggers` was left at its default `True`.
- Error logs with no traceback: `logger.error(str(e))` instead of `logger.exception(...)`.
- `print(` scattered through production code: move it to `logger.debug` or `logger.info`.
- Slow hot loops: f-strings in DEBUG calls built even when DEBUG is off.

## Core idea

### Why not just print?

`print` writes text to standard output and nothing else. It has no severity, no timestamp, no module name, cannot be turned off without deleting lines, and cannot be sent to a file or a log service. `logging` separates two concerns:

1. **Producing** log records (done by the code everywhere, by calling a logger).
2. **Deciding what to do** with them (done once, by configuration): which severity to keep, where to write, and how to format.

This separation is why libraries can log freely, and applications decide what is shown.

### The five pieces

| Piece | Role |
| --- | --- |
| **Logger** | The object your code calls (`logger.info(...)`). Has a name and a level. |
| **LogRecord** | The data created per call: message, level, time, module, line, exception info. |
| **Handler** | Sends records to a destination: console, file, rotating file, syslog, HTTP... |
| **Formatter** | Turns a record into the final text (or JSON). |
| **Filter** | Optional extra rule to drop or enrich records. |

```mermaid
flowchart LR
  C["logger.info call"] --> L{"Logger level<br/>check"}
  L -- "passes" --> R["LogRecord"]
  R --> H1["Handler: console"]
  R --> H2["Handler: file"]
  H1 --> F1["Formatter"]
  H2 --> F2["Formatter"]
  L -- "too low" --> X["Dropped"]
```

### Levels

Each record has a numeric **level**. A logger or handler ignores records below its own level.

| Level | Number | Use for |
| --- | --- | --- |
| `DEBUG` | 10 | Detailed diagnostic information for developers |
| `INFO` | 20 | Normal events: service started, job finished |
| `WARNING` | 30 | Something unexpected, but the program carries on (the default threshold) |
| `ERROR` | 40 | An operation failed |
| `CRITICAL` | 50 | The program may be unable to continue |

The default level of the root logger is `WARNING`, so `info` and `debug` calls print nothing until you configure a lower level. A new logger's level is `NOTSET`, meaning "ask my parent".

### Logger hierarchy and propagation

Logger names are dot-separated and form a **tree**. `getLogger("app.db")` is a child of `getLogger("app")`, which is a child of the **root logger** (`getLogger()` with no name). Two rules do the heavy lifting:

- **Effective level**: if a logger's level is `NOTSET`, it uses its nearest ancestor's level.
- **Propagation**: after a logger's own handlers run, the record is passed **up** to the parent's handlers (unless `propagate = False`). The *level of the ancestor logger is not checked again* on the way up; only each handler's own level is.

So the usual pattern is: libraries and modules create loggers named `__name__` and attach **no handlers**, and the application attaches handlers to the root logger (or a top-level package logger) once. Everything propagates to them.

```mermaid
flowchart BT
  A["app.db.queries"] --> B["app.db"]
  B --> C["app"]
  C --> D["root logger<br/>handlers live here"]
```

### Loggers, `__name__` and modules

Calling `logging.getLogger(name)` twice with the same name returns the **same object**, so there is no need to pass loggers around. Using `__name__` gives you a logger per module that mirrors your package structure, so you can later say "make `myapp.db` verbose but keep everything else quiet". See [[modules-packages]].

### Log with lazy formatting

```python
logger.info("processed %d rows in %.2fs", count, seconds)   # preferred
logger.info(f"processed {count} rows in {seconds:.2f}s")    # works, but eager
```

With `%`-style arguments the string is only built if the record is actually emitted. An f-string is built every time, even for suppressed DEBUG calls. For hot paths guard expensive arguments with `if logger.isEnabledFor(logging.DEBUG):`. Linters often flag f-strings in logging calls for this reason.

### Handlers you will actually use

- `StreamHandler()` writes to `sys.stderr` (or any stream you pass).
- `FileHandler("app.log")` writes to a file.
- `RotatingFileHandler` and `TimedRotatingFileHandler` (in `logging.handlers`) start a new file by size or time, so logs do not grow forever.
- `NullHandler()` does nothing; it is what a library should attach so that, when the application has not configured logging, nothing is emitted and no warning appears.
- `QueueHandler` and `QueueListener` move slow handlers (network, disk) to a background thread. This matters for performance in [[concurrency]] heavy code.

Handlers can have their own level and formatter, so you can send everything to a file and only warnings to the console.

### Formatters

A **formatter** uses `%`-style placeholders called LogRecord attributes:

```text
%(asctime)s %(levelname)-8s %(name)s:%(lineno)d  %(message)s
```

Useful attributes: `asctime` (time), `levelname`, `name` (logger name), `module`, `funcName`, `lineno`, `process`, `thread`, `message`. The `datefmt` argument controls the time format, and `style="{"` lets you use `{levelname}` placeholders instead.

### Configuring: basicConfig versus dictConfig

`logging.basicConfig(level=..., format=..., handlers=...)` is a one-call setup for the **root logger**. It only has an effect the first time (it does nothing if the root logger already has handlers, unless you pass `force=True`). It is perfect for scripts and small apps.

For real applications use **`logging.config.dictConfig(config_dict)`**: a dictionary (often loaded from YAML or JSON) that declares formatters, handlers and loggers in one place. Key fields:

- `version`: must be `1`.
- `disable_existing_loggers`: set to `False`, otherwise loggers created before the call (for example in modules already imported) are silently disabled.
- `formatters`, `handlers`, `loggers`, `root`: the pieces and how they connect. A handler refers to its formatter by name, and a logger refers to handlers by name.

Do the configuration **once, as early as possible in the program entry point** (`main()` or `if __name__ == "__main__":`), not at import time of a library module.

### Logging exceptions

Inside an `except` block, use `logger.exception("message")`. It logs at `ERROR` level and appends the **traceback** (the chain of calls that led to the error). It is equivalent to `logger.error("message", exc_info=True)`. You can pass `exc_info=True` to any level (a WARNING with a traceback is handy for retries). Calling it outside an `except` block produces `NoneType: None` instead of a traceback.

Do not log an exception and then re-raise it at every layer; the same traceback is printed repeatedly. Log where you **handle** the error, and let it propagate through layers that cannot do anything about it. See [[errors-exceptions]].

### Structured and JSON logging

Plain text lines are hard for machines to search. **Structured logging** emits each record as key-value data, typically one JSON object per line, which log tools (Elasticsearch, Loki, CloudWatch, Datadog) can index. There are two approaches:

1. Write a custom `Formatter` subclass that builds a dict (see Example 3) and dumps it with `json.dumps`. Extra fields come from the `extra={...}` argument, which sets attributes on the record.
2. Use a library such as `python-json-logger` or `structlog`.

Never `extra` a key that clashes with a built-in record attribute like `message` or `name`; Python raises `KeyError`.

### Common mistakes with library code

A **library** is code others import. It should:

- create loggers with `getLogger(__name__)` and use them;
- add only a `NullHandler` to its top-level logger;
- **never** call `basicConfig`, add real handlers, or change the root logger or its level.

The application owns the configuration. If a library configures the root logger, it overrides the application's choices, causes duplicate lines and breaks users' tests.

## Example

### Example 1: basicConfig, levels, hierarchy and exceptions

```python
import logging
import sys

# Configure the ROOT logger once, in the program entry point.
logging.basicConfig(
    level=logging.INFO,                               # drop DEBUG
    format="%(levelname)s:%(name)s:%(message)s",
    stream=sys.stdout,                                # default is stderr
)

log = logging.getLogger("app.db")        # child of "app", grandchild of root

log.debug("hidden: below INFO")          # suppressed
log.info("connected to %s", "primary")   # lazy %-style arguments
log.warning("slow query: %.1f s", 2.5)

try:
    1 / 0
except ZeroDivisionError:
    log.exception("calculation failed")  # ERROR plus the traceback

# Hierarchy: set a level on a parent, children inherit it
print(log.parent.name, log.parent.parent.name)            # app root
logging.getLogger("app").setLevel(logging.DEBUG)
log.debug("now visible via inheritance")                  # level from "app"
```

Expected output (the traceback body is abbreviated here and its exact lines vary by Python version):

```text
INFO:app.db:connected to primary
WARNING:app.db:slow query: 2.5 s
ERROR:app.db:calculation failed
Traceback (most recent call last):
  ...
ZeroDivisionError: division by zero
app root
DEBUG:app.db:now visible via inheritance
```

### Example 2: dictConfig with a console handler, a file handler and a quiet library

```python
import logging
import logging.config
import sys

CONFIG = {
    "version": 1,
    "disable_existing_loggers": False,     # keep loggers created earlier
    "formatters": {
        "plain": {"format": "%(levelname)-8s %(name)s: %(message)s"},
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "plain",
            "stream": "ext://sys.stdout",   # "ext://" resolves a Python object
            "level": "INFO",                # handler-level filter
        },
        "file": {
            "class": "logging.handlers.RotatingFileHandler",
            "formatter": "plain",
            "filename": "app.log",
            "maxBytes": 1_000_000,          # rotate at about 1 MB
            "backupCount": 3,               # keep 3 old files
            "level": "DEBUG",
        },
    },
    "loggers": {
        "myapp": {"level": "DEBUG", "handlers": ["console", "file"],
                  "propagate": False},      # do not also send to root
    },
    "root": {"level": "WARNING", "handlers": ["console"]},
}

logging.config.dictConfig(CONFIG)           # once, in main()

app_log = logging.getLogger("myapp.service")
app_log.debug("goes to the file only")      # console handler is INFO+
app_log.info("goes to console and file")

# Third-party library: only WARNING+ reaches the root handler
logging.getLogger("requests").info("silent")
logging.getLogger("requests").warning("shown through the root logger")
print(logging.getLevelName(30))             # WARNING
```

Expected output on the console (`app.log` also gets the DEBUG line):

```text
INFO     myapp.service: goes to console and file
WARNING  requests: shown through the root logger
WARNING
```

### Example 3: a JSON formatter and a well-behaved library module

```python
import json
import logging
import sys


class JsonFormatter(logging.Formatter):
    """Render each record as one JSON object per line."""

    def format(self, record):
        data = {
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),        # applies the % arguments
        }
        if record.exc_info:
            # keep only the last line of the traceback for this demo
            data["exc"] = self.formatException(record.exc_info).splitlines()[-1]
        # fields passed with extra={"ctx": {...}} become record attributes
        data.update(getattr(record, "ctx", {}))
        return json.dumps(data)


# --- application side: owns the configuration ---
handler = logging.StreamHandler(sys.stdout)
handler.setFormatter(JsonFormatter())
log = logging.getLogger("svc")
log.addHandler(handler)
log.setLevel(logging.INFO)
log.propagate = False                          # avoid duplicate output

log.info("started", extra={"ctx": {"port": 8080}})
try:
    int("x")
except ValueError:
    log.exception("bad input")


# --- library side: logs, but never configures ---
lib_log = logging.getLogger("mylib")
lib_log.addHandler(logging.NullHandler())      # silence "no handlers" warnings
lib_log.warning("only visible if the app configures logging")
```

Expected output (the last warning is dropped quietly by the library's `NullHandler` unless the application has configured the root logger; no `lastResort` text appears because `mylib` has a handler):

```text
{"level": "INFO", "logger": "svc", "msg": "started", "port": 8080}
{"level": "ERROR", "logger": "svc", "msg": "bad input", "exc": "ValueError: invalid literal for int() with base 10: 'x'"}
```

## Pitfalls

- **Using `print` for diagnostics.** You cannot filter, redirect or timestamp it. Replace it with a module-level logger; the cost is one line per module.
- **Configuring logging in a library or at import time.** Calling `basicConfig`, adding handlers or changing the root logger in a library overrides the application and duplicates output. Libraries use `getLogger(__name__)` plus a `NullHandler` only.
- **Seeing nothing at INFO or DEBUG.** The root logger defaults to `WARNING`. Set a level in `basicConfig` or `dictConfig`, and remember that **both** the logger level and the handler level must allow the record.
- **Calling `basicConfig` too late.** It silently does nothing if the root logger already has handlers (some frameworks and test runners add them). Use `force=True` (Python 3.8+) or `dictConfig`.
- **Duplicate log lines.** Usually a record is handled by a child's handler and again by an ancestor's through propagation, or `getLogger().addHandler()` runs more than once (for example inside a function called repeatedly). Attach handlers once, and set `propagate = False` where a logger has its own handlers.
- **Losing tracebacks.** `logger.error(str(e))` drops the traceback. Use `logger.exception("...")` in the `except` block or pass `exc_info=True`. Conversely, avoid log-and-reraise at every layer.
- **Logging secrets and personal data.** Passwords, tokens and personal information end up in files and third-party tools. Log identifiers, not credentials, and consider a `Filter` that redacts known fields.
- **`disable_existing_loggers` left at its default.** In `dictConfig` it defaults to `True`, which silently disables any logger created before the call. Set it to `False`.

> **Note:** `logger.exception()` is meant for `except` blocks. The `logger.warn()` method is a deprecated alias of `warning()`; always use `warning`. Also remember that `logging` calls are thread-safe, but a plain `FileHandler` is not safe for several **processes** writing the same file; send records through a `QueueHandler` or a socket in that case.

## Revision questions

<details>
<summary>Why use logging instead of print, and what are the main objects involved?</summary>

`logging` gives severity levels, timestamps, module names, tracebacks, and configurable destinations and formats, and it lets you turn output up or down without editing code. The main objects are the logger (called by your code), the log record (data for one event), handlers (where it goes), formatters (what it looks like) and optional filters.

</details>

<details>
<summary>Explain the logger hierarchy, effective level and propagation.</summary>

Logger names with dots form a tree under the root logger (`app.db` is a child of `app`). A logger with level `NOTSET` uses its nearest ancestor's level as its effective level. After a logger's own handlers handle a record, it is passed to its parent's handlers (propagation) unless `propagate` is `False`; only the handler levels are checked on the way up, not the ancestors' logger levels.

</details>

<details>
<summary>What should a library do, and not do, with logging?</summary>

It should create loggers with `logging.getLogger(__name__)`, log through them, and add only a `NullHandler` to its top-level logger. It must not call `basicConfig`, add real handlers, or change the root logger or levels, because the application is responsible for configuration. Otherwise it would override the application's settings and cause duplicate or unwanted output.

</details>

<details>
<summary>How do you log an exception with its traceback?</summary>

Call `logger.exception("message")` inside an `except` block; it logs at ERROR level and appends the traceback. Equivalently, `logger.error("message", exc_info=True)`, and `exc_info=True` works with any level. Avoid `logger.error(str(e))`, which loses the traceback, and avoid logging and re-raising at every layer.

</details>

<details>
<summary>When would you choose dictConfig over basicConfig?</summary>

`basicConfig` configures just the root logger with a single handler and only works if nothing is configured yet, so it suits scripts. `dictConfig` declares multiple handlers, formatters, per-package logger levels and propagation in a single dictionary that can be loaded from a file, so it suits applications. Remember `disable_existing_loggers: False`.

</details>

<details>
<summary>How do you produce JSON logs, and why would you?</summary>

Subclass `logging.Formatter`, build a dict from the record (level, name, message, any `extra` fields, exception text) and return `json.dumps(data)`, or use a library like `python-json-logger` or `structlog`. JSON lines can be indexed and queried by log platforms by field rather than by regular expressions on free text.

</details>

## Related

- [[errors-exceptions]] for how exceptions are raised, caught and chained before you log them
- [[context-managers]] for adding temporary logging context or timing blocks with `with`
- [[modules-packages]] for why `__name__` makes a good logger name
- [[testing-pytest]] for checking log output with the `caplog` fixture
- [[concurrency]] for thread-safety and `QueueHandler` in multi-threaded programs
- [[decorators]] for decorators that log calls and timings
- [[performance]] for the cost of logging in hot loops
