---
title: "Computer architecture basics"
summary: "What a computer does with your code: bits, two's complement integers, IEEE 754 floats (why 0.1+0.2 is not 0.3), the CPU fetch-decode-execute cycle, memory, and how compilers, interpreters and JITs turn source into running instructions."
parent: null
order: 130
level: intermediate
tags: [architecture, cpu, memory, compilers]
updated: 2026-12-08
sources:
  - https://standards.ieee.org/ieee/754/6210/
  - https://docs.python.org/3/tutorial/floatingpoint.html
  - https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html
  - https://riscv.org/technical/specifications/
  - https://docs.oracle.com/en/java/javase/21/vm/java-virtual-machine-technology-overview.html
  - https://v8.dev/docs
---

## TL;DR

A computer stores everything as **bits** and a **CPU** repeatedly fetches an instruction, decodes it and executes it against registers and memory. Integers use **two's complement** and wrap around on overflow; real numbers use **IEEE 754 floating point**, which is binary and therefore cannot represent 0.1 exactly. Your high-level code reaches the CPU through a **compiler** (ahead of time), an **interpreter** (line by line at run time) or a **JIT** (compiled at run time from hot code).

## Core idea

### Bits, bytes and number bases

A **bit** is a 0 or 1. A **byte** is 8 bits and can hold 256 distinct values (0 to 255 unsigned). A **word** is the natural chunk the CPU processes at once: 64 bits on modern desktops, servers and phones. People write bytes in **hexadecimal** (base 16) because one hex digit is exactly 4 bits: `0xFF` is `1111 1111` is 255.

| Base | Digits | Example for 202 | Typical use |
| --- | --- | --- | --- |
| Binary (2) | 0-1 | `11001010` | Bit flags, masks, hardware |
| Octal (8) | 0-7 | `0o312` | Unix file permissions (`chmod 755`) |
| Decimal (10) | 0-9 | `202` | Humans |
| Hex (16) | 0-9, A-F | `0xCA` | Memory addresses, colours, byte dumps |

Converting decimal to binary: repeatedly divide by 2 and read the remainders bottom-up. Binary to decimal: add the place values (128, 64, 32, 16, 8, 4, 2, 1) wherever there is a 1.

### Integers: unsigned, sign-magnitude, one's and two's complement

For **unsigned** integers an n-bit value covers 0 to 2^n - 1. Signed integers need a way to encode negatives. Several schemes exist:

- **Sign-magnitude**: the top bit is a sign, the rest is the magnitude. Simple, but has two zeros (+0 and -0) and needs separate add and subtract hardware. Used in the sign of floats, not integers.
- **One's complement**: negate by flipping every bit. Also has two zeros and an awkward "end-around carry". Historical.
- **Two's complement**: negate by flipping every bit and adding 1. One zero, and the same adder circuit works for signed and unsigned numbers. Every mainstream CPU uses it.
- **Offset (biased) binary**: store value + bias. Used for the exponent field in floats.

In two's complement with n bits the top bit has weight -2^(n-1). For 8 bits the range is -128 to 127 (asymmetric: there is one more negative number than positive).

```
 5  = 0000 0101
-5  = flip -> 1111 1010, add 1 -> 1111 1011
```

Check: 1111 1011 = -128 + 64 + 32 + 16 + 8 + 2 + 1 = -5.

**Overflow** happens when a result does not fit. Unsigned arithmetic wraps modulo 2^n; signed overflow wraps in hardware, but in C and C++ it is **undefined behaviour** (the compiler may assume it never happens). In Java and Go, signed integers wrap. In Python, integers are **arbitrary precision** and never overflow, they just get slower. JavaScript numbers are all doubles, so integers are exact only up to 2^53 - 1 (`Number.MAX_SAFE_INTEGER`); use `BigInt` beyond that.

Useful bit tricks you may see in interviews: `x & (x - 1)` clears the lowest set bit; `x & -x` isolates it; `x << k` multiplies by 2^k; arithmetic right shift `>>` keeps the sign bit while logical shift `>>>` (JavaScript, Java) fills with zeros.

### Floating point: IEEE 754

A **floating-point** number is stored like scientific notation in base 2: `(-1)^sign x 1.mantissa x 2^(exponent - bias)`. The **mantissa** (or significand) holds the significant digits and the **exponent** holds the scale. The standard is **IEEE 754** (first 1985, revised 2008 and 2019).

| Format | Total bits | Sign | Exponent | Mantissa | Approx. decimal digits | Typical use |
| --- | --- | --- | --- | --- | --- | --- |
| binary16 (half) | 16 | 1 | 5 | 10 | about 3 | GPUs, ML inference |
| bfloat16 | 16 | 1 | 8 | 7 | about 2 | ML training (same range as float32) |
| binary32 (float) | 32 | 1 | 8 | 23 | about 7 | Graphics, games |
| binary64 (double) | 64 | 1 | 11 | 52 | about 15-16 | Default in Python, JS, most languages |

Special values: **infinity** (exponent all ones, mantissa zero), **NaN** (not a number: exponent all ones, mantissa non-zero; `NaN != NaN`), **signed zero** (`+0` and `-0` compare equal), and **subnormal** numbers that fill the gap near zero.

Why `0.1 + 0.2 != 0.3`: the fraction 1/10 has an infinite binary expansion (0.000110011001100...), just as 1/3 is 0.333... in decimal. Storing it rounds to the nearest representable double, and the small errors add up to `0.30000000000000004`.

Consequences:

- Never compare floats with `==`; compare with a tolerance (`abs(a - b) < eps`, or `math.isclose`).
- Floating-point addition is **not associative**: `(a + b) + c` can differ from `a + (b + c)`. Summation order matters (this is why parallel reductions give slightly different answers).
- **Catastrophic cancellation**: subtracting two nearly equal numbers wipes out significant digits.
- Large + small: `1e16 + 1 == 1e16` in double precision because 1 is below the spacing between neighbouring doubles at that magnitude.
- **Money**: use integers (cents) or a decimal type (`decimal.Decimal`, Java `BigDecimal`), never binary floats.

### The CPU: fetch, decode, execute

A **CPU** (central processing unit) is a circuit that executes **instructions** stored in memory. Key parts:

- **Registers**: a handful (16 to 32 general-purpose ones) of tiny, very fast storage slots inside the CPU. The **program counter (PC)** holds the address of the next instruction.
- **ALU (arithmetic logic unit)**: does add, subtract, AND, OR, shifts and comparisons.
- **Control unit**: decodes instructions and steers data.
- **Caches**: small fast memories between the CPU and RAM (see [[operating-systems/cpu-caches-memory-hierarchy]]).
- **Clock**: ticks billions of times per second (3 GHz = 3 billion cycles per second).

```mermaid
flowchart LR
  PC["Program counter"] --> F["Fetch instruction from memory"]
  F --> D["Decode: opcode and operands"]
  D --> E["Execute in ALU"]
  E --> M["Memory access: load or store"]
  M --> W["Write back to register"]
  W --> PC
```

An **instruction set architecture (ISA)** is the contract between software and hardware: which instructions exist, how registers work, how memory is addressed. Programs compiled for one ISA do not run on another without translation.

| ISA | Style | Where you meet it |
| --- | --- | --- |
| x86-64 (AMD64) | **CISC**: many complex, variable-length instructions | Most laptops, desktops and cloud servers |
| ARM64 (AArch64) | **RISC**: fewer, simpler fixed-length instructions | Phones, Apple silicon Macs, AWS Graviton servers |
| RISC-V | RISC, open standard, modular extensions | Embedded, research, growing in servers |
| WebAssembly | Portable virtual ISA, stack-based | Browsers and sandboxed runtimes |

A typical instruction looks like `ADD R1, R2, R3` (R1 = R2 + R3) or `LDR R1, [R2]` (load from the address in R2). Real chips translate even CISC instructions into simpler internal **micro-ops**, so the CISC/RISC difference is less sharp than it used to be.

### Making the CPU fast

- **Pipelining**: split instruction execution into stages (fetch, decode, execute, memory, write back) so several instructions are in flight at once, like a car assembly line.
- **Hazards**: a later instruction needing a result an earlier one has not produced yet (data hazard), or a **branch** whose outcome is unknown (control hazard).
- **Branch prediction**: the CPU guesses which way an `if` goes and speculatively runs ahead. A wrong guess flushes the pipeline (roughly 10-20 cycles lost). This is why sorted data can make a loop with an `if` much faster than random data.
- **Superscalar and out-of-order execution**: issue several instructions per cycle and reorder them when inputs are ready.
- **SIMD** (single instruction, multiple data): one instruction operates on a vector of values (SSE/AVX on x86, NEON on ARM).
- **Multi-core and hyper-threading (SMT)**: several cores, each possibly running two hardware threads.
- **Speculative execution** also caused the **Spectre** and **Meltdown** security bugs (disclosed 2018), which leak data through cache timing.

### Memory

Programs see memory as a huge array of bytes with addresses. **RAM** is fast but volatile; **SSD/disk** is persistent but orders of magnitude slower. The **memory hierarchy** trades size for speed (illustrative orders of magnitude: registers under 1 ns, L1 cache about 1 ns, L2 a few ns, L3 10-40 ns, RAM 50-100 ns, NVMe SSD 10-100 microseconds). Programs that access memory sequentially benefit from **spatial locality** because the CPU loads whole **cache lines** (typically 64 bytes).

- **Stack**: per-thread memory for function call frames (locals, return addresses). Allocation is just moving a pointer; it is freed automatically on return. Too much recursion causes **stack overflow**.
- **Heap**: dynamically allocated memory that lives until freed (manually, by garbage collector or by ownership rules).
- **Virtual memory**: each process sees its own address space; the OS and **MMU** map **pages** (commonly 4 KB) to physical RAM, enabling isolation and swapping. See [[operating-systems/memory-management]].
- **Endianness**: **little-endian** stores the least significant byte at the lowest address (x86, ARM in practice). **Big-endian** stores the most significant byte first and is the order used in network protocols ("network byte order").
- **Alignment**: values are fastest (or required) when stored at addresses that are multiples of their size, which is why structs have **padding**.

### From source code to running instructions

```mermaid
flowchart TD
  S["Source code"] --> C{"Execution model"}
  C -->|"AOT compile"| B["Machine code binary"]
  C -->|"Interpret"| I["Interpreter loop"]
  C -->|"Compile to bytecode"| BC["Bytecode"]
  BC --> VM["Virtual machine"]
  VM -->|"hot code"| J["JIT: machine code at run time"]
  B --> CPU["CPU"]
  I --> CPU
  J --> CPU
```

- **Compiler (AOT, ahead of time)**: translates the whole program to machine code before it runs. Stages: lexing, parsing to an **AST** (abstract syntax tree), semantic analysis and type checking, an **intermediate representation (IR)**, optimisation, code generation, then the **linker** combines object files and libraries into an executable. Examples: C, C++, Rust, Go.
- **Interpreter**: reads and executes the program directly, one statement or bytecode at a time. Fast to start, easy to debug, slower to run. Classic Python (CPython) compiles source to bytecode and interprets that bytecode.
- **Bytecode VM**: source is compiled to a compact portable instruction set run by a **virtual machine** (JVM for Java/Kotlin/Scala, CLR for C#, CPython).
- **JIT (just-in-time) compiler**: a VM that watches which code runs often (**hot** code), then compiles it to machine code at run time using real type information. V8 (JavaScript) uses tiers: an interpreter (Ignition) and optimising compilers (such as TurboFan). The JVM uses **tiered compilation** (C1 quick, C2 aggressive). If an assumption fails (a variable changes type), the JIT **deoptimises** back to slower code.
- **Transpiler**: source-to-source translation (TypeScript to JavaScript).
- **Garbage collection** (Go, Java, JavaScript, Python) vs **manual management** (C) vs **ownership/borrow checking** (Rust) decide who frees memory.

## Explained simply

Think of a kitchen. The CPU is the cook with a few hands (registers). The recipe is the instruction list and the cook reads one step at a time (fetch, decode, execute). Ingredients on the counter are the cache; the fridge is RAM; the supermarket is the SSD. Walking to the supermarket for every step would be absurdly slow, so a good cook fetches what they need in advance and keeps frequently used items nearby.

Numbers are stored in fixed-size boxes. An 8-bit box holds 256 patterns; two's complement just decides that the second half of those patterns means negative numbers. If you keep adding 1 to the largest value, it flips to the most negative, like a car odometer rolling over.

Floats are like writing numbers in scientific notation with a fixed number of digits. You can write 1/3 as 0.3333 but never exactly; in binary, 1/10 has the same problem. So the computer stores the closest value it can, and tiny errors appear.

Compilers translate a whole book into another language before the reader opens it. Interpreters translate sentence by sentence while reading aloud. A JIT starts as an interpreter but notices which pages are read repeatedly and quietly writes a faster translation of those.

## Example

### Two's complement and overflow in Python

Python ints are unbounded, so we mask to simulate 8 bits.

```python
def to_signed8(x):
    x &= 0xFF                     # keep only the low 8 bits
    return x - 256 if x & 0x80 else x   # top bit set means negative

print(format(-5 & 0xFF, "08b"))   # 11111011  (two's complement of 5)
print(to_signed8(0b11111011))     # -5
print(to_signed8(127 + 1))        # -128  (overflow wraps around)
print(bin(12 & (12 - 1)))         # 0b1000  (clears lowest set bit of 1100)
```

Complexity of the bit tricks is O(1); `x & (x-1)` in a loop counts set bits in O(k) where k is the number of 1 bits.

### Why 0.1 + 0.2 is not 0.3

```python
import math
from decimal import Decimal

print(0.1 + 0.2)                      # 0.30000000000000004
print(0.1 + 0.2 == 0.3)               # False
print(math.isclose(0.1 + 0.2, 0.3))   # True (relative tolerance 1e-9 by default)
print(Decimal(0.1))                   # 0.1000000000000000055511151231257827021181583404541015625
print(Decimal("0.1") + Decimal("0.2"))  # 0.3  (decimal arithmetic, exact for these)
print(2**53 + 1 == float(2**53 + 1))  # False: the float cannot hold 2**53 + 1
print(float(2**53) + 1 == float(2**53))  # True: adding 1 is lost
```

The same in TypeScript shows the identical result because JavaScript uses doubles:

```ts
console.log(0.1 + 0.2);              // 0.30000000000000004
console.log(Number.MAX_SAFE_INTEGER); // 9007199254740991 (2^53 - 1)
console.log(9007199254740992 === 9007199254740993); // true: precision lost
console.log(Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON); // true
```

### Seeing what the interpreter and compiler produce

```bash
# CPython bytecode for a tiny function
python3 - <<'PY'
import dis
def add(a, b):
    return a + b
dis.dis(add)
PY
# Output (3.12-like): LOAD_FAST a, LOAD_FAST b, BINARY_OP (+), RETURN_VALUE

# Machine code from a C compiler (x86-64 assembly)
printf 'int add(int a,int b){return a+b;}\n' > /tmp/add.c
gcc -O2 -S -o - /tmp/add.c | grep -A3 "^add:"
# Typical output: lea eax, [rdi+rsi]   then   ret
```

The exact bytecode names differ between Python versions; the point is that one `+` becomes a handful of VM instructions in Python and one machine instruction in optimised C.

## Pitfalls

- **Comparing floats with `==`**. Use a tolerance, or use integers/decimals for exact values such as money.
- **Assuming integers never overflow**. C/C++ signed overflow is undefined behaviour; Java/Go wrap silently; JavaScript loses exactness above 2^53. Check ranges, use wider types or `BigInt`.
- **Mixing signed and unsigned in C**: `-1 < 1u` is false because -1 converts to a huge unsigned number.
- **Thinking "compiled languages are fast, interpreted are slow" is absolute**. A JIT can beat naive AOT code, and Python calling NumPy runs optimised C. Performance depends on algorithm, memory layout and runtime.
- **Ignoring memory access cost**. A linked list can be much slower than an array holding the same data because arrays are contiguous and cache-friendly, even when Big-O is equal.
- **Confusing bits and bytes** (Mbps vs MB/s), or confusing KB (1000) with KiB (1024).
- **Ignoring endianness** when reading binary files or network data; convert explicitly (`struct.pack(">I", n)` for big-endian).
- **Treating `NaN` as a normal value**: `NaN == NaN` is false and any comparison with it is false; test with `math.isnan`.

> **Note:** In interviews, "explain two's complement", "why does 0.1 + 0.2 not equal 0.3" and "compiled vs interpreted vs JIT" are the three most common questions from this topic. Be ready to also explain stack vs heap and why cache locality matters.

## Revision questions

<details>
<summary>How is -5 represented in 8-bit two's complement, and why do CPUs use it?</summary>

Write 5 as 00000101, flip all bits to 11111010 and add 1 to get 11111011. CPUs use it because there is only one zero and the same adder works for signed and unsigned values, so subtraction is just addition of the negated number. The 8-bit range is -128 to 127.

</details>

<details>
<summary>Why does 0.1 + 0.2 not equal 0.3 in most languages?</summary>

Floats use binary (IEEE 754). 0.1 and 0.2 have infinite binary expansions, so each is rounded to the nearest double; the sum of the rounded values is 0.30000000000000004, which is not the double nearest to 0.3. Compare with a tolerance, or use integers or decimal types for exact decimal values such as currency.

</details>

<details>
<summary>Describe the fetch-decode-execute cycle and how pipelining and branch prediction speed it up.</summary>

The CPU fetches the instruction at the program counter, decodes the opcode and operands, executes it in the ALU, optionally accesses memory, and writes the result to a register. Pipelining overlaps these stages across several instructions. Branch prediction guesses the outcome of conditionals so the pipeline stays full; a misprediction discards the speculative work and costs roughly 10-20 cycles.

</details>

<details>
<summary>What is the difference between a compiler, an interpreter and a JIT?</summary>

An AOT compiler translates the whole program to machine code before running (C, Rust, Go). An interpreter executes source or bytecode directly, trading speed for flexibility and fast startup. A JIT runs inside a VM, profiles which code is hot and compiles it to machine code at run time using observed types, deoptimising if assumptions break (V8, JVM).

</details>

<details>
<summary>What is the difference between the stack and the heap?</summary>

The stack holds per-thread function call frames and local variables; allocation is a pointer bump and memory is reclaimed automatically when the function returns, but size is limited. The heap holds dynamically allocated objects with arbitrary lifetime, and must be freed manually, by a garbage collector or by ownership rules; allocation is slower and can fragment.

</details>

<details>
<summary>Why can iterating a 2D array row by row be much faster than column by column?</summary>

Arrays are stored row-major in most languages, so a row is contiguous. Row-wise iteration uses every byte of each 64-byte cache line (spatial locality), while column-wise iteration jumps across memory and misses the cache on almost every access, even though both loops do the same number of operations.

</details>

## Related

- [[operating-systems/cpu-caches-memory-hierarchy]] for caches, locality and memory latency in depth
- [[operating-systems/memory-management]] for virtual memory, paging and the MMU
- [[operating-systems/processes]] for how the OS runs programs on the CPU
- [[dsa/bit-manipulation]] for bit tricks used in interview problems
- [[dsa/big-o-complexity]] for why constant factors and cache behaviour still matter
- [[javascript/js-basics]] for JavaScript number behaviour in practice
- [[concurrency-concepts]] for multi-core and memory-visibility issues
