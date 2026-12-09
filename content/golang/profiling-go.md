---
title: "Profiling and performance"
summary: "Finding out where a Go program spends time and memory instead of guessing: benchmarks and benchstat, CPU and heap profiles with pprof, net/http/pprof in live servers, the execution tracer, escape analysis, GC tuning with GOGC and GOMEMLIMIT, PGO and common optimisations."
parent: null
order: 90
level: advanced
tags: [golang]
updated: 2026-12-09
sources:
  - https://go.dev/doc/diagnostics
  - https://pkg.go.dev/runtime/pprof
  - https://pkg.go.dev/net/http/pprof
  - https://github.com/google/pprof/blob/main/doc/README.md
  - https://pkg.go.dev/runtime/trace
  - https://go.dev/doc/gc-guide
  - https://go.dev/doc/pgo
  - https://pkg.go.dev/golang.org/x/perf/cmd/benchstat
  - https://pkg.go.dev/runtime/trace#FlightRecorder
---

## TL;DR

Do not guess where a program is slow: **measure**. Write a benchmark, compare versions with `benchstat`, and use **pprof** to see which functions use the CPU (CPU profile) or allocate memory (heap profile). In a running server, import `net/http/pprof` to grab profiles on demand. Use the **execution tracer** for latency problems that profiles miss (blocking, scheduling, GC pauses). The most common wins are fewer allocations, better algorithms and less lock contention, and every change should be confirmed by numbers.

## Explained simply

### The problem, before any jargon

A program feels slow, or a server uses more memory every hour, and you have to make it better. The natural move is to look at the code, spot something that "looks expensive", and rewrite it. This goes wrong surprisingly often: the part you rewrote was only 2% of the running time, the real cost was somewhere you never suspected, and the rewrite made the code harder to read for no gain. Worse, you run the program once before and once after, see a 5% difference, and call it a win when it was only noise.

**Profiling** replaces the guessing with measurement. Go ships the tools in the box: benchmarks to time a function, `benchstat` to tell real changes from noise, `pprof` to show where time and memory go, and an execution tracer to show where a program was waiting.

### The picture to keep in your head

Think of a doctor examining a patient who "feels tired".

- The doctor does not prescribe anything first. They take **measurements**: pulse, blood pressure, blood tests. In Go that is a **benchmark**, a small test function that runs your code many times and reports three numbers: **ns/op** (nanoseconds per call), **B/op** (bytes of memory requested per call) and **allocs/op** (how many separate memory requests per call).
- A single reading can be off (the patient just climbed stairs), so the doctor measures several times. **benchstat** compares six or more runs of the old code with six or more of the new and says whether the difference is real. If it prints `~`, the change is within the noise.
- Blood tests show *which organ* is the problem. A **CPU profile** shows which functions use the processor: about 100 times per second Go notes which function is running, and the tally becomes the profile. A **heap profile** does the same for memory: which lines of code requested memory and how much.
- A 24-hour heart monitor shows *when* things happen, not just totals. That is the **execution tracer**: a timeline of every goroutine starting, waiting and running, and every garbage collection.

Two memory words you need. The **stack** is scratch memory for one function call, freed for free when the function returns. The **heap** is longer-lived memory that the **garbage collector (GC)** has to find and free later. Every heap request (an **allocation**) costs a little now and adds work for the GC later. The compiler decides which values can stay on the stack; when a value must go to the heap it is said to **escape** (**escape analysis**).

In a profile, each function has two numbers. **Flat** is time spent in that function's own lines. **Cum** (cumulative) also includes everything it called. A function with a small flat but large cum is a caller of the real cost.

### Step by step: speeding up a word counter

The Example section uses a function `TopWords(text, n)` that finds the most frequent words in a long text. Here is how the investigation goes, with the real numbers from that example.

1. **Write a benchmark** that calls `TopWords` on a realistic text (the sentence repeated 2,000 times). Run it with `-benchmem` and ask for profiles:

   ```bash
   go test -run '^$' -bench . -benchmem -cpuprofile cpu.out -memprofile mem.out
   ```

   Result: about 1,086,631 ns/op (roughly 1 ms per call), 418,058 B/op and 4,011 allocs/op.

2. **Read the CPU profile** with `go tool pprof -top cpu.out`. The top entries are `strings.makeASCIISet` (18%), `strings.Fields` (15% flat, 26% cum) and `strings.Trim` (11% flat, 34% cum). So trimming punctuation is surprisingly costly: `strings.Trim` rebuilds a lookup table on every single call.

3. **Read the heap profile** with `-sample_index=alloc_space`. `strings.Fields` accounts for 91% of all bytes, because it builds one giant slice holding every word. Next is string building from the 4,000 `ToLower` calls, one per "The".

4. **Change only what the data points at.** Lowercase the whole text once instead of each word, use `strings.FieldsSeq` (which hands out words one by one without building a slice), use `TrimFunc` instead of `Trim`, and give the map and result slice a size up front.

5. **Measure again, six times each, and compare:**

   | Metric | Old | New | benchstat says |
   | --- | --- | --- | --- |
   | time per call | 988.2 µs | 978.2 µs | `~` (no real change) |
   | bytes per call | 408.2 KiB | 123.6 KiB | -69.73% |
   | allocations per call | 4,011 | 5 | -99.88% |

6. **Interpret honestly.** Allocations almost vanished, which means much less work for the GC in a busy server. But the time per call did not move. Without benchstat you might have announced a speed-up that does not exist. The next step is another CPU profile, not more guessing.

### Which tool for which question

- "Which function is slow?" CPU profile.
- "Who is using memory, and is it growing?" Heap profile. `inuse_space` shows what is alive now (good for leaks); `alloc_space` shows everything ever requested (good for GC pressure).
- "Why are there 50,000 goroutines?" Goroutine profile, which groups identical call stacks so a leak stands out.
- "Where do goroutines wait on locks or channels?" Block and mutex profiles. They are off by default because they add overhead; switch them on only while investigating.
- "The request is slow but the CPU is idle." The execution tracer. The goroutine is probably waiting on a lock, the network or the GC, and waiting uses no CPU, so a CPU profile cannot see it.

### Profiling a server that is already running

You can profile a live service without stopping it. Adding the import `_ "net/http/pprof"` registers pages under `/debug/pprof/` on Go's default request router. Serve those pages only on a private address like `localhost:6060`, never on the public port, because they expose your code's internals and let anyone trigger expensive profiles. Then point `go tool pprof` at `http://localhost:6060/debug/pprof/profile?seconds=30` while real traffic flows, and it opens a **flame graph**: one bar per function in each call chain, where width means cost. Wide bars from your own code are where to look.

### The memory knobs, briefly

The GC has two settings. **GOGC** (default 100) means "collect when the heap has grown 100% since the last collection"; higher uses more memory and less CPU. **GOMEMLIMIT** sets a soft ceiling, for example 900MiB in a 1 GiB container, so the GC works harder near the limit instead of the container being killed. Reducing allocations usually beats turning these knobs, because less garbage helps both CPU and memory.

### How you will use this

- Before optimising anything, write a benchmark and keep it in the repo afterwards so the win cannot quietly disappear.
- Run benchmarks with `-count=6` or more and compare with benchstat; trust only differences without `~`.
- When `runtime.mallocgc` or `growslice` show up high in a profile, look for missing preallocation or per-item string building.
- When a request is slow but CPU is low, capture a trace (`/debug/pprof/trace?seconds=5`) instead of a CPU profile.
- When memory grows over hours, take two heap profiles some minutes apart and compare them with `-diff_base`.

## Core idea

### The performance loop

Performance work is a loop, not a one-off:

```mermaid
flowchart LR
  G["Set a goal: latency, throughput, memory"] --> M["Measure: benchmark or load test"]
  M --> P["Profile: pprof or trace"]
  P --> H["Form a hypothesis about the hot spot"]
  H --> C["Change one thing"]
  C --> V["Compare with benchstat"]
  V -->|"not good enough"| P
  V -->|"goal met"| D["Stop and keep the test"]
```

The famous warning "premature optimisation is the root of all evil" really means: optimise the 3% of code that profiles prove is hot, and keep everything else simple.

### Key terms

- **Latency**: how long one operation takes (p50, p99). **Throughput**: how many operations per second.
- **Allocation**: reserving memory on the **heap**, the area managed by the **garbage collector (GC)**. Each allocation costs time now and GC work later.
- **Stack**: per-goroutine memory freed automatically when a function returns. Stack allocation is almost free.
- **Escape analysis**: the compiler's decision whether a value can live on the stack or must **escape** to the heap (for example because a pointer to it outlives the function). See [[pointers-memory]].
- **Profile**: a statistical summary of where a resource (CPU time, memory, blocking) was spent, grouped by call stack.
- **Flat vs cumulative**: *flat* is time spent in the function's own code; *cum* includes everything it called.

### Benchmarks and benchstat

A benchmark (see [[testing-go]]) gives `ns/op`, `B/op` and `allocs/op`. A single run is noisy, so run each version several times (`-count=6` or more) and compare with **benchstat** (`go install golang.org/x/perf/cmd/benchstat@latest`). It reports the median, the variation, and whether a difference is statistically significant (`~` means "no significant change").

### Profile types

| Profile | Answers | How to get it |
| --- | --- | --- |
| **CPU** | Which code burns CPU time? Sampled about 100 times per second. | `go test -cpuprofile`, `pprof.StartCPUProfile`, `/debug/pprof/profile?seconds=30` |
| **Heap** | Who allocates, and what is live now? (`alloc_space` vs `inuse_space`) | `go test -memprofile`, `/debug/pprof/heap` |
| **Allocs** | Same data as heap, defaulting to total allocations | `/debug/pprof/allocs` |
| **Goroutine** | Stacks of all goroutines; finds leaks and stuck code | `/debug/pprof/goroutine?debug=1` |
| **Block** | Where goroutines wait on channels and locks | `runtime.SetBlockProfileRate`, then `/debug/pprof/block` |
| **Mutex** | Where lock contention happens | `runtime.SetMutexProfileFraction`, then `/debug/pprof/mutex` |

Block and mutex profiles are **off by default** because they add overhead; enable them only when investigating.

### Reading profiles with go tool pprof

`go tool pprof` opens a profile. Useful commands:

| Command | Shows |
| --- | --- |
| `top` / `top -cum` | Functions sorted by flat or cumulative cost |
| `list FuncName` | Source code annotated line by line with cost |
| `peek FuncName` | Callers and callees of a function |
| `-http=:8081` flag | Web UI with call graph, **flame graph** and source views |
| `-sample_index=alloc_space` | For heap profiles: total bytes allocated instead of live bytes |
| `-diff_base=old.pprof` | Compare two profiles |

A **flame graph** draws each call stack as a bar; width is cost. Look for wide bars near the top that belong to your code.

### Profiling live servers

Adding `import _ "net/http/pprof"` registers handlers under `/debug/pprof/` on `http.DefaultServeMux`. Serve that on a **separate, private port** (for example `localhost:6060`) so it is never exposed to the internet: profiles reveal code structure and can be used to load the server. Then:

```bash
go tool pprof -http=:8081 http://localhost:6060/debug/pprof/profile?seconds=30
```

pprof's sampling overhead is low enough that many teams leave the endpoint enabled internally and use **continuous profiling** services that collect profiles all the time.

### The execution tracer

A profile tells you *where* time is spent on average. The **execution tracer** (`runtime/trace`, `go test -trace=trace.out`, `/debug/pprof/trace?seconds=5`) records *what happened when*: every goroutine start, block, unblock, syscall, GC phase and processor. Open it with `go tool trace trace.out`. Use it when a request is slow but CPU usage is low, because the goroutine is probably **waiting** (on a lock, channel, network, or GC). Go 1.25 added a **flight recorder** (`trace.FlightRecorder`) that keeps the last few seconds of trace in memory so you can dump it right after something goes wrong.

```mermaid
sequenceDiagram
  participant Dev
  participant App as App on port 6060
  participant Tool as go tool pprof
  Dev->>App: GET /debug/pprof/profile?seconds=30
  Note over App: samples CPU for 30s under real load
  App-->>Dev: profile file
  Dev->>Tool: open with -http
  Tool-->>Dev: flame graph, top, source view
```

### The garbage collector knobs

Go's GC runs concurrently with your program. Two settings control it (see the official GC guide):

- **`GOGC`** (default 100): start a collection when the heap has grown by this percentage since the last one. Higher means less GC CPU but more memory.
- **`GOMEMLIMIT`** (Go 1.19+): a soft memory limit, e.g. `GOMEMLIMIT=900MiB` in a 1 GiB container. The GC works harder as you approach it, which prevents out-of-memory kills.

Reducing allocations is usually better than tuning these: less garbage means less GC work, whatever the settings.

### Profile-guided optimisation (PGO)

**PGO** (generally available since Go 1.21) lets the compiler use a real CPU profile to decide what to inline and optimise. Save a representative production CPU profile as `default.pgo` in the main package directory; `go build` uses it automatically. The Go team reports typical gains of a few percent (2 to 14% in their measurements) for free.

### Common optimisations

| Symptom in profile | Typical fix |
| --- | --- |
| `runtime.mallocgc`, `growslice` high | Preallocate: `make([]T, 0, n)`, map size hints |
| `runtime.concatstrings` | Use `strings.Builder` or `bytes.Buffer` |
| Many small short-lived buffers | Reuse with `sync.Pool` |
| `strconv` / `fmt.Sprintf` in hot path | Use `strconv.AppendInt` etc. into a reused buffer |
| Many syscalls (`write`) | Wrap with `bufio.Writer` / `bufio.Reader` |
| `sync.(*Mutex).Lock` in mutex profile | Shorter critical sections, sharding, atomics |
| `encoding/json` dominant | Avoid reflection in the hottest paths, stream with `Decoder` |
| One function dominates CPU | Better algorithm or data structure first |

## Example

### 1. Benchmark and profile a slow function

```go
// wordfreq.go
package wordfreq

import (
	"sort"
	"strings"
)

// TopWords returns the n most frequent words in text (first version).
func TopWords(text string, n int) []string {
	counts := map[string]int{}
	for _, w := range strings.Fields(text) { // builds a []string of every word
		w = strings.ToLower(strings.Trim(w, ".,;:!?\"'")) // ToLower allocates for "The"
		if w != "" {
			counts[w]++
		}
	}
	var words []string // grows by repeated append
	for w := range counts {
		words = append(words, w)
	}
	sort.Slice(words, func(i, j int) bool {
		if counts[words[i]] != counts[words[j]] {
			return counts[words[i]] > counts[words[j]]
		}
		return words[i] < words[j]
	})
	if len(words) > n {
		words = words[:n]
	}
	return words
}
```

```go
// wordfreq_test.go
package wordfreq

import (
	"strings"
	"testing"
)

var text = strings.Repeat("The quick brown fox jumps over the lazy dog. The dog sleeps! ", 2000)

func BenchmarkTopWords(b *testing.B) {
	for b.Loop() { // Go 1.24+
		TopWords(text, 3)
	}
}
```

```bash
go test -run '^$' -bench . -benchmem -cpuprofile cpu.out -memprofile mem.out
go tool pprof -top -nodecount=6 cpu.out
go tool pprof -sample_index=alloc_space -top -nodecount=2 mem.out
```

Numbers vary by machine; a real run looked like this (trimmed):

```text
BenchmarkTopWords-4   1117   1086631 ns/op   418058 B/op   4011 allocs/op

      flat  flat%   sum%        cum   cum%
     250ms 18.25% 18.25%      250ms 18.25%  strings.makeASCIISet (inline)
     210ms 15.33% 33.58%      350ms 25.55%  strings.Fields
     150ms 10.95% 44.53%      460ms 33.58%  strings.Trim
     110ms  8.03% 52.55%      290ms 21.17%  runtime.mapassign_faststr
      80ms  5.84% 58.39%       80ms  5.84%  runtime.memclrNoHeapPointers
      50ms  3.65% 62.04%      150ms 10.95%  strings.ToLower

      flat  flat%   sum%        cum   cum%
  415.75MB 91.40% 91.40%   415.75MB 91.40%  strings.Fields
   34.50MB  7.58% 98.99%    34.50MB  7.58%  strings.(*Builder).grow
```

Reading it: `strings.Trim` with a cutset rebuilds a lookup table (`makeASCIISet`) on every call, `strings.Fields` allocates the giant slice of words (91% of bytes), and the 4,000 `ToLower` calls on "The" each allocate a string (`Builder.grow`).

### 2. Fix the hot spots and prove it with benchstat

```go
// fast.go
package wordfreq

import (
	"slices"
	"strings"
)

func isPunct(r rune) bool { return strings.ContainsRune(".,;:!?\"'", r) }

// TopWordsFast does the same work with far fewer allocations.
func TopWordsFast(text string, n int) []string {
	text = strings.ToLower(text)       // one allocation instead of one per word
	counts := make(map[string]int, 64) // size hint avoids early map growth
	for w := range strings.FieldsSeq(text) { // Go 1.24+: iterator, no []string
		w = strings.TrimFunc(w, isPunct) // no per-call lookup table
		if w == "" {
			continue
		}
		counts[w]++ // w is a substring of text: no new string allocated
	}
	words := make([]string, 0, len(counts)) // preallocate exact capacity
	for w := range counts {
		words = append(words, w)
	}
	slices.SortFunc(words, func(a, b string) int {
		if d := counts[b] - counts[a]; d != 0 {
			return d
		}
		return strings.Compare(a, b)
	})
	return words[:min(n, len(words))]
}
```

Add `BenchmarkTopWordsFast` (same body, calling `TopWordsFast`) and a test checking both functions return the same result (`[the dog brown]`). Then run each version six times and compare:

```bash
go test -run '^$' -bench 'TopWords$' -benchmem -count 6 > old.txt
go test -run '^$' -bench 'TopWordsFast$' -benchmem -count 6 | sed 's/TopWordsFast/TopWords/' > new.txt
benchstat old.txt new.txt
```

```text
           │   old.txt    │           new.txt            │
           │    sec/op    │   sec/op     vs base         │
TopWords-4   988.2µ ± 10%   978.2µ ± 9%  ~ (p=0.937 n=6)

           │   old.txt    │               new.txt               │
           │     B/op     │     B/op      vs base               │
TopWords-4   408.2Ki ± 0%   123.6Ki ± 0%  -69.73% (p=0.002 n=6)

           │    old.txt    │              new.txt              │
           │   allocs/op   │ allocs/op   vs base               │
TopWords-4   4011.000 ± 0%   5.000 ± 0%  -99.88% (p=0.002 n=6)
```

An honest, very common result: allocations dropped by 99.9% and bytes by 70%, which cuts GC pressure in a busy server, but the time per call did **not** change significantly (`~`). The remaining CPU goes to scanning text and hashing map keys. Without benchstat you might have claimed a speed-up that does not exist. The next step would be another CPU profile, not more guessing.

To see which values escape to the heap, ask the compiler:

```bash
go build -gcflags=-m . 2>&1 | grep fast.go | grep -v inlin
```

```text
./fast.go:13:16: make(map[string]int, 64) does not escape
./fast.go:21:15: make([]string, 0, len(counts)) escapes to heap
```

The map stays on the stack; the result slice escapes because it is returned.

### 3. Real-world: profiling a running HTTP service

```go
package main

import (
	"log"
	"net/http"
	_ "net/http/pprof" // registers /debug/pprof/* on http.DefaultServeMux
	"runtime"
	"strings"
)

func main() {
	runtime.SetMutexProfileFraction(5) // sample 1 in 5 contention events
	runtime.SetBlockProfileRate(1_000_000) // sample about one event per 1ms spent blocked

	// Debug server: private port, default mux (which has the pprof handlers).
	go func() {
		log.Println(http.ListenAndServe("localhost:6060", nil))
	}()

	// Public app: its own mux, so pprof is NOT exposed here.
	app := http.NewServeMux()
	app.HandleFunc("GET /work", func(w http.ResponseWriter, r *http.Request) {
		var b strings.Builder
		for i := range 20000 {
			b.WriteString(strings.Repeat("x", i%7)) // deliberate CPU + allocations
		}
		w.Write([]byte("ok\n"))
	})
	log.Fatal(http.ListenAndServe(":8080", app))
}
```

```bash
# terminal 1
go run .
# terminal 2: generate load (any load tool works; hey is one option)
for i in $(seq 1 2000); do curl -s localhost:8080/work > /dev/null; done &
# terminal 3: capture and inspect
go tool pprof -top -nodecount=5 'http://localhost:6060/debug/pprof/profile?seconds=10'
curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -3
curl -s -o trace.out 'localhost:6060/debug/pprof/trace?seconds=2' && go tool trace trace.out
```

The CPU profile will be dominated by `strings.Repeat`, `strings.(*Builder).WriteString` and `runtime.mallocgc`. The goroutine dump groups goroutines with identical stacks and starts like:

```text
goroutine profile: total 4
1 @ 0x448cf1 0x48889d 0x653d11 ...
#	0x653d10	runtime/pprof.writeRuntimeProfile+0xb0	...
```

`go tool trace` opens a browser UI with per-goroutine timelines, GC events and a "goroutine analysis" view showing how long each kind of goroutine spent running vs waiting. A growing goroutine count across several dumps is the classic sign of a leak (see [[goroutines-and-channels]]).

## Pitfalls

- **Optimising without a profile.** Intuition about hot spots is wrong surprisingly often. Profile first, and change only what the data points at.
- **Trusting a single benchmark run.** CPU frequency scaling, other processes and GC make results noisy. Use `-count` and benchstat, and close other heavy programs.
- **Benchmarking unrealistic input.** A 10-byte input does not behave like a 10 MB one. Use data shaped like production.
- **Confusing `inuse_space` and `alloc_space`.** `inuse` shows what is live now (good for leaks); `alloc` shows total allocated over time (good for GC pressure). Pick the right `-sample_index`.
- **Exposing `/debug/pprof` publicly.** Anyone could read your stack traces or trigger expensive profiles. Serve it on localhost or an internal port only, and never register it on the public mux.
- **Leaving block or mutex profiling at full rate in production.** `SetBlockProfileRate(1)` records every event and adds real overhead. Use sampling rates and turn them off when done.
- **Micro-optimising at the cost of clarity.** Unsafe tricks and hand-inlined code are hard to maintain. Prefer algorithmic fixes and allocation reductions, and keep the benchmark to prevent regressions.
- **Tuning `GOGC` before fixing allocations.** Knobs trade memory for CPU; removing garbage helps both.

> **Note:** A performance change is not done until a benchmark or profile shows it helped. Keep the benchmark in the repo so future changes cannot quietly undo the win.

## Revision questions

<details>
<summary>What is the difference between a CPU profile and the execution tracer?</summary>

A CPU profile samples where CPU time goes, aggregated by call stack. The tracer records a timeline of events (goroutine scheduling, blocking, syscalls, GC), so it reveals latency caused by waiting, which uses no CPU and is invisible in a CPU profile.

</details>

<details>
<summary>What do flat and cum mean in pprof top output?</summary>

Flat is time spent in the function's own code. Cum (cumulative) includes the time of everything it called. A function with small flat but large cum is a caller of the expensive work.

</details>

<details>
<summary>Why can reducing allocations help even when ns/op does not change?</summary>

Fewer heap allocations mean less garbage for the GC to scan and collect. In a busy server, the GC runs less often and steals less CPU from other requests, improving overall throughput and tail latency.

</details>

<details>
<summary>What would happen if you registered net/http/pprof and served http.DefaultServeMux on your public port?</summary>

Anyone on the internet could download goroutine stacks and heap data that reveal internals, and trigger 30-second CPU profiles or traces that load the server. Serve pprof on a private port or behind authentication.

</details>

<details>
<summary>What do GOGC and GOMEMLIMIT control?</summary>

`GOGC` sets how much the heap may grow (as a percentage) before the next collection; higher means less GC CPU but more memory. `GOMEMLIMIT` is a soft cap on total Go memory; the GC works harder near it to avoid running out of memory.

</details>

<details>
<summary>Practical task: write the commands to compare two versions of a function's benchmark and see if the change is significant.</summary>

```bash
git stash && go test -run '^$' -bench BenchmarkX -count 10 > old.txt
git stash pop && go test -run '^$' -bench BenchmarkX -count 10 > new.txt
benchstat old.txt new.txt   # look for a percentage with p < 0.05, not "~"
```

</details>

## Related

- [[testing-go]]
- [[goroutines-and-channels]]
- [[pointers-memory]]
- [[concurrency-patterns]]
- [[http-servers-go]]
- [[backend/observability]]
