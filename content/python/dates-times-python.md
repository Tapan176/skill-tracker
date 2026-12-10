---
title: "Dates, times and time zones"
summary: "Work with dates correctly in Python: date, time, datetime and timedelta, naive versus aware values, zoneinfo time zones, parsing and formatting with strptime, strftime and ISO 8601, the time module, and the classic bugs."
parent: python-basics
order: 80
level: intermediate
tags: [python, datetime, zoneinfo, time]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/datetime.html
  - https://docs.python.org/3/library/zoneinfo.html
  - https://docs.python.org/3/library/time.html
  - https://docs.python.org/3/whatsnew/3.12.html
  - https://en.wikipedia.org/wiki/ISO_8601
---

## TL;DR

Use the standard `datetime` module: `date` (calendar day), `time` (clock time), `datetime` (both) and `timedelta` (a duration). A `datetime` is **naive** when it has no time zone and **aware** when it does; store and compute with **aware UTC** values, and convert to a local zone (`zoneinfo.ZoneInfo`) only for display. Parse and write ISO 8601 text with `fromisoformat()` and `isoformat()`, use `strptime`/`strftime` for other formats, and never use the deprecated `datetime.utcnow()`.

## Explained simply

### The problem, before any jargon

"The meeting is at 9:00 on 8 December" sounds precise, but it is not. 9:00 where? In New York that moment is 14:00 in London and 23:00 in Tokyo. If your program stores just "9:00" and a colleague in another country reads it, one of you misses the meeting.

Time has a second trap: many places move their clocks twice a year for **daylight saving time (DST)**. On one night in spring an hour is skipped, and on one night in autumn an hour is lived twice. So "add one hour to the clock" and "wait one hour" are not always the same thing.

Python's `datetime` module gives you types to describe dates, times and durations, and a way to attach a time zone so a value means one exact moment. Most date bugs come from forgetting that second part.

### The picture to keep in your head

Think of sending a meeting note.

- A note that says "meet at 3 pm on 8 December" with no place is a **naive** datetime: just numbers on a clock, with `tzinfo=None`. Nothing in it says which clock.
- A note that says "meet at 3 pm on 8 December, Paris time" is an **aware** datetime. It carries a **time zone** (`tzinfo`), so it pins down one real instant that anyone can translate to their own clock.
- The world agrees on one reference clock, **UTC** (Coordinated Universal Time), like the meridian line on a map. Everyone else's clock is UTC plus or minus a **UTC offset**, such as `+01:00` for Paris in winter.
- A stopwatch reading like "2 hours 30 minutes" is a **timedelta**: a duration, not a position on the calendar. It fits anywhere.

The rule that follows: **do all bookkeeping on the UTC clock, and translate to "3 pm Paris" only when talking to a human.**

The four types you will use:

- `date`: a calendar day, such as `date(2026, 12, 8)`.
- `time`: a clock time, such as `time(9, 30)`.
- `datetime`: both together, such as `datetime(2026, 12, 8, 9, 30)`.
- `timedelta`: a duration, such as `timedelta(hours=2)`. It has days, seconds and microseconds, but no months or years, because those vary in length.

### Step by step: one meeting, three cities

A user in New York books a call for 9:00 on 8 December 2026.

```python
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

ny = datetime(2026, 12, 8, 9, 0, tzinfo=ZoneInfo("America/New_York"))
stored = ny.astimezone(timezone.utc)
print(stored)
print(stored.astimezone(ZoneInfo("Asia/Tokyo")))
print(ny == stored)
```

1. `ZoneInfo("America/New_York")` looks up New York's rules in the **IANA time zone database**, the shared list of zone names and their DST history. In December New York is on standard time, offset `-05:00`.
2. Attaching it with `tzinfo=` means "9:00 on New York's wall clock". The value is now aware.
3. `.astimezone(timezone.utc)` converts to UTC: 9:00 plus 5 hours. Output: `2026-12-08 14:00:00+00:00`. This is what you put in the database.
4. When a Tokyo user opens the app, convert the stored value to their zone (offset `+09:00`): 14:00 plus 9 hours is 23:00. Output: `2026-12-08 23:00:00+09:00`.
5. `ny == stored` prints `True`. Aware values compare by the real instant, not by the digits on the clock.

| Step | Value | What it means |
| --- | --- | --- |
| User input | `09:00-05:00` | wall clock in New York |
| Stored | `14:00+00:00` | the same instant in UTC |
| Shown in Tokyo | `23:00+09:00` | the same instant again |

The flow is always: **parse at the edge, attach a zone, convert to UTC, store and compute, convert back for display.**

### Why naive and aware must not mix

If you compare a naive value with an aware one using `<` or subtract them, Python raises `TypeError: can't compare offset-naive and offset-aware datetimes`. That error is a gift: it stops you comparing "noon somewhere" with "noon in UTC". Oddly, `==` does not raise; it just returns `False`, which can hide the bug.

A related trap: `datetime.utcnow()` returns the current UTC time but as a **naive** value, so later code may treat it as local time. It has been deprecated since Python 3.12. Use `datetime.now(timezone.utc)` instead.

### The daylight saving trap, traced

In New York, DST starts on 8 March 2026: at 02:00 the clocks jump straight to 03:00. Times from 02:00 to 02:59 that day do not exist (a **gap**).

1. Start at `01:30` New York time on 8 March. Offset is `-05:00`.
2. Add `timedelta(hours=1)` directly. Python adds to the wall-clock fields and gives `02:30-05:00`, a time that never happens, with the old offset.
3. Do it properly: convert to UTC (`06:30`), add one hour (`07:30`), convert back. The result is `03:30-04:00`, which is one real hour later.

In autumn (1 November 2026) the opposite happens: 01:30 occurs twice (a **fold**). The `fold` attribute picks which one: `fold=0` is the first pass (offset `-04:00`), `fold=1` the second (`-05:00`).

Also, never hard-code an offset like "+1 hour" for a real place. A fixed offset ignores DST. `ZoneInfo("Europe/Paris")` knows the rules. On Windows install the `tzdata` package so the database is available.

### Turning dates into text and back

- **Formatting** turns a datetime into text; **parsing** turns text into a datetime.
- **ISO 8601** is the international text format: `2026-12-08T14:30:00+01:00`. Write it with `.isoformat()` and read it with `datetime.fromisoformat()`. It is unambiguous and sorts correctly as plain text.
- For other layouts, `strftime("%d %b %Y")` formats and `strptime(text, "%Y-%m-%d")` parses, using codes like `%Y` (four-digit year) and `%m` (month). The format must match the text exactly.
- A **Unix timestamp** is a count of seconds since 1970-01-01 00:00 UTC (the **epoch**). For measuring how long code takes, use `time.perf_counter()`, not the wall clock, because the wall clock can be adjusted.

### How you will use this

- Getting "now": `datetime.now(timezone.utc)`, never `utcnow()`.
- Storing timestamps in a database or API: aware UTC, written as ISO 8601.
- Showing a time to a user: `.astimezone(ZoneInfo(user_zone))`, then format.
- Seeing `TypeError: can't compare offset-naive and offset-aware datetimes`: some value entered the program without a zone; fix it at that boundary.
- A bug report that appears only in March or November: suspect DST arithmetic.
- "One month later": not `timedelta(days=30)` (31 January plus 30 days is 2 March); use explicit calendar logic or `dateutil.relativedelta`.
- Dates like `03/04/2026` in a file: ambiguous between countries; insist on `YYYY-MM-DD`.

## Core idea

### The four core types

All live in the `datetime` module:

| Type | Holds | Example |
| --- | --- | --- |
| `date` | year, month, day | `date(2026, 12, 8)` |
| `time` | hour, minute, second, microsecond (and optional zone) | `time(9, 30)` |
| `datetime` | a date and a time together | `datetime(2026, 12, 8, 9, 30)` |
| `timedelta` | a **duration**: days, seconds, microseconds | `timedelta(hours=2)` |

Get the current moment with `datetime.now(timezone.utc)` (aware, UTC) or `date.today()`. A `timedelta` is what you get by subtracting two dates or datetimes, and you can add it to either. `timedelta` normalises into days, seconds and microseconds, so `timedelta(hours=-1)` prints as `-1 day, 23:00:00`. It has no "months" or "years", because those have different lengths; for calendar arithmetic use `date.replace()` carefully or the third-party **dateutil** package (`relativedelta`).

All of these objects are **immutable** and **hashable**, so you can use them as dictionary keys. Methods like `replace(day=1)` return new objects.

### Naive versus aware

A **naive** datetime has `tzinfo=None`. It is just numbers on a clock with no idea which clock; it might be local time, UTC or anything else, and nothing in the object says which. An **aware** datetime carries a `tzinfo` that gives its **UTC offset** (such as `+01:00`), so it represents one exact instant.

Python refuses to compare or subtract naive and aware values (`TypeError: can't compare offset-naive and offset-aware datetimes`), which is a feature. Equality with `==` simply returns `False`. The safe policy for programs:

1. Inside your program, and in databases and APIs, use **aware UTC** datetimes.
2. Convert to the user's zone at the edge, when you display.
3. Convert incoming local times to aware as early as possible.

### Time zones with zoneinfo

Since Python 3.9, the `zoneinfo` module provides the **IANA time zone database** (the names like `America/New_York`). Create a zone with `ZoneInfo("Europe/Paris")`. Two ways to use it:

- **Attach** a zone to a wall-clock time: `datetime(2026, 7, 1, 9, 0, tzinfo=ZoneInfo("Europe/Paris"))`, meaning "9:00 in Paris".
- **Convert** an aware value to another zone with `.astimezone(zone)`; the instant stays the same, the wall clock changes.

Do not use fixed offsets like `timezone(timedelta(hours=1))` for real places. A place's offset changes with **daylight saving time (DST)**, and `ZoneInfo` knows the rules. `timezone.utc` is perfect for UTC itself. On Windows (and some minimal containers) there is no system time zone database, so install the first-party `tzdata` package from PyPI. Use region names, not abbreviations such as `EST` which are ambiguous.

Two DST traps exist inside every year:

- A **gap** (spring forward): a local time such as 02:30 on the changeover day never happens.
- A **fold** (fall back): a local time such as 01:30 happens twice. The `fold` attribute (0 or 1) says which occurrence you mean; `fold=0` is the first.

```mermaid
flowchart LR
  A["User input<br/>local text"] --> B["Parse and attach zone"]
  B --> C["Convert to UTC"]
  C --> D["Store and compute<br/>aware UTC"]
  D --> E["Convert to user zone"]
  E --> F["Format for display"]
```

Wall-clock arithmetic is another trap: adding `timedelta(hours=1)` to an aware datetime changes the wall clock by one hour **without** re-checking DST rules, so the result can be a nonexistent time or the wrong offset. To add real elapsed time, convert to UTC, add, and convert back (Example 2 shows this).

### Parsing and formatting

Text to datetime is **parsing**; datetime to text is **formatting**.

- **ISO 8601** is the international standard text form, such as `2026-12-08T14:30:00+01:00`. `dt.isoformat()` writes it and `datetime.fromisoformat()` reads it. Since Python 3.11, `fromisoformat` accepts most ISO 8601 shapes, including a trailing `Z` meaning UTC and compact forms like `20261208`. Use ISO 8601 for logs, APIs and files.
- **`strftime(format)`** ("string format time") renders a datetime using codes. **`strptime(text, format)`** ("string parse time") parses it. Python 3.14 also added `date.strptime()` and `time.strptime()`.

Common format codes:

| Code | Meaning | Example |
| --- | --- | --- |
| `%Y` / `%y` | year 4-digit / 2-digit | `2026` / `26` |
| `%m` / `%d` | month / day, zero-padded | `12` / `08` |
| `%H` / `%I` + `%p` | hour 24h / 12h with AM or PM | `14` / `02 PM` |
| `%M` / `%S` / `%f` | minute / second / microsecond | `30` / `07` / `123456` |
| `%A` / `%a` | weekday full / short name | `Tuesday` / `Tue` |
| `%B` / `%b` | month full / short name | `December` / `Dec` |
| `%z` / `%Z` | UTC offset / zone name | `+0100` / `CET` |
| `%j` | day of year | `342` |

Names (`%A`, `%B`, `%p`) depend on the **locale**, so the same format can print different languages. f-strings accept the same codes: `f"{dt:%Y-%m-%d}"`.

### The time module and timestamps

The `time` module is lower level. A **Unix timestamp** is the number of seconds since 1970-01-01 00:00:00 UTC (the **epoch**). Key functions:

| Function | Use |
| --- | --- |
| `time.time()` | current wall-clock timestamp (float); can jump if the clock is adjusted |
| `time.monotonic()` | steadily increasing clock; use for timeouts and intervals |
| `time.perf_counter()` | highest-resolution clock; use for benchmarking |
| `time.sleep(seconds)` | pause the current thread |
| `time.gmtime()` / `time.localtime()` | break a timestamp into fields (UTC / local) |

`dt.timestamp()` and `datetime.fromtimestamp(ts, tz=timezone.utc)` convert between datetimes and timestamps. Calling `timestamp()` on a **naive** datetime assumes it is in the system's local time, a silent source of bugs. Prefer aware values.

### Deprecations and recent changes

`datetime.utcnow()` and `datetime.utcfromtimestamp()` are **deprecated since Python 3.12** because they return naive datetimes that look local. Use `datetime.now(timezone.utc)` and `datetime.fromtimestamp(ts, tz=timezone.utc)`. On 3.11 and later you can write `from datetime import UTC` as a shorthand for `timezone.utc`.

## Example

### 1. Basics: dates, durations and the naive/aware divide

```python
from datetime import date, datetime, time, timedelta, timezone

d = date(2026, 12, 8)
t = time(9, 30, 15)
dt = datetime.combine(d, t)                  # join a date and a time
print(dt)
print(d.weekday(), d.isoweekday(), d.strftime("%A"))   # Monday is 0 / Monday is 1

delta = timedelta(days=1, hours=2, minutes=30)
print(delta, delta.total_seconds())          # total_seconds() covers the whole duration
print(dt + delta)                            # datetime + timedelta = datetime
print(date(2027, 1, 1) - d)                  # date - date = timedelta
print((date(2027, 1, 1) - d).days)           # days until New Year
print(timedelta(hours=-1))                   # negative durations normalise oddly
print(date(2026, 1, 31) + timedelta(days=30))   # no month arithmetic: just 30 days

naive = datetime(2026, 12, 8, 12, 0)         # no tzinfo
aware = datetime(2026, 12, 8, 12, 0, tzinfo=timezone.utc)
print(naive.tzinfo, aware.tzinfo, aware.isoformat())
print(naive == aware)                        # equality quietly returns False
try:
    naive < aware                            # ordering raises
except TypeError as e:
    print("TypeError:", e)
```

Expected output:

```text
2026-12-08 09:30:15
1 2 Tuesday
1 day, 2:30:00 95400.0
2026-12-09 12:00:15
24 days, 0:00:00
24
-1 day, 23:00:00
2026-03-02
None UTC 2026-12-08T12:00:00+00:00
False
TypeError: can't compare offset-naive and offset-aware datetimes
```

### 2. Time zones, conversion and DST traps

```python
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo               # needs the tzdata package on Windows

NY = ZoneInfo("America/New_York")

# One instant, shown in two zones
utc_now = datetime(2026, 12, 8, 15, 0, tzinfo=timezone.utc)
ny = utc_now.astimezone(NY)                  # same moment, different wall clock
tokyo = utc_now.astimezone(ZoneInfo("Asia/Tokyo"))
print(ny, ny.tzname())
print(tokyo)
print(ny == tokyo == utc_now)                # aware values compare by instant

# DST starts 2026-03-08 in New York: 02:00 jumps to 03:00
meeting = datetime(2026, 3, 8, 1, 30, tzinfo=NY)      # 01:30 EST (UTC-5)
wall = meeting + timedelta(hours=1)          # wall-clock arithmetic: lands in the gap
print(wall, wall.utcoffset())                # 02:30 does not exist, and the offset is stale
real = (meeting.astimezone(timezone.utc) + timedelta(hours=1)).astimezone(NY)
print(real)                                  # correct: one real hour later is 03:30 EDT

# DST ends 2026-11-01: 01:30 happens twice
first = datetime(2026, 11, 1, 1, 30, tzinfo=NY)       # fold=0 is the first pass (EDT)
second = first.replace(fold=1)                        # second pass (EST)
print(first.utcoffset(), second.utcoffset())
```

Expected output:

```text
2026-12-08 10:00:00-05:00 EST
2026-12-09 00:00:00+09:00
True
2026-03-08 02:30:00-05:00 -1 day, 19:00:00
2026-03-08 03:30:00-04:00
-1 day, 20:00:00 -1 day, 19:00:00
```

`-1 day, 19:00:00` is how Python prints an offset of minus five hours. The wall-clock result `02:30-05:00` is an impossible time; converting through UTC fixes it.

### 3. Parsing, formatting, ISO 8601 and timestamps

```python
import time
from datetime import date, datetime, timezone

dt = datetime(2026, 12, 8, 9, 5, 7, 123456)
print(dt.strftime("%Y-%m-%d %H:%M:%S"))      # format as text
print(dt.strftime("%d %b %Y, %I:%M %p"))     # 12-hour clock with AM/PM
print(dt.isoformat(), dt.isoformat(timespec="seconds"))
print(f"{dt:%Y/%m/%d}")                      # f-strings accept strftime codes

print(datetime.strptime("2026-12-08 14:30", "%Y-%m-%d %H:%M"))   # parse with a format
print(datetime.strptime("08/12/26", "%d/%m/%y"))                  # day first, 2-digit year
print(datetime.fromisoformat("2026-12-08T14:30:00+01:00"))        # ISO 8601 with offset
print(datetime.fromisoformat("2026-12-08T14:30:00Z"))             # "Z" accepted on 3.11+
print(date.fromisoformat("20261208"))                             # compact form, 3.11+
try:
    datetime.strptime("2026-13-08", "%Y-%m-%d")                   # month 13 is invalid
except ValueError as e:
    print("ValueError:", e)

aware = datetime(2026, 12, 8, 14, 30, tzinfo=timezone.utc)
print(aware.timestamp())                     # seconds since 1970-01-01 UTC
print(datetime.fromtimestamp(0, tz=timezone.utc))   # the epoch itself

start = time.perf_counter()                  # monotonic, high resolution: for timing code
time.sleep(0.01)
print(time.perf_counter() - start >= 0.01)
```

Expected output:

```text
2026-12-08 09:05:07
08 Dec 2026, 09:05 AM
2026-12-08T09:05:07.123456 2026-12-08T09:05:07
2026/12/08
2026-12-08 14:30:00
2026-12-08 00:00:00
2026-12-08 14:30:00+01:00
2026-12-08 14:30:00+00:00
2026-12-08
ValueError: time data '2026-13-08' does not match format '%Y-%m-%d'
1796740200.0
1970-01-01 00:00:00+00:00
True
```

## Pitfalls

- **Mixing naive and aware datetimes.** Subtraction and ordering raise `TypeError`, while `==` quietly says `False`. Avoid it by making every datetime aware at the boundary where data enters your program, and keep UTC internally.
- **Using `datetime.utcnow()` or `utcfromtimestamp()`.** They are deprecated since 3.12 and produce naive values that later get misread as local time. Use `datetime.now(timezone.utc)` instead.
- **Fixed offsets for real places.** `timezone(timedelta(hours=1))` ignores daylight saving. Use `ZoneInfo("Europe/Paris")`, and on Windows install `tzdata`.
- **Adding timedeltas across a DST change.** Wall-clock arithmetic can land in a gap or keep a stale offset. For elapsed time, convert to UTC first. For "the same time tomorrow", add to the local value and then re-check, or use a library built for it.
- **Assuming a `strptime` format is forgiving.** It must match exactly, including zero padding quirks and separators; `%y` guesses the century (69 to 99 map to 1969 to 1999, 0 to 68 to 2000 to 2068). Prefer ISO 8601 and `fromisoformat()`, and four-digit years.
- **Day-first versus month-first ambiguity.** `03/04/2026` means different dates in different countries. Never store or exchange dates like that; use `YYYY-MM-DD`.
- **Timing code with `time.time()`.** The wall clock can jump (NTP sync, manual change). Use `time.perf_counter()` or `time.monotonic()` for durations, and `time.time()` only for "what time is it now".

> **Note:** Never compute "one month later" as `+ timedelta(days=30)`: months differ in length (January 31 plus 30 days is March 2). Use `dateutil.relativedelta` or write explicit calendar logic, and decide what "Jan 31 plus one month" should mean for your business.

> **Note:** Time zone rules are political and change (countries abolish or move DST). Keep `tzdata` up to date, and store future appointments as local time plus zone name, since converting them to UTC too early can be wrong if the rules change.

## Revision questions

<details>
<summary>What is the difference between a naive and an aware datetime, and which should you store?</summary>

A naive datetime has no `tzinfo`, so it does not identify a real instant; an aware one has a UTC offset or zone and does. Python refuses to order or subtract the two mixed. Store and compute with aware UTC datetimes, and convert to the user's zone only for display.

</details>

<details>
<summary>How do you get the current time in UTC, and what replaced `datetime.utcnow()`?</summary>

`datetime.now(timezone.utc)` returns an aware datetime in UTC (on 3.11+ you can also write `datetime.now(UTC)` after `from datetime import UTC`). `utcnow()` has been deprecated since Python 3.12 because it returns a naive datetime that is easily mistaken for local time.

</details>

<details>
<summary>Convert "2026-12-08 09:00 in New York" to Tokyo time. Which calls do you use?</summary>

```python
from datetime import datetime
from zoneinfo import ZoneInfo

ny = datetime(2026, 12, 8, 9, 0, tzinfo=ZoneInfo("America/New_York"))
print(ny.astimezone(ZoneInfo("Asia/Tokyo")))   # 2026-12-08 23:00:00+09:00
```

Attach the source zone with `tzinfo=`, then call `astimezone()` with the target zone. The instant is unchanged, only the wall clock differs.

</details>

<details>
<summary>What do `strptime` and `strftime` do, and which standard text format should you prefer?</summary>

`strptime(text, format)` parses text into a datetime; `strftime(format)` formats a datetime into text, both using codes like `%Y-%m-%d %H:%M`. Prefer ISO 8601 (`2026-12-08T14:30:00+01:00`) with `isoformat()` and `fromisoformat()`, which is unambiguous, sortable as text, and understood by most systems.

</details>

<details>
<summary>Why can `aware_dt + timedelta(hours=1)` give a wrong result around daylight saving changes?</summary>

Arithmetic on an aware datetime adds to the wall-clock fields and keeps the same zone object, without re-resolving the offset for the new time. Across the spring-forward gap that can give a time that does not exist, and across the fall-back overlap it can pick the wrong occurrence. To add real elapsed time, convert to UTC, add the timedelta, then convert back with `astimezone()`.

</details>

<details>
<summary>Which clock should you use for measuring how long code takes?</summary>

`time.perf_counter()` (highest resolution) or `time.monotonic()`. They never go backwards. `time.time()` and `datetime.now()` follow the system wall clock, which can be adjusted by time synchronisation or by the user, producing negative or inaccurate durations.

</details>

## Related

- [[variables-and-types]] for immutability and basic types
- [[strings-and-formatting]] for f-strings and format specifications
- [[errors-exceptions]] for handling `ValueError` from parsing
- [[testing-pytest]] for freezing or injecting the clock in tests
- [[file-io]] for reading timestamps from files and logs
