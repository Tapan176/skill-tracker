---
title: "Testing with pytest"
summary: "Write automated tests with pytest: plain assert, test discovery, fixtures (including tmp_path and conftest.py), parametrize, mocking with monkeypatch and unittest.mock, and measuring coverage with pytest-cov."
parent: null
order: 80
level: intermediate
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.pytest.org/en/stable/
  - https://docs.pytest.org/en/stable/how-to/fixtures.html
  - https://docs.pytest.org/en/stable/how-to/parametrize.html
  - https://docs.pytest.org/en/stable/how-to/monkeypatch.html
  - https://docs.python.org/3/library/unittest.mock.html
  - https://pytest-cov.readthedocs.io/en/latest/
  - https://coverage.readthedocs.io/
---

## TL;DR

A **test** is a small function that calls your code and checks the result. **pytest** finds files named `test_*.py`, runs every function named `test_*`, and reports failures with a detailed breakdown of any failing `assert`. **Fixtures** supply ready-made inputs (a temp folder, a database, a configured object) and clean up afterwards; **parametrize** runs one test against many inputs; **mocking** replaces slow or unpredictable parts (network, clock) with fakes you control. **Coverage** tells you which lines your tests never executed. Run `pytest` after every change and in CI.

## Explained simply

### The problem, before any jargon

You change one line in a function that calculates discounts. It looks right. You run the script once, the number looks fine, and you move on. A week later someone notices that 0% discounts now crash, something you never re-checked because checking by hand is slow and boring. A bug that breaks something that used to work is called a **regression**, and it is the most common kind of bug in a growing codebase.

The fix is to write the checks down as code, so a computer can re-run all of them in a second after every change. A **test** is a small function that calls your code with a known input and checks the result. **pytest** is the tool most Python projects use to find and run those functions and to explain clearly what went wrong when one fails.

### The picture to keep in your head

Think of the checklist a pilot runs before take-off.

- Each line on the checklist is a **test**. It follows three moves, called **Arrange, Act, Assert**: set up the situation, do the thing, check the outcome. In pytest the check is the plain Python `assert` statement: `assert apply_discount(50.0, 10) == 45.0`. If the condition is false, the test **fails**; if the function returns without an error, it **passes**.
- The pilot does not decide which items to check; the checklist is the same every time. pytest works the same way through **discovery**: it looks for files named `test_*.py` and runs every function in them whose name starts with `test`. You never call tests yourself.
- The ground crew wheels the plane into position and plugs in power before each check, then unplugs and tidies up afterwards, so every check starts from the same clean state. That is a **fixture**: a function marked `@pytest.fixture` that prepares something a test needs (a temporary folder, an object, a database) and cleans it up afterwards. A test asks for a fixture just by naming it as a parameter.
- Running the same brake check at several speeds is **parametrize**: one test function, a list of inputs, and pytest runs and reports each input as its own test.
- A flight simulator lets you practise an engine failure on demand without a real engine failing. That is **mocking**: replacing a slow or unpredictable part (the network, the clock) with a fake whose answers you control, so you can test "what if the weather API times out?" without waiting for it to happen.
- A map of every switch in the cockpit, with the untouched ones circled, is **coverage**: a report of which lines of your code never ran during the tests.

Where the analogy breaks: a pilot's checklist is written by someone else. You write your own tests, so they only catch what you thought to check.

### Step by step: running five tests on a discount function

Take the topic's `pricing.py`, where `apply_discount(price, percent)` returns `round(price * (1 - percent / 100), 2)` and raises `ValueError` if `percent` is outside 0 to 100. The file `test_pricing.py` holds five tests. You type `pytest -q`.

1. **Discovery.** pytest finds `test_pricing.py` (it matches `test_*.py`) and collects five functions whose names start with `test`.
2. `test_ten_percent_off`: 50.0 × (1 − 0.10) = 45.0, and `assert 45.0 == 45.0` holds. Pass, printed as `.`.
3. `test_zero_percent_changes_nothing`: 19.99 × 1 = 19.99. Pass, `.`.
4. `test_rejects_negative_percent`: inside `with pytest.raises(ValueError, match="0-100")`, the call with −5 raises `ValueError("percent must be 0-100, got -5")`. The test *expects* that error, so it passes. If no error were raised, it would fail. `.`.
5. `test_floats_need_approx`: in binary floating point, `0.1 + 0.2` is `0.30000000000000004`, so a plain `==` with 0.3 is false. `pytest.approx(0.3)` allows a tiny tolerance. Pass, `.`.
6. `test_deliberately_wrong`: 80.0 × (1 − 0.25) = 60.0, but the test claims 55.0. Fail, `F`.

| Test | Computed | Expected | Result |
| --- | --- | --- | --- |
| ten percent off | 45.0 | 45.0 | pass |
| zero percent | 19.99 | 19.99 | pass |
| negative percent | raises ValueError | ValueError | pass |
| floats | 0.30000000000000004 | approx 0.3 | pass |
| deliberately wrong | 60.0 | 55.0 | fail |

The output line is `....F`, followed by a report showing `assert 60.0 == 55.0` and `where 60.0 = apply_discount(80.0, 25)`, then `1 failed, 4 passed`. pytest quietly rewrites `assert` statements when it loads test files, which is how it can show you both sides of a failed comparison and the call that produced the value. Here the bug is in the test, not the code: a failing test means "these two disagree", and you decide which one is wrong.

### How fixtures keep tests independent

If every test wrote to the same `todos.json`, one test's leftovers would break the next, and results would depend on the order tests ran in. The topic's `store` fixture avoids this. It asks for pytest's built-in `tmp_path` (a brand-new empty folder per test), creates a `TodoStore` there, and hands it over with `yield`. Code after `yield` is the **teardown** and runs after the test, even if it failed. By default a fixture is rebuilt for every test; you can widen its **scope** to a whole file or the whole run when setup is expensive. Fixtures shared by many test files go in a file called `conftest.py`, which pytest loads automatically.

### Mocking without fooling yourself

The weather example puts the only network call in one tiny function, `fetch_json`, and tests replace just that function. `monkeypatch.setattr(weather, "fetch_json", ...)` swaps it for one test and restores it afterwards. `unittest.mock.patch` does the same and also records how the fake was called, so you can check the exact URL. The rule that trips everyone up: **patch the name where it is used**, which here is `weather.fetch_json`, not where the original was defined. Mock as little as possible; each fake is a place where the test no longer checks real behaviour.

### What coverage does and does not tell you

`pytest --cov=weather --cov-report=term-missing` reported 86% with lines 9 and 10 missing: the real network call never ran, as intended. Uncovered lines are definitely untested. Covered lines are not necessarily *well* tested: a line can run without any assert checking its result.

### How you will use this

- Run `pytest` after every change, and in CI on every pull request.
- Found a bug? First write a test that fails because of it, then fix the code until the test passes.
- Use `pytest -x` to stop at the first failure, `pytest --lf` to rerun only last run's failures, and `pytest -k name` to run a subset.
- Use parametrize for boundary values (0, empty, exactly at a threshold), where off-by-one bugs live.
- Read the coverage "Missing" column as a to-do list of untested paths, not as a score to maximise.

## Core idea

### Why automated tests

Every time you change code you risk breaking something that used to work: a **regression**. Checking by hand ("run the script, eyeball the output") is slow and gets skipped. An automated test suite re-checks everything in seconds, documents how the code is meant to behave, and lets you refactor with confidence.

Some vocabulary:

- A **unit test** checks one small piece (a function or class) in isolation. Fast, many of them.
- An **integration test** checks several pieces working together (your code plus a real database or HTTP layer). Slower, fewer.
- An **end-to-end test** drives the whole application like a user would. Slowest, fewest.
- The **test pyramid** is the guideline to have many unit tests, some integration tests, and a few end-to-end tests.
- **Arrange, Act, Assert (AAA)**: set up the inputs, call the code, check the outcome. Most good tests follow this shape.

### Why pytest rather than unittest

Python ships with `unittest`, a class-based framework modelled on Java's JUnit (`self.assertEqual(a, b)`). **pytest** is a third-party framework (install with `pip install pytest` or `uv add --dev pytest`; version 9 is current in late 2026) that has become the de facto standard because tests are plain functions using the plain `assert` statement. pytest **rewrites** assert statements when it imports test files, so a failure shows the actual values on both sides. It also runs existing `unittest` tests unchanged.

| | `unittest` | pytest |
| --- | --- | --- |
| Test shape | methods on a `TestCase` subclass | plain functions (classes optional) |
| Checking | `self.assertEqual`, `assertIn`, ... | plain `assert` with detailed diffs |
| Setup | `setUp` / `tearDown` methods | fixtures, injected by argument name |
| Many inputs | `subTest` loops | `@pytest.mark.parametrize` |
| Plugins | few | huge ecosystem (`pytest-cov`, `pytest-asyncio`, `pytest-django`, `pytest-xdist`) |

### Discovery: how pytest finds tests

By default pytest searches the current directory (or the `testpaths` you configure) for files matching `test_*.py` or `*_test.py`, inside them for functions named `test*` and classes named `Test*` (without an `__init__`), and collects each as a test item. A test **passes** if it returns without raising, and **fails** if an assertion or any other exception escapes. Configure it in `pyproject.toml` under `[tool.pytest.ini_options]` (for example `testpaths = ["tests"]` and `addopts = "-ra"`).

Useful command-line options:

| Command | Effect |
| --- | --- |
| `pytest` | run everything |
| `pytest -q` / `-v` | quieter / one line per test |
| `pytest tests/test_x.py::test_name` | run one test |
| `pytest -k "discount and not slow"` | run tests whose names match the expression |
| `pytest -x` | stop at the first failure |
| `pytest --lf` | rerun only the tests that failed last time |
| `pytest -s` | show `print` output (normally captured) |
| `pytest --pdb` | open the debugger at the failure |

### Checking exceptions and floats

`with pytest.raises(ValueError, match="regex"):` passes only if the block raises that exception (and its message matches). `pytest.approx` compares floating-point numbers with a tolerance, because `0.1 + 0.2 == 0.3` is `False` in binary floating point.

### Fixtures

A **fixture** is a function decorated with `@pytest.fixture` that prepares something a test needs. A test asks for it simply by naming it as a parameter; pytest calls the fixture and passes in the result. This is **dependency injection**: the test declares what it needs, the framework supplies it. If the fixture uses `yield` instead of `return`, the code after `yield` runs as **teardown** after the test, even if the test failed.

- **Scope** controls how often a fixture is created: `function` (default, fresh for every test), `class`, `module`, `package` or `session` (once per run, good for expensive things like starting a database container).
- Fixtures can depend on other fixtures.
- Put shared fixtures in a **`conftest.py`** file; pytest loads it automatically for all tests in that directory and below, no import needed.
- Built-in fixtures include `tmp_path` (a fresh temporary directory as a `Path`), `monkeypatch` (temporarily change attributes, environment variables or dict items), `capsys` (capture printed output) and `caplog` (capture log records).

```mermaid
sequenceDiagram
  participant P as pytest
  participant F as store fixture
  participant T as test function
  P->>F: call fixture
  F->>F: setup, create TodoStore
  F-->>P: yield store
  P->>T: run test(store)
  T-->>P: pass or fail
  P->>F: resume after yield
  F->>F: teardown
```

### Parametrize

`@pytest.mark.parametrize("arg1, arg2", [(1, 2), (3, 4)])` turns one test function into several test cases, one per tuple, each reported separately. It removes copy-pasted tests and makes **boundary values** (zero, empty, the exact threshold, very large) cheap to cover. `ids=[...]` gives each case a readable name.

### Test doubles and mocking

Some code talks to things a unit test should not touch: the network, the clock, a payment API, random numbers. A **test double** stands in for the real thing. Common kinds: a **stub** returns canned answers, a **fake** is a working lightweight implementation (an in-memory repository), and a **mock** also records how it was called so you can assert on it.

- **`monkeypatch`** (pytest fixture): `monkeypatch.setattr(module, "name", replacement)`, `monkeypatch.setenv("API_KEY", "test")`. Changes are undone automatically after the test.
- **`unittest.mock`** (standard library): `Mock` and `MagicMock` objects accept any call and record it; `patch("pkg.module.name")` temporarily replaces a name. Set `return_value` for what the mock returns and `side_effect` to raise an exception or return a sequence of values. Verify with `assert_called_once_with(...)`.

The golden rule of patching: **patch where the name is looked up, not where it is defined**. If `weather.py` does `from urllib.request import urlopen`, patch `weather.urlopen`, not `urllib.request.urlopen`.

Mocks are powerful but couple tests to implementation details. Prefer designing code so the slow part is isolated in one small function or passed in as a parameter; then you only need to fake that one seam.

### Coverage

**Code coverage** measures which lines (and optionally which branches) ran during the tests. The `coverage.py` tool does the measuring; the `pytest-cov` plugin integrates it: `pytest --cov=mypackage --cov-report=term-missing`. The report shows a percentage and the line numbers never executed. High coverage does not prove the tests check the right things, but **uncovered** lines are certainly untested, which makes the report a good map of gaps.

```mermaid
flowchart LR
  A[Write or change code] --> B["Write a failing test"]
  B --> C[Make it pass]
  C --> D["pytest + coverage"]
  D -->|failures or gaps| B
  D -->|green| E[Refactor safely]
  E --> D
```

### Async and framework tests

Async functions need a plugin that runs the event loop: `pytest-asyncio` (mark tests with `@pytest.mark.asyncio`) or `anyio`'s pytest plugin. Web frameworks provide test clients: FastAPI's `TestClient`, Django's test runner or `pytest-django`, Flask's `app.test_client()`.

## Example

### 1. First tests, failures and exceptions

`pricing.py`:

```python
def apply_discount(price: float, percent: float) -> float:
    """Return price reduced by percent, rounded to cents."""
    if not 0 <= percent <= 100:
        raise ValueError(f"percent must be 0-100, got {percent}")
    return round(price * (1 - percent / 100), 2)
```

`test_pricing.py`:

```python
import pytest
from pricing import apply_discount


def test_ten_percent_off():
    assert apply_discount(50.0, 10) == 45.0


def test_zero_percent_changes_nothing():
    assert apply_discount(19.99, 0) == 19.99


def test_rejects_negative_percent():
    with pytest.raises(ValueError, match="0-100"):   # passes only if ValueError is raised
        apply_discount(10.0, -5)


def test_floats_need_approx():
    assert 0.1 + 0.2 == pytest.approx(0.3)            # plain == would fail


def test_deliberately_wrong():
    assert apply_discount(80.0, 25) == 55.0           # mistake in the test: should be 60.0
```

```bash
pytest -q
```

```text
....F                                                                    [100%]
=================================== FAILURES ===================================
___________________________ test_deliberately_wrong ____________________________

    def test_deliberately_wrong():
>       assert apply_discount(80.0, 25) == 55.0
E       assert 60.0 == 55.0
E        +  where 60.0 = apply_discount(80.0, 25)

test_pricing.py:23: AssertionError
=========================== short test summary info ============================
FAILED test_pricing.py::test_deliberately_wrong - assert 60.0 == 55.0
1 failed, 4 passed in 0.01s
```

Thanks to assertion rewriting, pytest shows both values and even the call that produced `60.0`; no special assert methods needed.

### 2. Fixtures, tmp_path, conftest and parametrize

`todo_store.py` saves todos in a JSON file:

```python
import json
from pathlib import Path


class TodoStore:
    """Keeps todo items in a JSON file."""

    def __init__(self, path: Path):
        self.path = path
        if not path.exists():
            path.write_text("[]", encoding="utf-8")

    def add(self, title: str) -> None:
        if not title.strip():
            raise ValueError("title must not be empty")
        items = self.all()
        items.append({"title": title.strip(), "done": False})
        self.path.write_text(json.dumps(items), encoding="utf-8")

    def all(self) -> list[dict]:
        return json.loads(self.path.read_text(encoding="utf-8"))
```

`conftest.py` (shared by every test file in this folder, no import needed):

```python
import pytest
from todo_store import TodoStore


@pytest.fixture
def store(tmp_path):                       # tmp_path: built-in fixture, a fresh temp folder
    s = TodoStore(tmp_path / "todos.json")
    yield s                                # the test runs at this point
    # code after yield is teardown; pytest removes old tmp_path folders itself
```

`test_todo_store.py`:

```python
import pytest


def test_new_store_is_empty(store):        # pytest injects the fixture by parameter name
    assert store.all() == []


def test_add_persists_to_disk(store):
    store.add("write tests")
    assert store.path.read_text(encoding="utf-8") == '[{"title": "write tests", "done": false}]'


@pytest.mark.parametrize(
    "raw, expected",
    [
        ("buy milk", "buy milk"),
        ("  padded  ", "padded"),
        ("émoji ✅", "émoji ✅"),
    ],
    ids=["plain", "strips-spaces", "unicode"],
)
def test_add_normalises_title(store, raw, expected):
    store.add(raw)
    assert store.all()[-1]["title"] == expected


@pytest.mark.parametrize("bad", ["", "   ", "\n"], ids=["empty", "spaces", "newline"])
def test_rejects_blank_titles(store, bad):
    with pytest.raises(ValueError):
        store.add(bad)
    assert store.all() == []               # nothing was written
```

```bash
pytest -v
```

```text
collected 8 items

test_todo_store.py::test_new_store_is_empty PASSED                       [ 12%]
test_todo_store.py::test_add_persists_to_disk PASSED                     [ 25%]
test_todo_store.py::test_add_normalises_title[plain] PASSED              [ 37%]
test_todo_store.py::test_add_normalises_title[strips-spaces] PASSED      [ 50%]
test_todo_store.py::test_add_normalises_title[unicode] PASSED            [ 62%]
test_todo_store.py::test_rejects_blank_titles[empty] PASSED              [ 75%]
test_todo_store.py::test_rejects_blank_titles[spaces] PASSED             [ 87%]
test_todo_store.py::test_rejects_blank_titles[newline] PASSED            [100%]

============================== 8 passed in 0.03s ===============================
```

Each test got its own fresh store in its own temporary folder, so tests cannot affect each other through the file.

### 3. Real world: mocking the network, then measuring coverage

`weather.py` isolates the network call in one small function, which makes it easy to fake:

```python
import json
from urllib.request import urlopen

API = "https://api.example.com/weather"


def fetch_json(url: str) -> dict:
    """The only function that touches the network."""
    with urlopen(url, timeout=5) as resp:
        return json.load(resp)


def describe(city: str) -> str:
    try:
        data = fetch_json(f"{API}?city={city}")
    except TimeoutError:
        return f"{city}: weather unavailable"
    temp = data["temp_c"]
    feel = "cold" if temp < 10 else "mild" if temp < 22 else "warm"
    return f"{city}: {temp:.0f}°C, {feel}"
```

`test_weather.py`:

```python
from unittest.mock import patch

import pytest
import weather


def test_describe_with_monkeypatch(monkeypatch):
    # replace weather.fetch_json for this test only; undone automatically afterwards
    monkeypatch.setattr(weather, "fetch_json", lambda url: {"temp_c": 4.6})
    assert weather.describe("Oslo") == "Oslo: 5°C, cold"


def test_describe_calls_the_right_url():
    # patch where the name is LOOKED UP: in the weather module
    with patch("weather.fetch_json", return_value={"temp_c": 25}) as fake:
        result = weather.describe("Lisbon")
    assert result == "Lisbon: 25°C, warm"
    fake.assert_called_once_with("https://api.example.com/weather?city=Lisbon")


def test_timeout_is_handled():
    with patch("weather.fetch_json", side_effect=TimeoutError):   # the mock raises
        assert weather.describe("Pune") == "Pune: weather unavailable"


@pytest.mark.parametrize("temp, feel", [(9.9, "cold"), (10, "mild"), (21.9, "mild"), (22, "warm")])
def test_boundaries(monkeypatch, temp, feel):
    monkeypatch.setattr(weather, "fetch_json", lambda url: {"temp_c": temp})
    assert weather.describe("X").endswith(feel)
```

```bash
pip install pytest-cov          # or: uv add --dev pytest-cov
pytest -q --cov=weather --cov-report=term-missing
```

```text
.......                                                                  [100%]
...
Name         Stmts   Miss  Cover   Missing
------------------------------------------
weather.py      14      2    86%   9-10
------------------------------------------
TOTAL           14      2    86%
7 passed in 0.05s
```

All seven tests run in milliseconds with no network. Coverage correctly reports that lines 9 and 10 (the real `urlopen` call) never ran: that thin wrapper is what an integration test against a real or local test server would cover. The boundary cases (exactly 10 and 22 degrees) are where off-by-one bugs live.

## Pitfalls

- **Tests that depend on each other or on order.** Shared global state or a shared file means a test passes alone but fails in the suite. Give each test fresh state through function-scoped fixtures and `tmp_path`.
- **Patching the wrong place.** `patch("urllib.request.urlopen")` does nothing if your module already did `from urllib.request import urlopen`. Patch the name in the module under test: `patch("weather.urlopen")`.
- **Over-mocking.** Tests that mock every collaborator only prove the code calls the mocks in a particular order, and break on every refactor. Mock only true boundaries (network, clock, randomness, external services), and prefer fakes or real lightweight dependencies (SQLite, tmp files) elsewhere.
- **Comparing floats with `==`.** Use `pytest.approx`. Similarly, don't assert on unordered things (sets turned to lists, dict iteration over unsorted data) as if they had a fixed order.
- **Asserting too little.** `assert result` passes for any truthy value. Assert the exact expected value or the specific exception and message.
- **Real time and randomness.** Tests using `time.sleep`, the current date or `random` are slow or **flaky** (pass sometimes, fail sometimes). Inject the clock or seed, or patch them.
- **Chasing 100% coverage.** Coverage shows what was executed, not what was verified. Use it to find untested code, not as a target that encourages assert-free tests.
- **Naming files so pytest cannot find them.** `tests_pricing.py` or a function called `check_discount` is silently ignored. Follow `test_*.py` and `test_*` naming, and watch the "collected N items" count.

> **Note:** A test you have never seen fail might not be testing anything. When you write a new test, break the code (or the expected value) once on purpose and confirm the test goes red.

## Revision questions

<details>
<summary>How does pytest discover tests, and what makes a test pass or fail?</summary>

It collects files named `test_*.py` or `*_test.py`, and within them functions named `test*` and methods of classes named `Test*`. A test passes if it finishes without raising; it fails if an `assert` fails or any exception escapes (unless expected via `pytest.raises`).

</details>

<details>
<summary>What is a fixture, and what does code after `yield` in a fixture do?</summary>

A fixture is a function decorated with `@pytest.fixture` that provides a resource to tests that name it as a parameter. Code before `yield` is setup, the yielded value goes to the test, and code after `yield` runs as teardown once the test finishes, whether it passed or failed.

</details>

<details>
<summary>Why must you patch `weather.fetch_json` rather than the place where `fetch_json` was originally defined, if another module imported it with `from weather import fetch_json`?</summary>

`from x import name` copies a reference into the importing module's namespace. The code under test looks the name up in its own module, so the patch must replace it there; patching the original location leaves the copied reference pointing at the real function.

</details>

<details>
<summary>What would happen if a fixture with `scope="session"` returned a mutable list that tests append to?</summary>

The same list would be shared by every test in the run, so items appended by one test would be visible to later ones. Results would depend on test order, making tests flaky. Use function scope for mutable state, or return immutable data from wide-scoped fixtures.

</details>

<details>
<summary>Your report says 95% coverage. Why might important bugs still be untested?</summary>

Coverage only records that lines executed, not that their results were checked. Tests can run code without meaningful asserts, miss boundary values, or never exercise particular branch combinations. Use branch coverage and review assertions, not just the percentage.

</details>

<details>
<summary>Practical: write a parametrized test for `apply_discount` covering 0%, 50% and 100% off a price of 80.</summary>

```python
import pytest
from pricing import apply_discount

@pytest.mark.parametrize("percent, expected", [(0, 80.0), (50, 40.0), (100, 0.0)])
def test_discount_levels(percent, expected):
    assert apply_discount(80.0, percent) == expected
```

</details>

## Related

- [[errors-exceptions]]
- [[modules-packages]]
- [[dataclasses-typing]]
- [[web-frameworks]]
- [[backend/testing-backend]]
- [[golang/testing-go]]
