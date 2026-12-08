---
title: "Pydantic v2: validated models and settings"
summary: "Define data shapes as type-hinted classes that validate and coerce input: BaseModel, Field constraints, validators, model_dump and model_dump_json, pydantic-settings for configuration, and when to choose dataclasses instead."
parent: oop
order: 30
level: intermediate
tags: [python, pydantic, validation, typing, settings]
updated: 2026-12-08
sources:
  - https://docs.pydantic.dev/latest/
  - https://docs.pydantic.dev/latest/concepts/models/
  - https://docs.pydantic.dev/latest/concepts/validators/
  - https://docs.pydantic.dev/latest/concepts/serialization/
  - https://docs.pydantic.dev/latest/concepts/pydantic_settings/
  - https://docs.pydantic.dev/latest/migration/
---

## TL;DR

**Pydantic** is the most widely used Python library for **data validation**: you describe data with a class and type hints (`class User(BaseModel): id: int`), and Pydantic **parses and checks** any input (a dict, JSON, environment variables) at runtime, converting it to the right types or raising a detailed `ValidationError`. Use `Field` for constraints, `@field_validator` and `@model_validator` for custom rules, `model_dump()` and `model_dump_json()` to serialise, and **pydantic-settings** to load configuration from the environment. Pydantic v2 (2023) has its core written in Rust and is fast; FastAPI is built on it.

## Core idea

### The problem: untrusted data

Type hints in plain Python are not enforced (see [[dataclasses-typing]]). Yet programs constantly receive data from outside: JSON from an API, a form, a config file, environment variables. That data can be missing, the wrong type (`"42"` instead of `42`) or out of range. Writing `if not isinstance(...)` checks by hand for every field is tedious and error-prone. **Validation** means checking that data matches the shape and rules you expect, at the **boundary** where it enters your program, so the rest of your code can trust it.

Pydantic turns your type hints into a validator. After construction, a model instance is guaranteed to hold correct, converted values.

### BaseModel

A **model** is a class inheriting from `pydantic.BaseModel`. Each annotated class attribute is a **field**:

```python
from pydantic import BaseModel

class User(BaseModel):
    id: int
    name: str
    age: int = 18          # default makes the field optional
```

Creating `User(id="42", name="Ada")` runs validation. Required fields have no default; `int | None = None` means "may be missing or None". Mutable defaults like `[]` are safe, because Pydantic copies them per instance, though `Field(default_factory=list)` states the intent more clearly. Models can nest: a field typed as another model (or `list[Address]`) validates recursively. Field values are read as attributes (`user.name`); models are mutable by default and do **not** re-validate on assignment unless you set `validate_assignment=True` (or make them immutable with `frozen=True`).

### Validation and coercion

By default Pydantic works in **lax mode**: it **coerces** (converts) sensible inputs to the declared type. `"42"` becomes `42`, `"2026-12-08"` becomes a `date`, `"yes"` becomes `True`, `3.0` becomes `3`. It refuses lossy or nonsensical conversions: `"abc"` for an `int` or `3.7` for an `int` fails. **Strict mode** (`ConfigDict(strict=True)`, or `Field(strict=True)`, or the `Strict` annotation types) disables most coercion, so `"5"` is rejected for an `int`. Choose lax for user-facing input such as query strings and env vars, strict when data should already be typed.

All failures from one validation call are collected into a single **`ValidationError`**. `e.errors()` returns a list of dicts with `loc` (the path to the field, for example `('items', 0, 'price')`), `type` (a stable code such as `int_parsing`), `msg` (human text) and `input`. Show `msg` to humans, program against `type`.

The main entry points are:

| Call | Input | Use |
| --- | --- | --- |
| `Model(**data)` | keyword arguments | normal construction |
| `Model.model_validate(obj)` | a dict or object | parse already-loaded data |
| `Model.model_validate_json(text)` | a JSON string or bytes | parse and validate in one fast step (preferred for JSON) |
| `TypeAdapter(list[int]).validate_python(x)` | any type | validate things that are not models |

```mermaid
flowchart LR
  A["Raw input<br/>dict, JSON, env"] --> B["Pydantic validation"]
  B -->|valid| C["Typed model instance"]
  B -->|invalid| D["ValidationError"]
  C --> E["Your code trusts the types"]
  D --> F["Return 422 or log"]
```

### Field: constraints and metadata

`Field()` adds rules and documentation to a field:

- Number constraints: `gt`, `ge`, `lt`, `le`, `multiple_of`.
- String and collection constraints: `min_length`, `max_length`, `pattern` (a regular expression).
- `default`, `default_factory` (a function called per instance, such as `list` or `uuid4`).
- `alias` (the name in the input data, for example `"userId"`), `description`, `examples`.
- `exclude=True` (leave out of serialisation) and `repr=False`.

For reuse, put the constraint in the type with `Annotated`: `Username = Annotated[str, Field(min_length=3)]`. Pydantic also ships ready-made special types: `HttpUrl`, `SecretStr` (masks itself in logs), `PositiveInt`, `UUID`, `Decimal`, and `EmailStr` (needs the `email-validator` extra, `pip install "pydantic[email]"`).

### Validators

Constraints cover common rules; **validators** are functions for the rest.

- **`@field_validator("name")`** (with `@classmethod`) validates or transforms one field. In the default `mode="after"` it receives the value *after* Pydantic's own type conversion; `mode="before"` sees the raw input, useful to preprocess messy data. Raise `ValueError` or `AssertionError` to reject; the message goes into the error.
- **`@model_validator(mode="after")`** runs after all fields are valid and receives the whole instance: ideal for cross-field rules like "end date after start date". `mode="before"` sees the raw input.
- **`Annotated[int, AfterValidator(fn)]`** attaches a reusable validator to a type.

Return the (possibly modified) value from a field validator; otherwise the field becomes `None`.

### Serialization

**Serialization** converts a model back to plain data:

- `model_dump()` returns a dict of Python objects (a `date` stays a `date`).
- `model_dump(mode="json")` returns only JSON-compatible values (a `date` becomes a string).
- `model_dump_json()` returns a JSON string directly, quickly.
- Options: `include`, `exclude`, `by_alias=True`, `exclude_none=True`, `exclude_unset=True` (only fields the caller actually set), `exclude_defaults=True`.
- `@field_serializer` and `@computed_field` customise output and add derived values.

Round trips work: `Model.model_validate_json(m.model_dump_json())` gives back an equal model. `Model.model_json_schema()` produces a **JSON Schema**, the basis of API documentation in FastAPI (see [[web-frameworks]]). `model_copy(update={...})` makes a copy with changed fields (without validating them).

### Configuration with ConfigDict

Behaviour is set per model through `model_config = ConfigDict(...)`: `extra="forbid"` rejects unknown keys (the default `"ignore"` drops them silently), `frozen=True` makes instances immutable and hashable, `validate_assignment=True`, `str_strip_whitespace=True`, `populate_by_name=True`, `from_attributes=True` (read from objects such as ORM rows), and `strict=True`.

### Settings with pydantic-settings

Application configuration (database URL, API keys, feature flags) usually comes from **environment variables**. Since v2 this lives in a separate package: `pip install pydantic-settings`. A class inheriting from `BaseSettings` is a model whose fields are filled automatically from the environment, validated like any other model, so a missing or malformed value stops the app **at start-up** with a clear error instead of failing later.

Sources, from highest to lowest priority: arguments passed to the constructor, environment variables, a `.env` file (`env_file`), a secrets directory, then field defaults. Useful settings (in `SettingsConfigDict`): `env_prefix="APP_"`, `env_file=".env"`, `env_nested_delimiter="__"` (so `APP_DB__HOST` fills `db.host`), and `extra="ignore"`. Complex types such as lists are read from JSON in the variable. Use `SecretStr` for keys so they print as `**********`; call `.get_secret_value()` when you really need the text. Keep `.env` out of version control.

### Pydantic versus dataclasses

| | `dataclasses.dataclass` | Pydantic `BaseModel` |
| --- | --- | --- |
| Runtime validation | none | yes, with coercion |
| Parses JSON and dicts | no | yes |
| Speed to create | fastest | slower (but Rust-backed) |
| Dependency | standard library | third-party |
| JSON Schema, serialisation | manual | built in |
| Best for | internal data holders already trusted | any data crossing a boundary |

Rule of thumb: use a plain `dataclass` (or `NamedTuple`) for internal data you build yourself, and Pydantic where data comes from outside or must be serialised. Pydantic also offers `pydantic.dataclasses.dataclass` (a dataclass with validation) and `TypeAdapter` for validating plain types or stdlib dataclasses, so you can mix them. Classes with only typed fields, methods and `__init__` behave like [[oop]] classes, and the decorators used in validators are covered in [[decorators]].

### Pydantic v1 versus v2

Pydantic v2 (June 2023) rewrote the core in Rust (`pydantic-core`) for much faster validation. Many v1 names were renamed: `.dict()` became `model_dump()`, `.json()` became `model_dump_json()`, `parse_obj` became `model_validate`, `@validator` became `@field_validator`, `@root_validator` became `@model_validator`, `class Config` became `model_config`, and `Optional[int]` without a default became *required* (in v1 it silently defaulted to `None`). Old names still work for now with deprecation warnings; read the migration guide when upgrading. Current 2.x releases run on Python 3.14 (support added in 2.12); check the release notes for the minimum Python version.

## Explained simply

Imagine a **customs desk** at an airport. Travellers (raw input) arrive with all kinds of luggage and paperwork. The officer (Pydantic) checks everything against a form (your model): is the passport number a number? Is the age sensible? Is the date written in a date format? Small fixes are done on the spot ("42" written as text becomes the number 42), but anything suspicious is stopped, and the officer writes **every** problem on one report (the `ValidationError`), not just the first.

Once through customs, the traveller is inside the country (your program), and nobody inside needs to re-check the passport. That is the whole point: validate once, at the border, and trust the data afterwards. `pydantic-settings` is the same desk for the environment: the app will not open for business unless the license number and database address are present and valid.

## Example

### 1. A model: coercion, defaults and readable errors

```python
from datetime import date
from pydantic import BaseModel, Field, ValidationError


class User(BaseModel):
    id: int
    name: str = Field(min_length=2, max_length=50)
    email: str
    age: int = Field(default=18, ge=0, le=130)          # constraint plus default
    tags: list[str] = []                                 # copied for each instance
    joined: date | None = None


u = User(id="42", name="Ada", email="ada@example.com", joined="2026-12-08")
print(u)
print(repr(u.id), type(u.joined))                        # "42" became 42, text became a date
print(u.model_dump())

try:
    User(id="abc", name="A", email="x", age=200)         # three separate problems
except ValidationError as e:
    print(e.error_count(), "errors")
    for err in e.errors():
        print(err["loc"], err["type"], "-", err["msg"])

u.age = "30"                                             # assignments are NOT validated by default
print(repr(u.age))
```

Expected output:

```text
id=42 name='Ada' email='ada@example.com' age=18 tags=[] joined=datetime.date(2026, 12, 8)
42 <class 'datetime.date'>
{'id': 42, 'name': 'Ada', 'email': 'ada@example.com', 'age': 18, 'tags': [], 'joined': datetime.date(2026, 12, 8)}
3 errors
('id',) int_parsing - Input should be a valid integer, unable to parse string as an integer
('name',) string_too_short - String should have at least 2 characters
('age',) less_than_equal - Input should be less than or equal to 130
'30'
```

### 2. Validators, config and serialization

```python
from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated, Self

from pydantic import (AfterValidator, BaseModel, ConfigDict, Field, ValidationError,
                      computed_field, field_serializer, field_validator, model_validator)


def must_be_positive(v: int) -> int:
    if v <= 0:
        raise ValueError("must be positive")
    return v


PositiveSeats = Annotated[int, AfterValidator(must_be_positive)]   # reusable validated type


class Signup(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, validate_assignment=True, extra="forbid")

    username: str = Field(min_length=3, pattern=r"^[a-z0-9_]+$")   # checked after stripping spaces
    password: str
    confirm: str
    seats: PositiveSeats = 1

    @field_validator("username")
    @classmethod
    def lower(cls, v: str) -> str:
        return v.lower()                      # always return the value

    @model_validator(mode="after")
    def passwords_match(self) -> Self:        # cross-field rule, runs after all fields are valid
        if self.password != self.confirm:
            raise ValueError("passwords do not match")
        return self


s = Signup(username="  ada_99 ", password="pw", confirm="pw", seats="3")
print(s)
for bad in [dict(username="AD", password="a", confirm="a"),
            dict(username="ada", password="a", confirm="b"),
            dict(username="ada", password="a", confirm="a", seats=0, extra=1)]:
    try:
        Signup(**bad)
    except ValidationError as e:
        for err in e.errors():
            print(err["loc"], "|", err["msg"])
try:
    s.seats = -1                              # validate_assignment=True checks this
except ValidationError as e:
    print("assign:", e.errors()[0]["msg"])


class Order(BaseModel):
    price: Decimal
    qty: int
    created: datetime

    @computed_field                           # included in the dump, derived from other fields
    @property
    def total(self) -> Decimal:
        return self.price * self.qty

    @field_serializer("created")              # customise how one field is written out
    def ser_created(self, v: datetime) -> str:
        return v.strftime("%Y-%m-%d")


o = Order(price="9.99", qty=3, created=datetime(2026, 12, 8, 10, 0, tzinfo=timezone.utc))
print(o.model_dump())                         # Python objects (Decimal stays Decimal)
print(o.model_dump_json())                    # JSON text, Decimal becomes a string
print(o.model_dump(mode="json", exclude={"created"}))
o2 = Order.model_validate_json('{"price": "1.50", "qty": "2", "created": "2026-01-01T00:00:00Z"}')
print(o2.total, o2.created)
```

Expected output:

```text
username='ada_99' password='pw' confirm='pw' seats=3
('username',) | String should have at least 3 characters
() | Value error, passwords do not match
('seats',) | Value error, must be positive
('extra',) | Extra inputs are not permitted
assign: Value error, must be positive
{'price': Decimal('9.99'), 'qty': 3, 'created': '2026-12-08', 'total': Decimal('29.97')}
{"price":"9.99","qty":3,"created":"2026-12-08","total":"29.97"}
{'price': '9.99', 'qty': 3, 'total': '29.97'}
3.00 2026-01-01 00:00:00+00:00
```

Note that `Decimal` keeps exact money arithmetic: `9.99 * 3` is exactly `29.97`. The third bad input produced two errors (`seats` and the forbidden `extra`) in one `ValidationError`.

### 3. Settings from the environment, and Pydantic versus a dataclass

```bash
pip install pydantic-settings        # separate package in v2
```

```python
import os
from dataclasses import dataclass

from pydantic import BaseModel, SecretStr, TypeAdapter, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="APP_", env_file=".env", extra="ignore")

    debug: bool = False
    port: int = 8000
    database_url: str = "sqlite:///dev.db"
    api_key: SecretStr                         # no default: required
    allowed_hosts: list[str] = ["localhost"]   # read as JSON from the variable


# Normally set outside the program (shell, Docker, CI); done here to keep the demo self-contained
os.environ["APP_PORT"] = "9000"
os.environ["APP_DEBUG"] = "yes"                # lax mode accepts yes/true/1/on
os.environ["APP_API_KEY"] = "s3cret"
os.environ["APP_ALLOWED_HOSTS"] = '["a.com","b.com"]'

s = Settings()
print(s)                                       # the secret is masked
print(s.port, s.debug, s.api_key.get_secret_value())
print(Settings(port=1234).port)                # constructor arguments beat the environment

del os.environ["APP_API_KEY"]
try:
    Settings()
except ValidationError as e:
    print(e.errors()[0]["loc"], e.errors()[0]["type"])   # fails at start-up, clearly


# Dataclass versus BaseModel: the dataclass keeps the wrong type
@dataclass
class DC:
    x: int


class PM(BaseModel):
    x: int


print(repr(DC(x="5").x), repr(PM(x="5").x))    # '5' versus 5
print(TypeAdapter(list[int]).validate_python(["1", 2, 3.0]))   # validate a non-model type
```

Expected output:

```text
debug=True port=9000 database_url='sqlite:///dev.db' api_key=SecretStr('**********') allowed_hosts=['a.com', 'b.com']
9000 True s3cret
1234
('api_key',) missing
'5' 5
[1, 2, 3]
```

In real projects put `APP_API_KEY=...` in a `.env` file (git-ignored) or in your deployment's secret store, and create one `Settings()` instance at start-up (often cached with `functools.lru_cache`) that the rest of the application imports.

## Pitfalls

- **Assuming validation happens on assignment.** `user.age = "30"` stores the string silently by default. Set `validate_assignment=True`, or make models `frozen=True` and build new ones with `model_copy`.
- **Surprise coercion in lax mode.** `"1"` becomes `1`, `"yes"` becomes `True`, and numeric strings are accepted. When that is too forgiving (for example IDs that must be real integers), use strict mode on the model or field.
- **Unknown keys disappearing.** By default, extra input keys are ignored without warning, which hides typos such as `emial`. Use `extra="forbid"` for API payloads and config.
- **Forgetting to return from a field validator.** A validator that does not `return v` sets the field to `None`. Always return the value, and raise `ValueError` (not `print` or `assert` in production-optimised code) to reject.
- **Using v1 syntax.** `@validator`, `.dict()`, `class Config` and `Optional[int]` meaning "optional" are v1 habits that now warn or behave differently. Use `field_validator`, `model_dump`, `model_config`, and write `int | None = None` explicitly.
- **Putting secrets into code or logs.** Use `SecretStr`, load keys through `pydantic-settings`, and keep `.env` in `.gitignore`. `model_dump()` still holds the `SecretStr` object and `get_secret_value()` reveals it, so never pass settings objects into responses or logs.
- **Validating inside hot loops unnecessarily.** Creating many millions of tiny models is slower than dataclasses. Validate at the boundary once, and use plain dataclasses or tuples inside. For JSON input prefer `model_validate_json` over `json.loads` followed by `Model(**data)`.

> **Note:** A `ValidationError` is a subclass of `ValueError`. In web frameworks such as FastAPI it is converted to a 422 response automatically; elsewhere, catch it at the boundary and report `e.errors()` to the caller rather than the raw traceback.

## Revision questions

<details>
<summary>What does Pydantic do that a plain dataclass does not?</summary>

Pydantic validates and coerces data at runtime according to the type hints: it converts `"42"` to `42`, checks constraints, collects all errors into a `ValidationError`, parses JSON, and serialises back with `model_dump` and `model_dump_json`. A dataclass only generates `__init__`, `__repr__` and `__eq__`, and stores whatever you pass, wrong types included. Use Pydantic for data crossing a boundary and dataclasses for trusted internal data.

</details>

<details>
<summary>What is the difference between lax and strict mode?</summary>

Lax mode (the default) converts compatible inputs: strings to numbers, ISO strings to dates, `"yes"` to `True`. Strict mode accepts only values already of the right type, so `"5"` is rejected for an `int`. Enable it with `ConfigDict(strict=True)` or per field with `Field(strict=True)`. Lax suits user and environment input; strict suits already-typed data.

</details>

<details>
<summary>How do you validate that `end_date` is after `start_date`?</summary>

Use a model validator, because the rule involves two fields:

```python
from datetime import date
from typing import Self
from pydantic import BaseModel, model_validator

class Trip(BaseModel):
    start_date: date
    end_date: date

    @model_validator(mode="after")
    def check_order(self) -> Self:
        if self.end_date <= self.start_date:
            raise ValueError("end_date must be after start_date")
        return self
```

It runs after both fields are individually valid and receives the instance.

</details>

<details>
<summary>What is the difference between `model_dump()`, `model_dump(mode="json")` and `model_dump_json()`?</summary>

`model_dump()` returns a dict that may contain Python objects such as `date`, `Decimal` and `UUID`. With `mode="json"` the dict contains only JSON-compatible values (dates become strings). `model_dump_json()` goes straight to a JSON string, which is faster than dumping to a dict and calling `json.dumps`. All three accept `include`, `exclude`, `by_alias`, `exclude_none` and `exclude_unset`.

</details>

<details>
<summary>How does pydantic-settings decide a value, and what happens if a required setting is missing?</summary>

Priority is, from highest: arguments to the constructor, environment variables (with the configured `env_prefix`), the `.env` file, the secrets directory, then field defaults. Values are validated and converted by the field types. If a required field has no value anywhere, `Settings()` raises a `ValidationError` with type `missing`, so the application fails at start-up with a clear message.

</details>

<details>
<summary>Name three renames when migrating from Pydantic v1 to v2.</summary>

`.dict()` became `model_dump()`, `.json()` became `model_dump_json()`, `parse_obj` became `model_validate`, `@validator` became `@field_validator`, `@root_validator` became `@model_validator`, and `class Config` became `model_config = ConfigDict(...)`. Also, `Optional[int]` with no default is now required. `BaseSettings` moved to the separate `pydantic-settings` package.

</details>

## Related

- [[dataclasses-typing]] for dataclasses and type hints, the foundations Pydantic builds on
- [[oop]] for classes, inheritance and properties
- [[decorators]] for how `@field_validator` style decorators work
- [[web-frameworks]] for FastAPI, which uses Pydantic for request and response models
- [[errors-exceptions]] for handling `ValidationError`
- [[data-model-dunder]] for the special methods behind model behaviour
