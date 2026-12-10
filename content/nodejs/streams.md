---
title: "Streams and buffers"
summary: "Processing data piece by piece instead of all at once: Buffer for raw bytes, the four stream types (Readable, Writable, Duplex, Transform), backpressure and highWaterMark, stream.pipeline for safe chaining, and async iteration over streams."
parent: null
order: 30
level: intermediate
tags: [nodejs]
updated: 2026-12-09
sources:
  - https://nodejs.org/api/stream.html
  - https://nodejs.org/api/buffer.html
  - https://nodejs.org/en/learn/modules/backpressuring-in-streams
  - https://nodejs.org/en/learn/modules/how-to-use-streams
  - https://nodejs.org/api/readline.html
  - https://nodejs.org/api/zlib.html
---

## TL;DR

A **Buffer** is a fixed-size chunk of raw bytes; a **stream** is data that arrives (or leaves) as a sequence of such chunks over time. Instead of loading a 5 GB file into memory, you **read** it chunk by chunk, **transform** each chunk and **write** it out, using roughly constant memory. Node has four stream types: **Readable**, **Writable**, **Duplex** and **Transform**. **Backpressure** is the mechanism that slows a fast producer down when the consumer cannot keep up. Connect streams with `pipeline()` from `node:stream/promises`, which handles backpressure, errors and cleanup for you, and read them with `for await...of`.

## Explained simply

### The problem, before any jargon

The simplest way to process a file in Node is to read all of it into memory, work on it, and write the result. That is fine for a 5 KB config file. For a 5 GB log it fails in three ways: memory grows as large as the file, nothing happens until the very last byte has arrived, and `fs.readFile` refuses files over 2 GiB outright. The same problem appears with uploads, downloads and anything coming over a network, where data arrives a little at a time anyway.

The fix is to handle data **piece by piece**: take a small piece, deal with it, pass it on, take the next. Memory stays roughly constant whatever the size, and work starts as soon as the first piece arrives. Node has a whole system for this, called **streams**, and nearly every input and output in Node uses it: files, HTTP requests and responses, network sockets, compression and hashing.

### The picture to keep in your head

Picture watering a field from a lake with a garden hose, instead of first filling a giant tank.

- The water is made of **bytes** (numbers from 0 to 255). A **Buffer** is a bucket: a fixed-size chunk of raw bytes you can hold and inspect. Text is bytes read through an **encoding** such as UTF-8, where `a` is 1 byte but `é` is 2 and `✓` is 3.
- A **stream** is the hose: data passing through as a sequence of buckets, called **chunks**, over time.
- The pump at the lake is a **Readable** stream, a source (`fs.createReadStream`, an incoming HTTP request, `process.stdin`).
- The sprinkler is a **Writable** stream, a destination (`fs.createWriteStream`, an HTTP response, `process.stdout`).
- A filter in the middle that changes the water is a **Transform** stream, which reads input and writes computed output (`zlib.createGzip()` for compression). A **Duplex** is a two-way pipe whose two directions are independent, like a network socket.
- Each part has a small holding tank with a soft limit, the **`highWaterMark`**: 64 KiB for byte streams since Node 22 (16 KiB before), or 16 values when the stream carries JavaScript objects (**object mode**).
- If the sprinkler cannot keep up with the pump, a valve tells the pump to slow down. That is **backpressure**: the slow end holding back the fast end, so unsent data does not pile up in memory until the process crashes.
- The plumber who connects all the pieces, checks every joint and shuts everything off if one part leaks is **`pipeline()`** from `node:stream/promises`.

### Step by step: a 200 KiB file through a slow writer

You copy a 200 KiB file with a read stream into a write stream that sends it over a slow network.

1. The readable fetches the first 64 KiB from disk into a Buffer and hands it to the writable: `write(chunk1)`.
2. The writable's holding tank now holds 64 KiB, which has reached its 64 KiB `highWaterMark`. `write()` returns **`false`**, meaning "stop for now".
3. The reader pauses. Nothing else is read from disk. Memory in use stays at about one chunk.
4. The network sends the 64 KiB. The tank empties, and the writable emits a **`'drain'`** event: "ready for more".
5. Reading resumes with chunk 2, and the cycle repeats.

| Chunk | Size | Bytes read so far |
| --- | --- | --- |
| 1 | 64 KiB | 64 KiB |
| 2 | 64 KiB | 128 KiB |
| 3 | 64 KiB | 192 KiB |
| 4 | 8 KiB | 200 KiB |

Four chunks, and memory never needs much more than one chunk per stream, whether the file is 200 KiB or 50 GB. You rarely write the `false`/`'drain'` dance yourself: `pipeline()` and `for await` loops that wait for each write do it for you. You only need it when you call `.write()` in your own loop.

### Step by step: a line split across two chunks

Chunks are cut by size, not by meaning. A line of text, or even a 2-byte character, can be split between two chunks. Suppose a log arrives as:

- Chunk 1: `GET /a 200\nGET /b 5`
- Chunk 2: `00\nGET /c 404\n`

A naive parser that splits each chunk on `\n` separately would see a line `GET /b 5` (status 5) and a line `00`. Both are wrong. The fix is to keep the unfinished end, the **tail**:

1. Chunk 1: tail (empty) + chunk = `GET /a 200\nGET /b 5`. Split on `\n`: `["GET /a 200", "GET /b 5"]`. The last piece may be incomplete, so keep it as the tail. Emit `GET /a 200`.
2. Chunk 2: tail + chunk = `GET /b 500\nGET /c 404\n`. Split: `["GET /b 500", "GET /c 404", ""]`. Keep the last piece (empty) as the tail. Emit `GET /b 500` and `GET /c 404`.
3. End of input: if the tail is not empty, emit it as the final line.

The same thing happens with characters: decoding each chunk with `chunk.toString()` on its own can turn a split `é` into the replacement character `�`. The `readline` module, or calling `setEncoding('utf8')` on the stream, handles both cases for you.

### Reading and connecting streams

- **Reading one stream:** `for await (const chunk of readable) { ... }` pulls one chunk at a time and waits for your loop body, so backpressure works. For text lines, wrap the stream with `readline.createInterface({ input })` and loop over lines.
- **Connecting several:** `await pipeline(source, transform1, transform2, destination)`. A stage can be a stream or an **async generator function** that loops over its input and `yield`s output, often the easiest way to write a transform. If any stage fails, the single promise rejects and every stream is closed.
- **The older `.pipe()`** also handles backpressure, but an error in one stream does not close the others, which can leak open files or crash the process. Prefer `pipeline`.
- Pick one reading style per stream. Mixing `'data'` events, `.pipe()` and `for await` on the same stream loses or duplicates data.

### How you will use this

- Processing large files or logs line by line with bounded memory: `createReadStream` plus `readline`.
- Compressing, hashing or converting data on the way through: a `pipeline` with `createGzip()` or your own transform.
- Handling HTTP uploads and downloads without holding the whole file: the request and response objects are streams (see [[http-module]]).
- A process whose memory keeps climbing while writing: check that you stop on `write()` returning `false`, or switch to `pipeline`.
- Garbled characters or broken lines at seemingly random places: chunks are being decoded or split one at a time.
- Reading a `fetch` response body: it is a Web Stream, a different standard API; convert with `Readable.fromWeb()` if you need Node streams.

## Core idea

### Buffers: raw bytes

Computers store everything as **bytes** (numbers from 0 to 255). Text is bytes interpreted through an **encoding** such as **UTF-8**, where an English letter is 1 byte but `é` is 2 bytes and `✓` is 3. A **`Buffer`** is Node's class for a fixed-length sequence of bytes (it is a subclass of the standard `Uint8Array`). Files, sockets and compression all work in Buffers; you convert to a string only when you need text.

| Task | Code |
| --- | --- |
| Text to bytes | `Buffer.from('héllo', 'utf8')` |
| Bytes to text | `buf.toString('utf8')` (also `'hex'`, `'base64'`, `'base64url'`) |
| Zero-filled buffer | `Buffer.alloc(1024)` |
| Fast, uninitialised buffer | `Buffer.allocUnsafe(1024)` (may contain old memory; overwrite it fully before use) |
| Byte length of a string | `Buffer.byteLength('✓')` gives `3`, while `'✓'.length` is `1` |
| Join buffers | `Buffer.concat([a, b])` |
| View part without copying | `buf.subarray(start, end)` (shares memory with the original) |
| Binary numbers | `buf.writeUInt32BE(n)`, `buf.readInt16LE(offset)` |

### Why streams

Reading a whole file with `readFile` is simple, but memory grows with the file size, nothing can be processed until the last byte arrives, and `fs.readFile` refuses files over 2 GiB (`ERR_FS_FILE_TOO_LARGE`). Streams fix all three: memory stays bounded by the chunk size, processing starts with the first chunk, and size is unlimited. Many core APIs are streams: `fs.createReadStream`, `process.stdin`/`stdout`, HTTP requests and responses, TCP sockets, `zlib` compressors and `crypto` hashes.

### The four stream types

| Type | Direction | You call | Examples |
| --- | --- | --- | --- |
| **Readable** | Source: produces data | `for await`, `.pipe()`, `.on('data')` | `fs.createReadStream`, `http.IncomingMessage` (a server request), `process.stdin` |
| **Writable** | Destination: consumes data | `.write(chunk)`, `.end()` | `fs.createWriteStream`, `http.ServerResponse`, `process.stdout` |
| **Duplex** | Both, independently | Both sets | A TCP `net.Socket` (read and write are separate channels) |
| **Transform** | Duplex whose output is computed from its input | Both sets | `zlib.createGzip()`, `crypto.createHash` used as a stream, your own parsers |

```mermaid
classDiagram
  EventEmitter <|-- Stream
  Stream <|-- Readable
  Stream <|-- Writable
  Readable <|-- Duplex
  Duplex <|-- Transform
  Readable : read()
  Readable : pipe(dest)
  Writable : write(chunk)
  Writable : end()
  Transform : _transform(chunk, enc, cb)
```

Every stream is an **EventEmitter** (an object that emits named events). Key events: `'data'` and `'end'` on readables, `'drain'` and `'finish'` on writables, `'error'` and `'close'` on all.

Streams work on Buffers (or strings) by default. In **object mode** (`objectMode: true`) a stream carries arbitrary JavaScript values, such as parsed rows, one value per chunk.

### Backpressure and highWaterMark

**Backpressure** is what happens when data comes in faster than it can go out: for example, reading from a fast SSD and uploading over a slow network. Without control, the unsent data would pile up in memory until the process crashes.

Each stream has an internal buffer with a soft limit called **`highWaterMark`**: 64 KiB for byte streams since Node 22 (it was 16 KiB before) and 16 objects in object mode. The protocol is:

1. The producer calls `writable.write(chunk)`. It returns `true` while the writable's buffer is below `highWaterMark`.
2. When it returns `false`, the producer must **stop writing** and wait.
3. When the buffer has drained, the writable emits **`'drain'`**, and the producer continues.

```mermaid
sequenceDiagram
  participant R as Readable: file
  participant W as Writable: slow upload
  R->>W: write(chunk 1)
  W-->>R: true, keep going
  R->>W: write(chunk 2)
  W-->>R: false, buffer full
  Note over R: pause reading
  W-->>R: drain event
  Note over R: resume reading
  R->>W: write(chunk 3)
```

You rarely implement this by hand: `pipeline()`, `.pipe()` and `for await` loops that `await` each write all respect backpressure automatically. You only need it when you call `.write()` yourself in a loop (example 2 shows how).

### Connecting streams: pipe versus pipeline

| | `src.pipe(dest)` | `pipeline(src, ...transforms, dest)` |
| --- | --- | --- |
| Backpressure | Yes | Yes |
| Error from any stage | Not forwarded; must add `'error'` handlers to each stream | Collected into one rejected promise (or callback error) |
| Cleanup on failure | Other streams stay open, can leak file descriptors | Destroys all streams |
| Async generators as stages | No | Yes |
| Recommendation | Legacy, quick scripts | Use this |

The promise version lives in `node:stream/promises`. A stage can be a stream, or an **async generator function** that receives the previous stage as an async iterable and `yield`s output chunks, which is often the simplest way to write a transform.

### Reading modes and async iteration

A readable is either **paused** (you pull data with `read()`) or **flowing** (it pushes `'data'` events as fast as it can). Attaching a `'data'` listener switches to flowing mode. The modern, simplest approach is **async iteration**:

```js
for await (const chunk of readable) { /* chunk is a Buffer, or a value in object mode */ }
```

It pulls one chunk at a time, waits for your loop body (so backpressure works) and throws if the stream errors. For text lines, wrap a readable with `readline.createInterface({ input })` and iterate lines instead of chunks.

### Chunks do not respect boundaries

A chunk is just "the next up to 64 KiB of bytes". A line of text, a JSON object or even a single multi-byte character can be split between two chunks. Parsers must keep the unfinished tail and prepend it to the next chunk (example 3), or use helpers such as `readline` or `stream.setEncoding('utf8')`, which handles split characters correctly.

### Web Streams

Browsers and `fetch` use a different, standard API: **Web Streams** (`ReadableStream`, `WritableStream`, `TransformStream`), available globally in Node. `fetch(url).then(r => r.body)` gives a web `ReadableStream`. Convert with `Readable.fromWeb(webStream)` and `Readable.toWeb(nodeStream)`. Node streams remain the norm for `fs`, `http` and `net`.

## Example

### 1. Buffers and encodings

```js
// buffers.mjs
const a = Buffer.from('héllo ✓', 'utf8');
console.log(a);                                         // raw bytes in hex
console.log('chars:', 'héllo ✓'.length, 'bytes:', a.length);
console.log(a.toString('hex'));
console.log(a.toString('base64'));
console.log(a.subarray(0, 2).toString());               // cuts "é" in half: broken character

const z = Buffer.alloc(4);
z.writeUInt32BE(0xcafebabe);                            // write a 32-bit big-endian integer
console.log(z, z.readUInt32BE(0).toString(16));

const both = Buffer.concat([Buffer.from('ab'), Buffer.from('cd')]);
console.log(both.toString(), Buffer.byteLength('✓'));
```

Expected output:

```text
<Buffer 68 c3 a9 6c 6c 6f 20 e2 9c 93>
chars: 7 bytes: 10
68c3a96c6c6f20e29c93
aMOpbGxvIOKckw==
h�
<Buffer ca fe ba be> cafebabe
abcd 3
```

Seven characters take ten bytes. Slicing at byte 2 split the two-byte `é`, producing the replacement character `�`. That is exactly the bug that appears when stream chunks are decoded one by one.

### 2. Write and read a 20 MB log with bounded memory

Part one writes half a million lines while honouring backpressure by hand. Part two reads it back line by line.

```js
// lines.mjs
import { createReadStream, createWriteStream } from 'node:fs';
import { once } from 'node:events';
import { createInterface } from 'node:readline';

const out = createWriteStream('access.log');
for (let i = 0; i < 500_000; i++) {
  const status = i % 50 === 0 ? 500 : i % 7 === 0 ? 404 : 200;
  const ok = out.write(`2026-12-06T10:00:00Z GET /item/${i} ${status}\n`);
  if (!ok) await once(out, 'drain');        // buffer full: wait until it drains
}
out.end();                                  // no more writes; flush what is buffered
await once(out, 'finish');                  // all data handed to the OS

const counts = {};
const rl = createInterface({ input: createReadStream('access.log'), crlfDelay: Infinity });
for await (const line of rl) {              // one complete line at a time
  const status = line.slice(line.lastIndexOf(' ') + 1);
  counts[status] = (counts[status] ?? 0) + 1;
}
console.log(counts);
console.log(`peak RSS ~${Math.round(process.resourceUsage().maxRSS / 1024)} MB`);
```

Expected output (memory varies by machine):

```text
{ '200': 420000, '404': 70000, '500': 10000 }
peak RSS ~79 MB
```

The file is about 20 MB, but memory never needs to hold it all. Make the loop write 50 million lines and memory stays almost the same, which would not be true with `readFile`. Remove the `if (!ok) await once(...)` line and watch memory grow, because every line is queued in RAM faster than the disk accepts it.

### 3. A real ETL pipeline: parse, filter, compress

**ETL** (extract, transform, load) here means: read the log, keep only server errors, convert each to a JSON line, gzip it, and write it out, in one streaming pass.

```js
// etl.mjs
import { createReadStream, createWriteStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { createGzip } from 'node:zlib';

// A classic Transform: bytes in, complete lines (strings) out.
class LineSplitter extends Transform {
  constructor() {
    super({ readableObjectMode: true });     // output side carries strings as objects
    this.tail = '';                          // unfinished line from the previous chunk
  }
  _transform(chunk, encoding, callback) {
    const lines = (this.tail + chunk.toString('utf8')).split('\n');
    this.tail = lines.pop();                 // last piece may be incomplete; keep it
    for (const line of lines) this.push(line);
    callback();                              // signal "ready for the next chunk"
  }
  _flush(callback) {                         // input ended: emit whatever is left
    if (this.tail) this.push(this.tail);
    callback();
  }
}

// A transform written as an async generator: lines in, JSON text out.
async function* onlyErrors(lines) {
  for await (const line of lines) {
    const [time, method, path, status] = line.split(' ');
    if (Number(status) >= 500) {
      yield JSON.stringify({ time, method, path, status: Number(status) }) + '\n';
    }
  }
}

const started = performance.now();
await pipeline(
  createReadStream('access.log'),      // Readable
  new LineSplitter(),                  // Transform (class)
  onlyErrors,                          // Transform (async generator)
  createGzip(),                        // Transform (built in)
  createWriteStream('errors.jsonl.gz') // Writable
);
const { size } = await stat('errors.jsonl.gz');
console.log(`wrote errors.jsonl.gz (${size} bytes) in ${Math.round(performance.now() - started)} ms`);

// Errors anywhere in the chain reject the single promise, and every stream is cleaned up.
try {
  await pipeline(createReadStream('nope.log'), createGzip(), createWriteStream('x.gz'));
} catch (err) {
  console.log('pipeline failed:', err.code);
}
```

```bash
node etl.mjs
zcat errors.jsonl.gz | head -2
```

Expected output (size and time vary):

```text
wrote errors.jsonl.gz (29355 bytes) in 747 ms
pipeline failed: ENOENT
{"time":"2026-12-06T10:00:00Z","method":"GET","path":"/item/0","status":500}
{"time":"2026-12-06T10:00:00Z","method":"GET","path":"/item/50","status":500}
```

The same `pipeline` could start from an HTTP request body and end in an HTTP response, which is how upload and download servers avoid holding files in memory (see [[http-module]]).

## Pitfalls

- **Using `readFile` for large or unbounded input.** It loads everything into memory. Use `createReadStream` for big files and request bodies, `readFile` for small config files.
- **Ignoring the return value of `write()`.** When looping over `write()` yourself, stop on `false` and wait for `'drain'`, or use `pipeline` so you never write manually.
- **Using `.pipe()` without error handling.** An error in one stream does not close the others and, if no `'error'` listener exists, crashes the process. Use `pipeline` from `node:stream/promises`.
- **Decoding each chunk separately.** `chunk.toString()` per chunk breaks multi-byte characters and lines that span chunks. Keep a tail, use `readline`, or call `readable.setEncoding('utf8')`.
- **Mixing consumption styles.** Using `'data'` events, `.pipe()` and `for await` on the same stream leads to lost or duplicated data. Pick one way to read each stream.
- **Using `Buffer.allocUnsafe` and not filling it.** It may contain leftover data from other parts of memory, which can leak secrets if sent. Use `Buffer.alloc` unless you overwrite every byte immediately.
- **Forgetting `end()` on a writable.** The file or HTTP response never finishes and `'finish'` never fires. `pipeline` ends the destination for you.
- **Forgetting `_flush` in a custom Transform.** Data left in your own buffer (like the last line without a trailing newline) is silently lost.

> **Note:** Default to `await pipeline(source, ...transforms, destination)` from `node:stream/promises`. It gives you backpressure, one place to catch errors, and guaranteed cleanup, which are the three things hand-wired streams usually get wrong.

## Revision questions

<details>
<summary>Name the four stream types and give one built-in example of each.</summary>

Readable (`fs.createReadStream`, an HTTP request on the server), Writable (`fs.createWriteStream`, an HTTP response), Duplex (`net.Socket`), Transform (`zlib.createGzip()`).

</details>

<details>
<summary>What is backpressure, and how does a Writable signal it?</summary>

Backpressure is the need to slow a fast producer so data does not pile up in memory. `writable.write()` returns `false` when its internal buffer has reached `highWaterMark`; the producer should pause until the writable emits `'drain'`.

</details>

<details>
<summary>Why is `stream.pipeline` preferred over `.pipe()`?</summary>

`pipeline` forwards errors from any stage to a single callback or promise and destroys all streams on failure, avoiding leaks and crashes. `.pipe()` handles backpressure but not error propagation or cleanup.

</details>

<details>
<summary>What would happen if you converted each chunk of a UTF-8 file to a string with `chunk.toString()` and concatenated the results?</summary>

Usually fine, but whenever a multi-byte character is split across two chunks, both halves decode to replacement characters, corrupting the text. Use `setEncoding('utf8')`, a `StringDecoder`, or concatenate Buffers and decode once.

</details>

<details>
<summary>Why does `'héllo'.length` differ from `Buffer.byteLength('héllo')`?</summary>

`.length` counts UTF-16 code units (characters, roughly), giving 5. `Buffer.byteLength` counts UTF-8 bytes, and `é` needs 2 bytes, giving 6. Network and file limits are in bytes, so use byte length for them.

</details>

<details>
<summary>Practical task: gzip a file from the command line with a Node one-liner using pipeline.</summary>

```bash
node -e "require('node:stream/promises').pipeline(require('node:fs').createReadStream('access.log'), require('node:zlib').createGzip(), require('node:fs').createWriteStream('access.log.gz')).then(() => console.log('done'))"
```

It prints `done` and creates `access.log.gz` without loading the file into memory.

</details>

## Related

- [[fs-and-path]]
- [[http-module]]
- [[async-patterns]]
- [[event-loop]]
- [[performance-node]]
