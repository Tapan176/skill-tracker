---
title: "Databases in Go"
summary: "Talking to SQL databases from Go: database/sql and drivers, the built-in connection pool, Query vs QueryRow vs Exec, placeholders and SQL injection, NULLs, transactions, pgx and pgxpool for PostgreSQL, and generating type-safe code with sqlc."
parent: http-servers-go
order: 10
level: intermediate
tags: [backend]
updated: 2026-12-09
sources:
  - https://pkg.go.dev/database/sql
  - https://go.dev/doc/database/
  - https://go.dev/doc/database/manage-connections
  - https://go.dev/doc/database/execute-transactions
  - https://go.dev/doc/database/sql-injection
  - https://pkg.go.dev/github.com/jackc/pgx/v5
  - https://pkg.go.dev/github.com/jackc/pgx/v5/pgxpool
  - https://docs.sqlc.dev/en/latest/
---

## TL;DR

Go's standard `database/sql` package gives one API for every SQL database; a **driver** package plugs in the specific database. `sql.Open` returns a `*sql.DB`, which is not a single connection but a **connection pool** that is safe for concurrent use: create it once and share it. Use `QueryContext` for many rows, `QueryRowContext` for one, `ExecContext` for writes, always with **placeholders** (never string concatenation). Wrap multi-step changes in a **transaction**. For PostgreSQL, **pgx** is the go-to driver, and **sqlc** generates type-safe Go functions from plain SQL.

## Explained simply

### The problem, before any jargon

A web server written in Go might handle hundreds of requests at the same moment, and most of them need to read or write the database. Talking to a database means opening a network connection, logging in, and keeping that connection alive. Opening one takes real time (a handshake and authentication), and the database server only allows a limited number at once.

So a Go program needs answers to a few practical questions. How do I talk to PostgreSQL, MySQL or SQLite without learning three different APIs? How do I share a small number of connections between hundreds of goroutines? How do I send user input to the database without letting a malicious user rewrite my query? And how do I make two updates either both happen or neither happen? Go's standard `database/sql` package, plus a few community tools, answers all four.

### The picture to keep in your head

Picture a bank with a row of teller windows.

- The database is the vault behind the counter. Each teller window is a **connection**: a live, logged-in channel to the database.
- The bank manager is `*sql.DB`. Despite the name, it is not one connection. It is a **connection pool**: it keeps some windows open, hands a free one to whoever asks, and takes it back when they are done. It is safe to share between goroutines, so you create **one** manager at startup and pass it everywhere.
- The manager speaks a general language. Each database brand needs a translator, the **driver** (for example `pgx` for PostgreSQL). You register it with a blank import such as `import _ "github.com/jackc/pgx/v5/stdlib"`.
- Customers fill in printed forms rather than writing free-text letters. A **placeholder** (`$1` in PostgreSQL, `?` in MySQL and SQLite) is a box on the form. Whatever goes in the box is treated as data, never as part of the instruction. That is what blocks **SQL injection**, the attack where input like `x' OR '1'='1` is pasted into the SQL text and changes its meaning.
- A transfer slip that needs two stamps is a **transaction**: if the second stamp fails, the first is torn up too (**rollback**). If both succeed, the slip is filed (**commit**).

There are three ways to talk at the window, and you pick by what you expect back:

- `ExecContext`: "do this, tell me how many rows changed" (insert, update, delete).
- `QueryRowContext`: "give me exactly one row" (returns `sql.ErrNoRows` if there is none).
- `QueryContext`: "give me any number of rows", which hands you a `*sql.Rows` you must read and then **close**.

### Step by step: a pool of two and one leaked window

Say you set `db.SetMaxOpenConns(2)`, so the bank has at most two windows. Three handlers run at once.

```go
rows, err := db.QueryContext(ctx, "SELECT id, name FROM users")
if err != nil { return err }
// bug: no defer rows.Close()
for rows.Next() { /* scan */ break } // stops after the first row
```

| Time | Event | Window 1 | Window 2 | Waiting |
| --- | --- | --- | --- | --- |
| t1 | Handler A runs the buggy query | A | free | none |
| t2 | Handler B runs a correct query with `defer rows.Close()` | A | B | none |
| t3 | B finishes, `rows.Close()` returns window 2 | A (never closed) | free | none |
| t4 | Handler C arrives and takes window 2 | A | C | none |
| t5 | Handler D arrives | A | C | D |
| t6 | C finishes and returns window 2; D takes it | A | D | none |

Window 1 stays stuck until A's `rows` is closed or A's context is cancelled. The garbage collector does not hand it back, and if A used `context.Background()` the context is never cancelled. Repeat the bug a second time and both windows are stuck: every new request waits until its context deadline expires, and the service looks hung even though the database is idle. The fix is one line, `defer rows.Close()` right after the error check, plus checking `rows.Err()` after the loop so a dropped connection mid-read is not mistaken for "no more rows".

### Step by step: a transfer that cannot half-happen

Alice has 100, Bob has 20. Move 30 from Alice to Bob.

1. `tx, err := db.BeginTx(ctx, nil)`: the manager reserves one window for this transaction only.
2. `defer tx.Rollback()`: a safety net. If anything below returns early, the work is undone. After a successful commit it does nothing.
3. `tx.QueryRowContext(... "SELECT balance ... WHERE id = ?", 1)`: reads 100. Since 100 is at least 30, continue.
4. `tx.ExecContext(... "balance = balance - ?" ...)`: Alice is 70, visible only inside the transaction so far.
5. `tx.ExecContext(... "balance = balance + ?" ...)`: Bob is 50.
6. `tx.Commit()`: both changes become permanent together. Result: alice=70, bob=50.

Now try to send 500. Step 3 reads 70, the function returns "insufficient funds", the deferred `Rollback` runs, and nothing changed. Every statement inside must use `tx`, not `db`; a call on `db` would grab a different window and run outside the transaction.

### NULLs, pgx and sqlc in one breath each

- A database `NULL` (no value) cannot be scanned into a plain Go `string`. Use `sql.NullString` (it has `.String` and `.Valid`), a pointer such as `*string`, or `COALESCE` in the SQL.
- **pgx** is the common PostgreSQL driver. You can use it behind `database/sql`, or use its own faster pool, `pgxpool`, which also unlocks PostgreSQL-only features.
- **sqlc** reads your schema and your SQL queries and generates typed Go functions, so you stop writing `Scan` calls by hand and a wrong column name fails at generation time instead of in production.

### How you will use this

- Open the pool once in `main`, call `PingContext` to fail fast (because `sql.Open` does not actually connect), and pass the `*sql.DB` to your handlers.
- Set `SetMaxOpenConns` and `SetConnMaxLifetime`; the default number of open connections is unlimited.
- After every `QueryContext`: `defer rows.Close()`, loop with `Next` and `Scan`, then check `rows.Err()`.
- Every value from a user goes through a placeholder; never build SQL with `+` or `fmt.Sprintf`.
- Multi-step writes go in a transaction with `defer tx.Rollback()` and `tx.Commit()` at the end.
- Requests hanging under load while the database looks idle: suspect leaked rows or unfinished transactions, and look at `db.Stats()`.

## Core idea

You should know basic SQL (see [[backend/databases-relational]]) and [[context]].

### database/sql and drivers

`database/sql` defines the generic API (`DB`, `Tx`, `Rows`, `Row`, `Stmt`). It does not know how to talk to any particular database. A **driver** is a package that implements the low-level interfaces in `database/sql/driver` and registers itself under a name, typically in an `init` function triggered by a **blank import**:

```go
import _ "github.com/jackc/pgx/v5/stdlib" // registers driver "pgx"
db, err := sql.Open("pgx", "postgres://app:secret@localhost:5432/shop")
```

| Database | Common driver | Driver name | Placeholder style |
| --- | --- | --- | --- |
| PostgreSQL | `github.com/jackc/pgx/v5/stdlib` | `pgx` | `$1, $2` |
| MySQL / MariaDB | `github.com/go-sql-driver/mysql` | `mysql` | `?` |
| SQLite (pure Go) | `modernc.org/sqlite` | `sqlite` | `?` or `$1` |
| SQLite (cgo) | `github.com/mattn/go-sqlite3` | `sqlite3` | `?` |
| SQL Server | `github.com/microsoft/go-mssqldb` | `sqlserver` | `@p1` |

`sql.Open` only validates arguments; it does **not** connect. Call `db.PingContext(ctx)` at startup to fail fast if the database is unreachable.

### The pool

A `*sql.DB` manages a **pool** of connections. When you run a query it borrows an idle connection (or opens a new one), runs the query, and returns the connection when you are done. It is safe for concurrent use by many goroutines, so you create **one** per database for the whole program, typically in `main`, and pass it to handlers.

Tune it with:

| Setting | Meaning | Typical starting point |
| --- | --- | --- |
| `SetMaxOpenConns(n)` | Max connections in use + idle; extra requests wait | Below the DB server's limit divided by app instances |
| `SetMaxIdleConns(n)` | Idle connections kept ready | Equal to or a bit below max open |
| `SetConnMaxLifetime(d)` | Recycle connections older than `d` | A few minutes, below any proxy or load balancer timeout |
| `SetConnMaxIdleTime(d)` | Close connections idle for `d` | A minute or so |

`db.Stats()` reports open, in-use and idle counts plus how long callers waited: useful in metrics.

### Three ways to run SQL

| Method | Returns | Use for |
| --- | --- | --- |
| `ExecContext` | `sql.Result` (`RowsAffected`, `LastInsertId`) | `INSERT`, `UPDATE`, `DELETE`, DDL |
| `QueryRowContext` | `*sql.Row` | Exactly one row expected |
| `QueryContext` | `*sql.Rows` | Zero or more rows |

Rules for `*sql.Rows`:

1. `defer rows.Close()` immediately after checking the error. An unclosed `Rows` holds its connection, and enough of them **exhaust the pool**.
2. Loop with `for rows.Next() { rows.Scan(&a, &b) }`.
3. After the loop, **check `rows.Err()`**: it reports errors that happened during iteration (for example a dropped connection), which `Next` hides by just returning false.

`QueryRow(...).Scan(...)` returns **`sql.ErrNoRows`** when nothing matched. Check it with `errors.Is` and turn it into your own "not found" error (see [[error-handling-go]]).

```mermaid
sequenceDiagram
  participant H as Handler
  participant P as sql.DB pool
  participant C as Connection
  participant D as Database
  H->>P: QueryContext(ctx, sql, args)
  P->>C: borrow idle connection
  C->>D: send query + args
  D-->>C: rows
  C-->>H: *sql.Rows
  H->>H: Next / Scan loop
  H->>P: rows.Close
  P-->>P: connection back to idle
```

### Placeholders and SQL injection

**SQL injection** is when user input is pasted into SQL text and changes its meaning, for example a name of `x' OR '1'='1`. Always pass values as **arguments** with placeholders:

```go
db.QueryRowContext(ctx, "SELECT name FROM users WHERE email = $1", email) // safe
// NEVER: "... WHERE email = '" + email + "'"
```

The driver sends the SQL and the values separately, so input can never become code. Placeholders work for values only, not table or column names; whitelist those in code if they must be dynamic.

### NULL values

A SQL `NULL` cannot be scanned into a plain `string` or `int`; you get an error. Options: `sql.NullString`, `sql.NullInt64`, the generic `sql.Null[T]` (Go 1.22+), a pointer like `*string`, or `COALESCE(col, '')` in SQL.

### Transactions

A **transaction** groups statements so they all succeed or all fail (see [[backend/transactions-isolation]]). In Go:

```go
tx, err := db.BeginTx(ctx, nil) // nil = default isolation level
if err != nil { return err }
defer tx.Rollback() // no-op after a successful Commit
// ... tx.ExecContext / tx.QueryRowContext ...
return tx.Commit()
```

Everything inside must use `tx`, not `db`, otherwise the statement runs on a different connection outside the transaction. The `defer tx.Rollback()` pattern guarantees cleanup on every error path and on panics. `sql.TxOptions` sets the isolation level or read-only mode.

### pgx: the PostgreSQL toolkit

**pgx** (`github.com/jackc/pgx/v5`) is the most widely used PostgreSQL driver. You can use it two ways:

- Through `database/sql` via `pgx/v5/stdlib`, so your code stays portable.
- Through its **native API** with `pgxpool.Pool`, which is faster and supports PostgreSQL features like `COPY`, `LISTEN/NOTIFY`, batch queries, arrays and rich types. Rows can be collected with helpers like `pgx.CollectRows(rows, pgx.RowToStructByName[User])`.

Native pgx uses `pgx.ErrNoRows` instead of `sql.ErrNoRows`, and `pgxpool.Config` has its own pool settings (`MaxConns`, `MinConns`, `MaxConnLifetime`).

### sqlc: SQL first, Go generated

Writing `Scan` calls by hand is repetitive and easy to get wrong when columns change. **sqlc** is a code generator: you write SQL queries with a name annotation, point it at your schema, and it generates Go structs and methods with the right types. If the SQL is invalid against the schema, generation fails, so errors appear at build time instead of in production. It supports PostgreSQL (with pgx or database/sql), MySQL and SQLite.

### Choosing an approach

| Approach | Pros | Cons |
| --- | --- | --- |
| `database/sql` by hand | Standard, portable, no magic | Boilerplate scanning |
| pgx native | Fastest, full Postgres features | Postgres only |
| sqlc | Type-safe, plain SQL, generated | Extra build step; dynamic queries are awkward |
| ORM (GORM, ent) | Fast CRUD, relations | Hidden SQL, harder to tune (see [[backend/orm-migrations]]) |

Schema changes are managed with a **migration tool** such as goose, golang-migrate or Atlas: numbered SQL files applied in order and recorded in a table.

```mermaid
erDiagram
  ACCOUNTS ||--o{ TRANSFERS : "sends"
  ACCOUNTS ||--o{ TRANSFERS : "receives"
  ACCOUNTS {
    int id PK
    string owner
    int balance
  }
  TRANSFERS {
    int id PK
    int from_id FK
    int to_id FK
    int amount
  }
```

## Example

Examples 1 and 2 use SQLite through the pure-Go driver, so they run anywhere: `go mod init example.com/bank && go get modernc.org/sqlite`.

### 1. Open, create, insert, query

```go
package main

import (
	"context"
	"database/sql"
	"fmt"
	"log"

	_ "modernc.org/sqlite" // registers driver "sqlite"
)

func main() {
	ctx := context.Background()
	db, err := sql.Open("sqlite", "file:demo.db?mode=memory&cache=shared")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	if err := db.PingContext(ctx); err != nil { // Open does not connect; Ping does
		log.Fatal(err)
	}

	_, err = db.ExecContext(ctx, `CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT)`)
	if err != nil {
		log.Fatal(err)
	}
	for _, u := range [][2]any{{"Ada", "ada@example.com"}, {"Linus", nil}} {
		res, err := db.ExecContext(ctx, `INSERT INTO users (name, email) VALUES (?, ?)`, u[0], u[1])
		if err != nil {
			log.Fatal(err)
		}
		id, _ := res.LastInsertId()
		fmt.Println("inserted id", id)
	}

	rows, err := db.QueryContext(ctx, `SELECT id, name, email FROM users ORDER BY id`)
	if err != nil {
		log.Fatal(err)
	}
	defer rows.Close() // returns the connection to the pool
	for rows.Next() {
		var (
			id    int
			name  string
			email sql.NullString // email can be NULL
		)
		if err := rows.Scan(&id, &name, &email); err != nil {
			log.Fatal(err)
		}
		fmt.Printf("%d %s email=%q valid=%v\n", id, name, email.String, email.Valid)
	}
	if err := rows.Err(); err != nil { // errors during iteration
		log.Fatal(err)
	}
}
```

```text
inserted id 1
inserted id 2
1 Ada email="ada@example.com" valid=true
2 Linus email="" valid=false
```

### 2. A safe money transfer with a transaction

```go
package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log"

	_ "modernc.org/sqlite"
)

var ErrInsufficientFunds = errors.New("insufficient funds")

func transfer(ctx context.Context, db *sql.DB, from, to, amount int) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback() // undoes everything unless Commit succeeded

	var balance int
	err = tx.QueryRowContext(ctx, `SELECT balance FROM accounts WHERE id = ?`, from).Scan(&balance)
	if errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("account %d not found", from)
	} else if err != nil {
		return err
	}
	if balance < amount {
		return ErrInsufficientFunds // Rollback runs via defer
	}
	if _, err := tx.ExecContext(ctx, `UPDATE accounts SET balance = balance - ? WHERE id = ?`, amount, from); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE accounts SET balance = balance + ? WHERE id = ?`, amount, to); err != nil {
		return err
	}
	return tx.Commit()
}

func balances(ctx context.Context, db *sql.DB) string {
	var a, b int
	db.QueryRowContext(ctx, `SELECT
		(SELECT balance FROM accounts WHERE id = 1),
		(SELECT balance FROM accounts WHERE id = 2)`).Scan(&a, &b)
	return fmt.Sprintf("alice=%d bob=%d", a, b)
}

func main() {
	ctx := context.Background()
	db, err := sql.Open("sqlite", "file:bank.db?mode=memory&cache=shared")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	db.ExecContext(ctx, `CREATE TABLE accounts (id INTEGER PRIMARY KEY, owner TEXT, balance INTEGER)`)
	db.ExecContext(ctx, `INSERT INTO accounts VALUES (1, 'alice', 100), (2, 'bob', 20)`)

	fmt.Println("start:   ", balances(ctx, db))
	fmt.Println("send 30: ", transfer(ctx, db, 1, 2, 30), balances(ctx, db))
	fmt.Println("send 500:", transfer(ctx, db, 1, 2, 500), balances(ctx, db))
	fmt.Println("from 9:  ", transfer(ctx, db, 9, 2, 1), balances(ctx, db))
}
```

```text
start:    alice=100 bob=20
send 30:  <nil> alice=70 bob=50
send 500: insufficient funds alice=70 bob=50
from 9:   account 9 not found alice=70 bob=50
```

On PostgreSQL you would also lock the row with `SELECT ... FOR UPDATE` so two concurrent transfers cannot both read the old balance.

### 3. Real-world PostgreSQL: pgxpool plus sqlc

Start Postgres with `docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=secret postgres:17`, then lay out the project:

```sql
-- db/schema.sql
CREATE TABLE authors (
  id   BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  bio  TEXT
);

-- db/query.sql
-- name: CreateAuthor :one
INSERT INTO authors (name, bio) VALUES ($1, $2) RETURNING *;

-- name: ListAuthors :many
SELECT * FROM authors ORDER BY name;
```

```yaml
# sqlc.yaml
version: "2"
sql:
  - engine: "postgresql"
    schema: "db/schema.sql"
    queries: "db/query.sql"
    gen:
      go:
        package: "store"
        out: "internal/store"
        sql_package: "pgx/v5" # generate code for native pgx
```

```bash
go install github.com/sqlc-dev/sqlc/cmd/sqlc@latest
sqlc generate   # writes internal/store/{db.go,models.go,query.sql.go}
```

sqlc generates an `Author` struct, a `Queries` type and methods such as `CreateAuthor(ctx, CreateAuthorParams) (Author, error)`. Using them:

```go
package main

import (
	"context"
	"fmt"
	"log"
	"os"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"example.com/bank/internal/store" // generated by sqlc
)

func main() {
	ctx := context.Background()
	cfg, err := pgxpool.ParseConfig(os.Getenv("DATABASE_URL")) // postgres://postgres:secret@localhost:5432/postgres
	if err != nil {
		log.Fatal(err)
	}
	cfg.MaxConns = 10 // pool size
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	q := store.New(pool) // generated constructor accepts the pool
	a, err := q.CreateAuthor(ctx, store.CreateAuthorParams{
		Name: "Rob Pike",
		Bio:  pgtype.Text{String: "Co-creator of Go", Valid: true}, // nullable column
	})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("created", a.ID, a.Name)

	authors, err := q.ListAuthors(ctx)
	if err != nil {
		log.Fatal(err)
	}
	for _, au := range authors {
		fmt.Println("-", au.Name, au.Bio.String)
	}
}
```

```text
created 1 Rob Pike
- Rob Pike Co-creator of Go
```

## Pitfalls

- **Opening a `*sql.DB` per request.** Each one is a new pool, so you pay connection setup every time and can exhaust the server. Open once in `main` and share it.
- **Forgetting `rows.Close()`.** Leaked rows hold connections; under load every request hangs waiting for the pool. Always `defer rows.Close()`.
- **Skipping `rows.Err()`.** A network failure mid-iteration looks like "no more rows" and you silently return partial data.
- **Building SQL with `fmt.Sprintf` or `+`.** This is SQL injection. Use placeholders for every value.
- **Using `db` inside a transaction.** Statements on `db` run on another connection, outside the transaction, and can even deadlock against it. Use `tx` for everything.
- **Scanning NULL into a non-nullable type.** You get `converting NULL to string is unsupported`. Use `sql.Null*`, pointers or `COALESCE`.
- **No pool limits.** The default `MaxOpenConns` is unlimited; a traffic spike can open hundreds of connections and crash the database. Set a limit and connection lifetime.
- **Ignoring context.** Without `QueryContext(ctx, ...)` a slow query keeps running after the client has gone. Pass the request context from [[http-servers-go]].

> **Note:** `*sql.DB` (and `pgxpool.Pool`) is a pool, not a connection. Create one at startup, share it everywhere, set its limits, and always give connections back by closing rows and finishing transactions.

## Revision questions

<details>
<summary>What does sql.Open actually do, and how do you check the database is reachable?</summary>

It validates the driver name and DSN and creates a pool object, without connecting. Call `db.PingContext(ctx)` to open a real connection and fail fast at startup.

</details>

<details>
<summary>When do you use Exec, QueryRow and Query?</summary>

`Exec` for statements that return no rows (insert, update, delete, DDL); `QueryRow` when exactly one row is expected (it returns `sql.ErrNoRows` if none); `Query` for zero or more rows, which you must iterate, check `rows.Err()` and close.

</details>

<details>
<summary>Why does defer tx.Rollback() right after BeginTx not undo a successful commit?</summary>

After `Commit` succeeds the transaction is finished, so `Rollback` returns `sql.ErrTxDone` and does nothing. On any earlier return or panic, it rolls back.

</details>

<details>
<summary>What would happen if a handler called db.Query on every request but never closed the rows?</summary>

Each request would keep a connection checked out. Once `MaxOpenConns` (or the database's own limit) is reached, new queries block until their context expires, and the service appears to hang.

</details>

<details>
<summary>What problem does sqlc solve compared with hand-written database/sql code?</summary>

It generates typed structs and query methods from SQL and checks queries against the schema at generation time, removing manual `Scan` boilerplate and catching column or type mismatches before runtime.

</details>

<details>
<summary>Practical task: write a function that returns a user's name by id, mapping "no rows" to a sentinel ErrNotFound.</summary>

```go
var ErrNotFound = errors.New("not found")

func userName(ctx context.Context, db *sql.DB, id int) (string, error) {
	var name string
	err := db.QueryRowContext(ctx, "SELECT name FROM users WHERE id = $1", id).Scan(&name)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return name, err
}
```

</details>

## Related

- [[http-servers-go]]
- [[context]]
- [[error-handling-go]]
- [[backend/databases-relational]]
- [[backend/transactions-isolation]]
- [[backend/orm-migrations]]
