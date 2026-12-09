---
title: "Web frameworks: FastAPI, Django, Flask"
summary: "How Python web apps work (routing, requests, responses, WSGI vs ASGI servers) and how the three main frameworks differ: Flask's minimal core, FastAPI's typed async APIs with automatic validation and docs, and Django's batteries-included stack. Plus how to choose."
parent: null
order: 100
level: intermediate
tags: [backend]
updated: 2026-12-09
sources:
  - https://fastapi.tiangolo.com/
  - https://fastapi.tiangolo.com/tutorial/dependencies/
  - https://fastapi.tiangolo.com/tutorial/testing/
  - https://flask.palletsprojects.com/en/stable/
  - https://docs.djangoproject.com/en/stable/
  - https://www.djangoproject.com/download/
  - https://docs.pydantic.dev/latest/
  - https://asgi.readthedocs.io/en/latest/
  - https://peps.python.org/pep-3333/
---

## TL;DR

A **web framework** turns HTTP requests into calls to your Python functions and turns their return values into HTTP responses, handling the plumbing (URL routing, parsing, errors, security) so you write only the logic. **Flask** is a small, flexible core you extend yourself. **FastAPI** builds JSON APIs from type hints: it validates input with Pydantic, supports `async`, and generates interactive API docs automatically. **Django** is "batteries included": ORM, migrations, admin site, auth, forms and templates in one coherent package. Pick FastAPI for typed APIs and async I/O, Django for database-backed products with admin and users, Flask for small apps or when you want to choose every piece.

## Explained simply

### The problem, before any jargon

A browser or another program talks to your service by sending a message over the network. The message arrives as raw text: "GET /books/1", a few lines of metadata, maybe some JSON. Your business logic is a normal Python function like `get_book(book_id)`. Something has to sit in between: read the raw text, work out which function to call, turn "1" into the integer 1, reject nonsense like a negative price, catch crashes, and turn your return value back into a properly formatted reply.

Writing that glue by hand for every endpoint is slow and easy to get wrong (and mistakes here are often security holes). A **web framework** is a library that does the glue for you, so you only write the functions.

### The picture to keep in your head

Picture a restaurant.

- A customer's order is an **HTTP request**. It has a **method** (the kind of action: GET to read, POST to create, PUT or PATCH to update, DELETE to remove), a **path** (which dish, like `/books/1`), **headers** (notes such as "I am sending JSON" or an API key), and sometimes a **body** (the details, often JSON).
- The dish that goes back is the **HTTP response**: a **status code** (200 OK, 201 Created, 404 Not Found, 422 for invalid input, 500 for a server crash), headers and a body.
- The front door and the host who lets guests in is the **application server**. It listens on a network port and hands each request to your app. It is a separate program, such as **Gunicorn** or **Uvicorn**.
- The head waiter is the **framework**. It reads each order, looks up which cook handles it (**routing**: matching method plus path to a function), converts the order into ingredients the cook understands (**request parsing**), and plates the result (**response building**).
- Each cook is a **view** (also called a **handler**): your Python function.
- Staff who touch every order on the way in and out (checking ID, logging, adding headers) are **middleware**.

The three main Python frameworks are three styles of restaurant:

- **Flask** is a food truck: a small core (routing, request object, responses, templates) and you pick your own suppliers for databases, forms and logins.
- **FastAPI** is a counter with a strict typed order form: the waiter checks every box before the cook sees it, and a printed menu on the wall (interactive API docs) updates itself.
- **Django** is a full-service restaurant with its own pantry (a database layer), manager's office (an admin site), reservation book (user accounts) and door security, all included.

### Step by step: one request through FastAPI

Here is a cut-down endpoint from a bookshop API:

```python
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI()

class BookIn(BaseModel):
    title: str
    price: float = Field(gt=0)      # price must be greater than 0

BOOKS = {1: {"title": "Dune", "price": 9.99}}

@app.get("/books/{book_id}")
def get_book(book_id: int):
    if book_id not in BOOKS:
        raise HTTPException(status_code=404, detail="Book not found")
    return BOOKS[book_id]
```

Follow three requests:

1. **`GET /books/1`.** Uvicorn receives the bytes and calls the app. FastAPI's router finds the pattern `/books/{book_id}` with method GET. The path piece is the text "1". Because the parameter is annotated `book_id: int`, FastAPI converts it to the integer 1, then calls `get_book(book_id=1)`. The function returns a dict; FastAPI turns it into JSON and sends status **200** with `{"title":"Dune","price":9.99}`.
2. **`GET /books/abc`.** Routing matches the same pattern, but "abc" cannot become an int. FastAPI never calls your function. It replies **422** with a message saying which field failed and why.
3. **`GET /books/99`.** Conversion works (99), the function runs, finds no book and raises `HTTPException`. FastAPI turns that exception into a **404** with `{"detail":"Book not found"}`.

| Request | Routed to | Converted value | Your code runs? | Status |
| --- | --- | --- | --- | --- |
| `GET /books/1` | `get_book` | 1 | yes | 200 |
| `GET /books/abc` | `get_book` | fails | no | 422 |
| `GET /books/99` | `get_book` | 99 | yes, raises | 404 |

Now a POST whose parameter is typed as `BookIn`. A class that inherits from **Pydantic**'s `BaseModel` describes a JSON shape with types and rules. FastAPI reads the request body into it. If the body is `{"title": "Bad", "price": -5}`, the rule `gt=0` fails and the client gets a 422 saying `price` should be greater than 0, again without a line of validation code from you.

In Flask you would read `request.get_json()` and write those checks yourself. In Django you would use a form or a serializer.

### WSGI and ASGI: how the server talks to the framework

The server and the framework need an agreed way to hand requests over. Python has two standards.

- **WSGI** is the original one. Each request occupies a worker until the reply is ready. If the view waits 200 ms for a database, that worker does nothing else for 200 ms. Flask and (by default) Django use WSGI, usually run by Gunicorn.
- **ASGI** is the newer, asynchronous one. A view written as `async def` can say "I am waiting on the network", and the same worker serves other requests meanwhile. It also supports long-lived connections such as WebSockets. FastAPI is built for ASGI and usually runs on Uvicorn; Django supports ASGI too.

The catch: inside an `async def` view you must not call slow blocking code (like `time.sleep` or a synchronous database driver), because it freezes every request on that worker. FastAPI runs plain `def` views in a thread pool to avoid this.

In production you run several worker processes behind a **reverse proxy** (such as Nginx or a cloud load balancer) that handles encryption (TLS) and static files.

### What each framework gives you for free

- **Flask**: routing, request and response objects, HTML templates, a development server. Validation, database access and login come from extensions you choose.
- **FastAPI**: type-hint-driven parsing and validation, response filtering by return type (so you never leak fields like password hashes), automatic API docs at `/docs`, and **dependency injection**: a view declares "I need a database session" with `Depends(...)`, FastAPI supplies it for each request, and tests can swap it for a fake.
- **Django**: an **ORM** (a layer that turns Python classes into database tables and Python method calls into SQL), **migrations** (scripted schema changes), the admin site, user accounts, forms, and security protections switched on by default.

### How you will use this

- Building a JSON API, especially one with typed input or lots of waiting on other services (for example, serving a machine learning model)? Reach for FastAPI.
- Building a product with users, a relational database and a back-office admin? Django saves months.
- Writing a tiny service, a prototype, or learning how web apps work? Flask keeps everything visible.
- Seeing a 422 response? Input failed validation before your code ran; read the error's `loc` field to see which part.
- Deploying? Never use the development server (`flask run`, `fastapi dev`, `manage.py runserver`); use Gunicorn or Uvicorn with several workers.

## Core idea

### What a web framework does

When a browser or another program calls your service, it sends an **HTTP request**: a **method** (GET to read, POST to create, PUT/PATCH to update, DELETE to remove), a **path** like `/books/42`, **headers** (metadata such as `Content-Type` or an API key), sometimes a **query string** (`?max_price=20`) and a **body** (often JSON). Your app sends back an **HTTP response**: a **status code** (200 OK, 201 Created, 404 Not Found, 422 Unprocessable Content, 500 Internal Server Error), headers and a body. (See [[backend/http-fundamentals]].)

Every framework provides the same core pieces:

- **Routing**: mapping a method and path pattern (`GET /books/{id}`) to a **view** or **handler** function.
- **Request parsing**: turning raw bytes into Python values (path parameters, query parameters, JSON body, form data, cookies).
- **Response building**: turning your return value into JSON or HTML with the right status code and headers.
- **Middleware**: code that wraps every request, for logging, CORS headers, authentication, compression.
- **Error handling**: converting exceptions into proper error responses.

### The server underneath: WSGI and ASGI

Your framework code does not listen on a network port itself. A separate **application server** accepts TCP connections, parses HTTP, and calls your app through a standard Python interface:

- **WSGI** (Web Server Gateway Interface, PEP 3333) is the original synchronous standard: one request per call, the worker is busy until the response is ready. Servers: **Gunicorn**, uWSGI, mod_wsgi. Flask and (by default) Django are WSGI apps.
- **ASGI** (Asynchronous Server Gateway Interface) is its async successor: the app is an `async` callable, so one worker can handle many concurrent requests while they await I/O, and it supports WebSockets and long-lived connections. Servers: **Uvicorn**, Hypercorn, Granian, Daphne. FastAPI (built on the **Starlette** toolkit) is ASGI-native; Django also supports ASGI.

In production you usually run several worker processes behind a **reverse proxy** such as Nginx or a cloud load balancer, which handles TLS and static files.

```mermaid
sequenceDiagram
  participant C as Client
  participant P as Reverse proxy
  participant S as App server
  participant F as Framework
  participant V as View function
  C->>P: GET /books/1
  P->>S: forward request
  S->>F: ASGI or WSGI call
  F->>F: middleware, routing, parsing
  F->>V: get_book(book_id=1)
  V-->>F: Book object
  F-->>S: 200 with JSON body
  S-->>P: response
  P-->>C: response
```

### Flask: the micro-framework

**Flask** (version 3.1 in late 2026) gives you routing, a request object, responses, templates (Jinja2) and a development server, and almost nothing else. Databases (usually SQLAlchemy via Flask-SQLAlchemy), forms, auth and migrations come from extensions you choose. Handlers are plain functions decorated with `@app.get("/path")` or `@app.route(...)`; returning a dict produces JSON. Its strengths are simplicity and flexibility; the cost is that every project assembles its own stack, and input validation is manual. Flask supports `async def` views, but each request still occupies a worker, since it is WSGI.

### FastAPI: typed, async APIs

**FastAPI** (0.1xx releases, requires Python 3.11+ in late 2026) uses **type hints** on your function parameters to decide where each value comes from and how to validate it (see [[dataclasses-typing]]):

- A parameter whose name appears in the path (`/books/{book_id}`) is a **path parameter**; `book_id: int` means "abc" is rejected with a 422.
- A simple-typed parameter not in the path is a **query parameter**.
- A parameter typed as a **Pydantic model** (a class inheriting `BaseModel` with typed fields) is read from the JSON **body**, parsed and validated; errors are returned as a detailed 422 response automatically.
- The **return type annotation** (or `response_model=`) filters and serialises the output, so you never accidentally leak fields such as password hashes.

From the same information FastAPI generates an **OpenAPI** schema (a machine-readable API description) and serves interactive documentation at `/docs` (Swagger UI) and `/redoc`.

**Dependency injection** with `Depends()` lets a view declare what it needs (a database session, the current user, settings); FastAPI calls the dependency for each request and passes the result in. Dependencies can depend on others, can `yield` for cleanup, and can be replaced in tests with `app.dependency_overrides`. You may write handlers with `async def` (for awaitable I/O) or plain `def` (FastAPI runs those in a thread pool so blocking code does not freeze the event loop; see [[asyncio]]).

### Django: batteries included

**Django** (6.1 is the current feature release; 5.2 is the long-term support release, with 6.2 LTS due in April 2027) is a full-stack framework for database-backed applications. It follows a **Model-View-Template** pattern:

- **Models**: Python classes describing database tables; the **ORM** (object-relational mapper) turns `Book.objects.filter(price__lt=20)` into SQL.
- **Migrations**: `makemigrations` and `migrate` evolve the database schema from model changes.
- **Views**: functions or classes that take a request and return a response.
- **Templates**: HTML with Django's template language.
- **URLconf**: `urls.py` maps paths to views.

It also includes the automatic **admin site** (a full CRUD back office generated from your models), user authentication and sessions, forms, security protections (CSRF, XSS, SQL injection, clickjacking) on by default, caching, internationalisation, and since 6.0 a built-in background tasks API and template partials. For JSON APIs, teams add **Django REST Framework** or **Django Ninja** (FastAPI-style type hints on Django).

```python
# A taste of Django (inside an app of a project created with `django-admin startproject`)
# models.py
from django.db import models

class Book(models.Model):
    title = models.CharField(max_length=200)
    price = models.DecimalField(max_digits=6, decimal_places=2)

# views.py
from django.http import JsonResponse

def cheap_books(request):
    books = Book.objects.filter(price__lt=20).values("id", "title", "price")  # one SQL query
    return JsonResponse({"books": list(books)})

# urls.py
from django.urls import path

urlpatterns = [path("books/cheap/", cheap_books)]
```

### Choosing

| | Flask | FastAPI | Django |
| --- | --- | --- | --- |
| Philosophy | minimal core, pick extensions | typed APIs from type hints | batteries included |
| Interface | WSGI | ASGI | WSGI or ASGI |
| Validation | manual or extension | automatic via Pydantic | forms, serializers (DRF) |
| Database | bring your own (SQLAlchemy) | bring your own (SQLAlchemy, SQLModel) | built-in ORM and migrations |
| Admin UI | extension | none built in | built in |
| API docs | extension | automatic OpenAPI and `/docs` | via DRF or Ninja |
| Async | async views, but WSGI | first-class | supported, ORM partly async |
| Best for | small services, prototypes, learning | JSON APIs, microservices, ML model serving | content sites, SaaS products, internal tools with users and admin |

```mermaid
flowchart TD
  A[New web project] --> B{"Mainly HTML pages, users, admin, relational data?"}
  B -->|yes| D[Django]
  B -->|no| C{"JSON API, typed, async I/O?"}
  C -->|yes| F[FastAPI]
  C -->|no| G{"Tiny app or full control?"}
  G -->|yes| H[Flask]
  G -->|no| F
```

## Example

All three examples need packages from PyPI. Create a virtual environment first (see [[modules-packages]]).

### 1. Flask: a tiny JSON to-do service

```bash
python -m pip install flask
```

`todo.py`:

```python
from flask import Flask, abort, request

app = Flask(__name__)
TODOS = [{"id": 1, "title": "learn flask", "done": False}]   # in-memory "database"


@app.get("/todos")
def list_todos():
    return TODOS                          # lists and dicts are returned as JSON


@app.post("/todos")
def add_todo():
    data = request.get_json(silent=True)  # None instead of an error if body isn't JSON
    if not data or not str(data.get("title", "")).strip():
        abort(400, description="title is required")   # manual validation
    todo = {"id": len(TODOS) + 1, "title": data["title"].strip(), "done": False}
    TODOS.append(todo)
    return todo, 201                      # (body, status code)
```

```bash
flask --app todo run                      # dev server on http://127.0.0.1:5000
# in a second terminal:
curl -s -X POST localhost:5000/todos -H "Content-Type: application/json" -d '{"title": "write notes"}'
curl -s localhost:5000/todos
curl -s -o /dev/null -w "%{http_code}\n" -X POST localhost:5000/todos -H "Content-Type: application/json" -d '{}'
```

```text
{"done":false,"id":2,"title":"write notes"}
[{"done":false,"id":1,"title":"learn flask"},{"done":false,"id":2,"title":"write notes"}]
400
```

Flask's default JSON output sorts keys, which is why `done` comes first. Everything about validation is up to you.

### 2. FastAPI: validation, status codes and docs for free

```bash
python -m pip install "fastapi[standard]"   # FastAPI + Uvicorn + the `fastapi` CLI
```

`main.py`:

```python
from typing import Annotated

from fastapi import FastAPI, HTTPException, Query, status
from pydantic import BaseModel, Field

app = FastAPI(title="Bookshop")


class BookIn(BaseModel):                      # what clients send
    title: str = Field(min_length=1, max_length=200)
    author: str
    price: float = Field(gt=0)                # must be greater than 0


class Book(BookIn):                           # what we return: input fields + id
    id: int


BOOKS: dict[int, Book] = {}


@app.post("/books", status_code=status.HTTP_201_CREATED)
def create_book(book: BookIn) -> Book:        # Pydantic model param => JSON body
    new = Book(id=len(BOOKS) + 1, **book.model_dump())
    BOOKS[new.id] = new
    return new


@app.get("/books")
def list_books(max_price: Annotated[float | None, Query(gt=0)] = None) -> list[Book]:
    # max_price is not in the path, so it is a query parameter: /books?max_price=20
    return [b for b in BOOKS.values() if max_price is None or b.price <= max_price]


@app.get("/books/{book_id}")
def get_book(book_id: int) -> Book:           # in the path, converted to int
    if book_id not in BOOKS:
        raise HTTPException(status_code=404, detail="Book not found")
    return BOOKS[book_id]
```

```bash
fastapi dev main.py                           # dev server with auto-reload on :8000
curl -s -X POST localhost:8000/books -H "Content-Type: application/json" \
     -d '{"title": "Dune", "author": "Frank Herbert", "price": 9.99}'
curl -s "localhost:8000/books?max_price=20"
curl -s localhost:8000/books/99
curl -s -X POST localhost:8000/books -H "Content-Type: application/json" \
     -d '{"title": "Bad", "author": "X", "price": -5}'
```

```text
{"title":"Dune","author":"Frank Herbert","price":9.99,"id":1}
[{"title":"Dune","author":"Frank Herbert","price":9.99,"id":1}]
{"detail":"Book not found"}
{"detail":[{"type":"greater_than","loc":["body","price"],"msg":"Input should be greater than 0","input":-5,"ctx":{"gt":0.0}}]}
```

The last request returned status 422 with a precise error, and we wrote no validation code. Open `http://localhost:8000/docs` to try every endpoint in the browser.

### 3. Real world: dependencies, an API key and tests with TestClient

Production apps inject shared resources (database sessions, settings, the current user) through dependencies, which also makes them easy to swap in tests.

`notes_api.py`:

```python
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field


class NoteIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class Note(NoteIn):
    id: int


class NoteRepo:
    """Stands in for a real database layer (e.g. SQLAlchemy session)."""
    def __init__(self) -> None:
        self._notes: dict[int, Note] = {}

    def add(self, text: str) -> Note:
        note = Note(id=len(self._notes) + 1, text=text)
        self._notes[note.id] = note
        return note

    def all(self) -> list[Note]:
        return list(self._notes.values())


_repo = NoteRepo()


def get_repo() -> NoteRepo:                   # dependency: provides the repository
    return _repo


def require_api_key(x_api_key: Annotated[str | None, Header()] = None) -> None:
    # reads the "X-API-Key" header (underscores become hyphens)
    if x_api_key != "s3cret":                 # real apps: compare against a secret from settings
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="invalid API key")


Repo = Annotated[NoteRepo, Depends(get_repo)]  # reusable annotated dependency
app = FastAPI()


@app.post("/notes", status_code=201, dependencies=[Depends(require_api_key)])
def add_note(payload: NoteIn, repo: Repo) -> Note:
    return repo.add(payload.text)


@app.get("/notes")
async def list_notes(repo: Repo) -> list[Note]:   # async def is fine: no blocking calls
    return repo.all()
```

`test_notes_api.py`:

```python
import pytest
from fastapi.testclient import TestClient

from notes_api import NoteRepo, app, get_repo


@pytest.fixture
def client():
    fresh = NoteRepo()                                 # isolated state for each test
    app.dependency_overrides[get_repo] = lambda: fresh # swap the real dependency
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_requires_api_key(client):
    r = client.post("/notes", json={"text": "hi"})
    assert r.status_code == 401
    assert r.json() == {"detail": "invalid API key"}


def test_add_and_list(client):
    r = client.post("/notes", json={"text": "hi"}, headers={"X-API-Key": "s3cret"})
    assert r.status_code == 201
    assert r.json() == {"text": "hi", "id": 1}
    assert client.get("/notes").json() == [{"text": "hi", "id": 1}]


def test_rejects_empty_text(client):
    r = client.post("/notes", json={"text": ""}, headers={"X-API-Key": "s3cret"})
    assert r.status_code == 422
```

```bash
python -m pip install pytest      # TestClient also needs httpx, included in fastapi[standard]
pytest -q
```

```text
...                                                                      [100%]
3 passed in 0.30s
```

`TestClient` calls the app in-process, without starting a server, so tests are fast. Overriding `get_repo` gives every test an empty repository; the same trick swaps a real database for a test database.

## Pitfalls

- **Running the development server in production.** `flask run`, `fastapi dev` and `manage.py runserver` are single-process, auto-reloading and not hardened. Use Gunicorn (WSGI) or Uvicorn/`fastapi run` with several workers behind a reverse proxy.
- **Blocking calls inside `async def` views.** A synchronous database driver or `requests.get` inside an `async def` FastAPI endpoint freezes the event loop for every request. Use async libraries, or declare the endpoint with plain `def` so FastAPI runs it in a thread pool.
- **Global mutable state as a database.** In-memory dicts like the examples above are lost on restart and are not shared between worker processes, so different requests see different data. Use a real database (PostgreSQL, or SQLite for small single-process apps).
- **Trusting input.** Every field from a request is attacker-controlled. Validate with Pydantic models or Django forms/serializers, use the ORM or parameterised queries (never f-strings in SQL), and return only intended fields via response models.
- **Hard-coded secrets and `DEBUG = True` in production.** Debug pages leak source code and settings. Load secrets from environment variables or a secrets manager, and turn debug off in deployed environments.
- **N+1 queries in ORMs.** Looping over Django objects and touching a related field fires one query per row. Use `select_related`/`prefetch_related` (Django) or eager loading (SQLAlchemy).
- **Picking a framework for hype.** A team rebuilding Django's admin, auth and migrations on top of FastAPI spends months on solved problems; a high-concurrency JSON microservice in Django may carry weight it doesn't need. Match the framework to the shape of the project.
- **Forgetting CORS for browser clients.** A front end on another origin gets blocked by the browser unless the API sends CORS headers. Configure FastAPI's `CORSMiddleware`, `django-cors-headers` or `flask-cors` with an explicit list of allowed origins.

> **Note:** All three frameworks are production-proven. The decision is about what the project needs built in: an admin, ORM and auth (Django), typed async JSON APIs with automatic validation and docs (FastAPI), or a minimal core you assemble yourself (Flask).

## Revision questions

<details>
<summary>What is the difference between WSGI and ASGI, and which frameworks use which?</summary>

WSGI is the synchronous interface between Python servers and apps: each request occupies a worker until it completes. ASGI is the asynchronous successor, letting one worker interleave many requests that are awaiting I/O and supporting WebSockets. Flask is WSGI, FastAPI is ASGI, and Django supports both.

</details>

<details>
<summary>How does FastAPI decide whether a function parameter comes from the path, the query string or the body?</summary>

If the parameter's name appears in the path template (`/books/{book_id}`) it is a path parameter. If it is typed as a Pydantic model it is read from the JSON body. Otherwise, simple types (int, str, float, bool, optional versions) are query parameters. `Query()`, `Header()`, `Body()` and similar markers make it explicit.

</details>

<details>
<summary>What would happen if a FastAPI `async def` endpoint called `time.sleep(2)`?</summary>

The event loop thread would block for 2 seconds, so every other request handled by that worker would stall too. Use `await asyncio.sleep(2)`, or declare the endpoint with plain `def`, which FastAPI runs in a thread pool.

</details>

<details>
<summary>Name three things Django provides out of the box that Flask and FastAPI leave to third-party libraries.</summary>

Any three of: an ORM with migrations, an automatic admin site, user authentication and sessions, forms, a template engine with built-in security protections such as CSRF, and caching and internationalisation frameworks.

</details>

<details>
<summary>Why is dependency injection (`Depends`) useful for testing?</summary>

Views declare what they need instead of creating it themselves, so a test can replace the provider with `app.dependency_overrides` (a fake repository, a test database, a fixed user) without changing application code or patching internals.

</details>

<details>
<summary>Practical: add a FastAPI endpoint `DELETE /books/{book_id}` that returns 204 on success and 404 if the book does not exist.</summary>

```python
from fastapi import HTTPException, Response, status

@app.delete("/books/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_book(book_id: int) -> Response:
    if BOOKS.pop(book_id, None) is None:
        raise HTTPException(status_code=404, detail="Book not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
```

</details>

## Related

- [[asyncio]]
- [[dataclasses-typing]]
- [[testing-pytest]]
- [[backend/rest-api-design]]
- [[backend/orm-migrations]]
- [[nodejs/express-fastify]]
