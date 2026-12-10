---
title: "Linux processes and systemd"
summary: "How Linux runs programs as processes, how signals and priorities work, and how systemd starts, supervises and logs services, including writing your own unit file and replacing cron with timers."
parent: linux-essentials
order: 20
level: intermediate
tags: [devops, linux, systemd, processes]
updated: 2026-12-09
sources:
  - https://man7.org/linux/man-pages/man7/signal.7.html
  - https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html
  - https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html
  - https://www.freedesktop.org/software/systemd/man/latest/systemctl.html
  - https://www.freedesktop.org/software/systemd/man/latest/journalctl.html
---

## TL;DR

A **process** is a running program with a numeric ID (**PID**). You inspect processes with `ps`, `top` and `htop`, control them by sending **signals** (`SIGTERM` to ask politely, `SIGKILL` to force), and adjust their CPU priority with `nice`. On modern distributions **systemd** is PID 1: it starts services described by **unit files**, restarts them when they crash, collects their logs in the **journal**, and can run scheduled jobs with **timers** as an alternative to cron.

## Explained simply

### The problem, before any jargon

You start a web app on a server by typing a command. It works until you close your SSH window, and then it dies. Or it crashes at 2 a.m. and nobody restarts it. Or it hangs and you need to stop it without corrupting the file it was writing. Or a nightly backup job runs, fails, and leaves no trace of why.

All of these are the same question: who starts programs, who watches them, who stops them, and where do their messages go? Linux answers it with two ideas. Every running program is a **process** that you can inspect and send messages to. And one special program, **systemd**, starts everything else, restarts what crashes and keeps the logs.

### The picture to keep in your head

Picture a busy restaurant kitchen.

- Each cook working on something is a **process**: a program that is currently running, with its own memory, open files and settings. Each cook wears a ticket number, the **PID** (process ID). Every cook was hired by another cook, so each one also records who hired them, the **PPID** (parent process ID).
- The head chef is **PID 1**, the first process the kernel starts. On almost all current distributions that is **systemd**. Every other process descends from it. If a cook's boss leaves, the head chef adopts that cook (an **orphan** is re-parented to PID 1).
- A **signal** is a short note passed to a cook. `SIGTERM` (number 15) says "please finish up, clean your station and leave". `SIGHUP` (1) is often used as "the menu changed, re-read it". `SIGKILL` (9) is security physically removing the cook: instant, but the half-chopped onions stay on the counter. A cook can choose how to react to most notes (a **handler**), but cannot ignore `SIGKILL` or `SIGSTOP`.
- The **nice value** is how polite a cook is about sharing the stove, from -20 (pushy, highest priority) to 19 (very polite, lowest). The default is 0.
- A **zombie** is a cook who already left, but whose name is still on the whiteboard because their boss has not read their exit note yet. It uses no CPU or memory, only a line on the board.
- A **unit file** is a written job description the head chef follows: what to run (`ExecStart=`), as which user (`User=`), what to do if it quits (`Restart=`), and which shift it belongs to (`WantedBy=`).
- The **journal** is the kitchen logbook: everything services print ends up there, and you read it with `journalctl`.
- A **timer** is an alarm clock that tells the head chef "at 03:15, assign someone the cleanup job", and the result lands in the logbook.

Where the picture breaks: real processes do not "decide" to leave. A process with no `SIGTERM` handler is simply terminated by the kernel, which is fine for many programs but skips any cleanup they would have done.

### Step by step: stopping one process politely

Do this in a terminal and you will see each piece.

1. `sleep 300 &` starts a harmless program in the **background** (the `&` gives you your prompt back). The shell prints its PID, say `48213`.
2. `ps -o pid,ppid,stat,ni,cmd -p 48213` shows one row: PID `48213`, PPID `48190` (your shell, the parent), state `S` (sleeping, waiting for its timer, the normal idle state), nice `0`.
3. `renice -n 10 -p 48213` makes it more polite. Running `ps` again shows `NI 10`. As an ordinary user you can only raise this number; lowering it needs root.
4. `kill 48213` sends a signal. Despite the name, `kill` sends `SIGTERM` by default, the polite note.
5. `sleep` has no special handler, so the default action happens: it ends. `ps -p 48213` now prints only a header and exits with an error code, meaning that PID no longer exists. The shell reports `Terminated`.

| Step | Command | What changed |
| --- | --- | --- |
| 1 | `sleep 300 &` | New process, PID 48213, parent is the shell |
| 2 | `ps ...` | State `S`, nice 0 |
| 3 | `renice -n 10` | Nice 0 becomes 10 |
| 4 | `kill` | `SIGTERM` delivered |
| 5 | `ps -p` | Process gone |

The habit to learn here: send `SIGTERM`, wait a few seconds, and only then use `kill -9` if the process is still there.

### Step by step: letting systemd babysit your app

Now the same idea, but for an app that must survive logouts, crashes and reboots.

1. You write `/etc/systemd/system/hello.service` with `ExecStart=/opt/hello/hello.sh`, `User=hello`, `Restart=on-failure`, `RestartSec=3` and, in the `[Install]` section, `WantedBy=multi-user.target`.
2. `sudo systemctl daemon-reload` tells systemd to re-read unit files. Without it, systemd keeps using whatever it read before.
3. `sudo systemctl enable --now hello` does two separate things: **enable** wires it into boot (it starts when the machine reaches normal multi-user operation), and **start** (the `--now` part) runs it right now.
4. You simulate a crash with `kill -9` on its main PID. systemd notices the process died from a signal, counts that as a failure, waits 3 seconds and starts a fresh copy with a new PID.
5. `journalctl -u hello -n 6` shows the logbook: the app's own "tick" lines, then systemd's lines saying the process was killed and a restart was scheduled.
6. `sudo systemctl stop hello` sends `SIGTERM`. The script's handler prints "caught SIGTERM, shutting down" and exits with code 0. A deliberate stop never triggers a restart. If the app ignored `SIGTERM`, systemd would send `SIGKILL` after `TimeoutStopSec=` (90 seconds by default).

### Start versus enable, and other pairs that trip people up

- **start** means now; **enable** means at boot. You usually want both: `enable --now`.
- For scheduled jobs you **enable the `.timer`**, not the `.service` it triggers. The timer is the alarm clock; the service is the work.
- A **daemon** is just a long-running background process with no terminal, like `sshd` or `nginx`. Under systemd, your app becomes one by being a service.
- **cron** is the older scheduler: one line per job, minimal logging, and a missed run while the machine was off is skipped. A systemd timer takes two small files but gives you per-job logs in the journal, catch-up with `Persistent=true`, no overlapping runs, and random delay with `RandomizedDelaySec=`.

### When you will meet this

- An app works by hand but disappears when you log out: it should be a systemd service.
- `systemctl status myapp` shows `failed`: read `journalctl -u myapp` before changing anything.
- You edited a unit file and nothing changed: you forgot `systemctl daemon-reload`.
- `docker stop` takes 10 seconds: the container's PID 1 is ignoring `SIGTERM`.
- The load average is high but the CPU is idle and processes show state `D`: they are stuck waiting on disk or network storage, and even `SIGKILL` will not remove them until that I/O returns.
- A backup job "sometimes" runs: replace the cron line with a timer so every run is logged.

## Core idea

### What a process is

When you run a program, the kernel creates a **process**: the program's code loaded into memory plus its state (open files, environment variables, current directory, user ID). Each process gets a unique **PID** (process ID) and records its **PPID** (parent process ID), because every process is created by another one through the `fork` and `exec` system calls. The **parent** forks a copy of itself, and the copy `exec`s the new program.

The tree starts at **PID 1**, the first process the kernel launches. On almost every current distribution (Debian, Ubuntu, Fedora, RHEL and derivatives, Arch) that is **systemd**. Inside a Docker container, PID 1 is whatever your container's entrypoint is, which matters for signals (see Pitfalls).

Processes have a **state**, shown in the `STAT` column of `ps`:

| Code | Meaning |
| --- | --- |
| `R` | Running or runnable (on a CPU or waiting for one) |
| `S` | Sleeping, waiting for an event (the normal idle state) |
| `D` | Uninterruptible sleep, usually waiting on disk or network I/O; cannot be killed until the I/O returns |
| `T` | Stopped (for example by Ctrl+Z or `SIGSTOP`) |
| `Z` | **Zombie**: finished, but the parent has not yet read its exit status |

A **zombie** uses no CPU or memory, only a slot in the process table. It disappears when its parent calls `wait()`, or when the parent dies and PID 1 adopts and reaps it. An **orphan** is a process whose parent died; it is re-parented to PID 1.

A **daemon** is a long-running background process with no terminal, such as `sshd` or `nginx`. By convention, daemon names often end in `d`.

### Foreground, background and job control

In a shell, a command normally runs in the **foreground** and holds your terminal. Add `&` to run it in the **background** (`sleep 100 &`), press Ctrl+Z to suspend a foreground job, then `bg` to resume it in the background or `fg` to bring it back. `jobs` lists them. These are per-shell conveniences. For anything that must outlive your SSH session, use `nohup`, `tmux`, or better, a systemd service.

### Inspecting processes

- `ps` prints a snapshot. The two common spellings are `ps aux` (BSD style: all users, with owners and resource usage) and `ps -ef` (POSIX style: shows the PPID). `ps -eo pid,ppid,user,%cpu,%mem,stat,cmd --sort=-%cpu` lets you choose columns and sort.
- `pgrep -a nginx` finds PIDs by name; `pidof` does something similar for exact program names.
- `top` is a live, refreshing view. Press `M` to sort by memory, `P` by CPU, `1` to show each CPU core, `k` to kill, `q` to quit. The **load average** (three numbers: 1, 5 and 15 minutes) is the average number of processes running or waiting for CPU or uninterruptible I/O. As a rule of thumb, a load persistently above the number of CPU cores means the machine is saturated.
- `htop` is a friendlier `top` with colours, a process tree (F5), mouse support and filtering (F4). It is usually not installed by default (`apt install htop`).
- `/proc/<pid>/` is the kernel's live view of a process: `cmdline`, `environ`, `status`, and `fd/` (open file descriptors). `lsof -p <pid>` and `ss -ltnp` (which process listens on which port) are built on the same data.

### Signals

A **signal** is a small message the kernel delivers to a process. A process can define a **handler** for most signals (for example "reload config on `SIGHUP`"), ignore them, or let the default action happen. Two signals cannot be caught or ignored: `SIGKILL` and `SIGSTOP`.

| Signal | Number | Typical meaning |
| --- | --- | --- |
| `SIGHUP` | 1 | Terminal closed; many daemons treat it as "reload your config" |
| `SIGINT` | 2 | Interrupt, what Ctrl+C sends |
| `SIGQUIT` | 3 | Quit and dump core, Ctrl+\ |
| `SIGKILL` | 9 | Immediate kill by the kernel; no cleanup possible |
| `SIGTERM` | 15 | Polite request to terminate (default of `kill`); allows graceful shutdown |
| `SIGSTOP` / `SIGCONT` | 19 / 18 (x86) | Pause and resume (numbers vary by architecture) |
| `SIGUSR1` / `SIGUSR2` | 10 / 12 (x86) | Application-defined, for example "reopen log files" |

`kill <pid>` sends `SIGTERM` by default, despite the name. `kill -9 <pid>` or `kill -KILL <pid>` sends `SIGKILL`. `kill -HUP <pid>` asks a daemon to reload. `pkill -f "python app.py"` and `killall nginx` match by name. The correct escalation is: `SIGTERM` first, wait a few seconds, then `SIGKILL` only if needed, because `SIGKILL` skips flushing buffers, releasing locks and removing temp files.

### Priority: nice and renice

The scheduler shares CPU time between runnable processes. The **nice value** is a hint, ranging from -20 (highest priority, least "nice" to others) to 19 (lowest priority). The default is 0. Start a job at low priority with `nice -n 10 ./backup.sh`, change a running one with `renice -n 5 -p <pid>`. Ordinary users can only make processes nicer (raise the value); lowering needs root. For disk I/O priority use `ionice -c3` (idle class). On systemd services, the equivalent unit options are `Nice=` and `IOSchedulingClass=`, and for hard limits, `CPUQuota=` and `MemoryMax=` (cgroups, covered in container topics).

### What systemd is

**systemd** is the **init system** and service manager: PID 1, responsible for booting the machine to a working state and then supervising everything. Its basic building block is the **unit**, a configuration file that describes one resource. Unit types are named by file suffix:

| Unit type | Purpose |
| --- | --- |
| `.service` | A daemon or one-shot command |
| `.timer` | Triggers another unit on a schedule |
| `.socket` | Listens on a socket and starts a service on demand |
| `.target` | A named group of units, a synchronisation point (like the old "runlevels"): `multi-user.target`, `graphical.target` |
| `.mount`, `.path`, `.slice` | Filesystem mounts, file-change triggers, cgroup resource groups |

Unit files live in `/usr/lib/systemd/system/` (installed by packages, do not edit), `/etc/systemd/system/` (yours; takes precedence), and `/run/systemd/system/` (transient). Per-user units live in `~/.config/systemd/user/` and are managed with `systemctl --user`.

```mermaid
flowchart TD
    K["Kernel"] --> S["systemd, PID 1"]
    S --> T["multi-user.target"]
    T --> A["sshd.service"]
    T --> B["nginx.service"]
    T --> C["myapp.service"]
    C --> P["app process<br/>child of systemd"]
    S --> J["systemd-journald"]
    P -. "stdout and stderr" .-> J
```

### systemctl: the control tool

| Command | Effect |
| --- | --- |
| `systemctl status nginx` | State, PID, recent log lines, cgroup tree |
| `systemctl start / stop / restart nginx` | Immediate action, does not survive reboot by itself |
| `systemctl reload nginx` | Ask the service to re-read config without dropping connections (needs `ExecReload=`) |
| `systemctl enable nginx` | Start at boot (creates a symlink under a target's `.wants/` directory) |
| `systemctl enable --now nginx` | Enable and start in one step |
| `systemctl disable nginx` | Do not start at boot |
| `systemctl is-active / is-enabled nginx` | Scriptable one-word answers |
| `systemctl list-units --failed` | What is broken right now |
| `systemctl daemon-reload` | Re-read unit files after you edit them |
| `systemctl cat nginx` | Show the effective unit file including drop-ins |
| `systemctl edit nginx` | Create a **drop-in override** in `/etc/systemd/system/nginx.service.d/override.conf` without touching the original |
| `systemctl mask nginx` | Make it impossible to start (links it to `/dev/null`) |

`start` and `enable` are independent: **start** is now, **enable** is at boot. Forgetting one of them is the classic beginner confusion.

### Anatomy of a service unit

A unit file is an INI-style text file with three common sections.

- `[Unit]` describes the unit and its relationships: `Description=`, `After=` and `Before=` (ordering only), `Requires=` and `Wants=` (dependencies; `Wants=` is softer).
- `[Service]` says how to run it: `ExecStart=` (absolute path required), `User=`, `WorkingDirectory=`, `Environment=` and `EnvironmentFile=`, `Restart=`, and `Type=`.
- `[Install]` says what `enable` does: `WantedBy=multi-user.target` means "start when the system reaches normal multi-user operation".

Key `Type=` values: `simple` (default; the process started by `ExecStart` is the service), `exec` (like simple but systemd waits for the `exec` to succeed), `forking` (legacy daemons that fork into the background and write a PID file), `oneshot` (runs to completion, used for scripts and timer targets), and `notify` (the program tells systemd when it is ready through `sd_notify`).

`Restart=` controls supervision: `no`, `on-failure` (non-zero exit, signal, timeout), `always`. `RestartSec=` adds a delay. `StartLimitIntervalSec=` and `StartLimitBurst=` in `[Unit]` stop endless crash loops, after which the unit enters a `failed` state.

`systemctl stop` sends `SIGTERM` to the main process and, after `TimeoutStopSec=` (default 90 seconds, set by `DefaultTimeoutStopSec=`), sends `SIGKILL`. So your app should handle `SIGTERM` for graceful shutdown.

Many hardening options are available for free: `NoNewPrivileges=yes`, `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp=yes`, `DynamicUser=yes`. Run `systemd-analyze security myapp.service` to get an exposure score.

### journald and journalctl

**journald** (`systemd-journald`) collects stdout and stderr of services, syslog messages and kernel messages into a structured, indexed binary **journal**. You read it with `journalctl`:

- `journalctl -u myapp` shows logs for one unit; `-f` follows (like `tail -f`); `-n 50` the last 50 lines.
- `journalctl -u myapp --since "1 hour ago"` or `--since today --until "2026-12-08 12:00"` filters by time.
- `-p err` shows priority error and worse; `-k` kernel messages; `-b` current boot (`-b -1` previous boot, if persistent).
- `-o json-pretty` and `-o cat` change the output format; `--no-pager` helps in scripts.
- `journalctl --disk-usage` and `journalctl --vacuum-time=14d` manage size.

By default, many distros store the journal only in memory (`/run/log/journal`) unless `/var/log/journal` exists or `Storage=persistent` is set in `/etc/systemd/journald.conf`. Without persistence, logs vanish on reboot, which hurts post-mortems.

### Timers versus cron

**cron** runs commands from a `crontab` at times described by five fields (`minute hour day-of-month month day-of-week`). A **systemd timer** is a pair of units: `backup.timer` (the schedule) activates `backup.service` (the work). Differences:

| Aspect | cron | systemd timer |
| --- | --- | --- |
| Logging | Mail or manual redirects | Automatic, in the journal, per unit |
| Missed runs (machine off) | Skipped (unless anacron) | `Persistent=true` runs once at next boot |
| Overlap protection | None, you add `flock` | A service is not started again while still running |
| Resource limits, sandboxing | None | All service options apply |
| Random jitter | Hand-made `sleep` | `RandomizedDelaySec=` |
| Dependencies and ordering | None | Full `After=` / `Requires=` |
| Simplicity | One line | Two files |
| Calendar syntax | `0 3 * * *` | `OnCalendar=*-*-* 03:00:00` |

Timers can be **calendar-based** (`OnCalendar=`) or **monotonic** (`OnBootSec=`, `OnUnitActiveSec=`, relative to boot or the last run). Test expressions with `systemd-analyze calendar "Mon..Fri 09:00"`. Cron is still fine for quick personal jobs and is everywhere, including containers and macOS. Timers win for production server jobs.

## Example

### Example 1: find, inspect and stop a process safely

```bash
sleep 300 &                          # start a throwaway background job
echo "PID is $!"                     # $! holds the PID of the last background job

ps -o pid,ppid,stat,ni,cmd -p $!     # columns: PID, parent, state, nice value, command
renice -n 10 -p $!                   # lower its priority (higher nice number)
ps -o pid,ni -p $!                   # confirm the nice value changed

kill -TERM $!                        # polite request, the default signal
sleep 1
ps -p $! || echo "process is gone"   # ps exits non-zero when no such PID exists
```

Expected output (PIDs will differ):

```text
PID is 48213
    PID    PPID STAT  NI CMD
  48213   48190 S      0 sleep 300
48213 (process ID) old priority 0, new priority 10
    PID  NI
  48213  10
    PID TTY          TIME CMD
process is gone
[1]+  Terminated              sleep 300
```

To find a process you did not start yourself, combine `pgrep` and `ss`:

```bash
pgrep -a sshd                        # PID and full command line of every sshd
sudo ss -ltnp | grep ':22 '          # which PID owns the listening socket on port 22
```

### Example 2: write, install and supervise a service

Create a tiny app that handles `SIGTERM`, then run it as a systemd service that restarts on failure.

```bash
sudo mkdir -p /opt/hello
sudo tee /opt/hello/hello.sh >/dev/null <<'EOF'
#!/usr/bin/env bash
# prints a line every 5 seconds; exits cleanly on SIGTERM
trap 'echo "caught SIGTERM, shutting down"; exit 0' TERM
echo "hello started, PORT=${PORT:-unset}"
while true; do
  echo "tick $(date +%T)"
  sleep 5 &
  wait $!                          # wait lets the trap run immediately
done
EOF
sudo chmod +x /opt/hello/hello.sh
sudo useradd --system --no-create-home --shell /usr/sbin/nologin hello   # unprivileged account
```

```ini
# /etc/systemd/system/hello.service
[Unit]
Description=Hello demo service
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=hello
Environment=PORT=8080
ExecStart=/opt/hello/hello.sh
Restart=on-failure
RestartSec=3
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
```

Save the unit with `sudo tee /etc/systemd/system/hello.service` or an editor, then:

```bash
sudo systemctl daemon-reload         # pick up the new unit file
sudo systemctl enable --now hello    # start now and at every boot
systemctl status hello --no-pager
sudo kill -9 $(systemctl show -p MainPID --value hello)   # simulate a crash
sleep 4
systemctl status hello --no-pager | head -4               # systemd restarted it
journalctl -u hello -n 6 --no-pager
```

Expected output (abridged, times and PIDs differ):

```text
Created symlink /etc/systemd/system/multi-user.target.wants/hello.service -> /etc/systemd/system/hello.service.
● hello.service - Hello demo service
     Loaded: loaded (/etc/systemd/system/hello.service; enabled; preset: enabled)
     Active: active (running) since Tue 2026-12-08 10:02:11 UTC; 20ms ago
   Main PID: 51022 (hello.sh)
...
● hello.service - Hello demo service
     Active: active (running) since Tue 2026-12-08 10:02:20 UTC; 1s ago
...
Dec 08 10:02:11 host hello.sh[51022]: hello started, PORT=8080
Dec 08 10:02:16 host hello.sh[51022]: tick 10:02:16
Dec 08 10:02:17 host systemd[1]: hello.service: Main process exited, code=killed, status=9/KILL
Dec 08 10:02:20 host systemd[1]: hello.service: Scheduled restart job, restart counter is at 1.
Dec 08 10:02:20 host hello.sh[51140]: hello started, PORT=8080
```

A clean `sudo systemctl stop hello` logs `caught SIGTERM, shutting down` and does not restart, because exit code 0 and an explicit stop never count as a failure.

```mermaid
stateDiagram-v2
    [*] --> inactive
    inactive --> activating: "start"
    activating --> active: "ready"
    active --> deactivating: "stop"
    deactivating --> inactive: "exited"
    active --> failed: "crash, Restart=no"
    active --> activating: "crash, Restart=on-failure"
    failed --> activating: "start or restart"
```

### Example 3: a systemd timer that replaces a cron job

Goal: run a cleanup script every day at 03:15, with up to 10 minutes of random delay, and catch up if the machine was off.

```ini
# /etc/systemd/system/cleanup.service
[Unit]
Description=Delete temp files older than 7 days

[Service]
Type=oneshot
ExecStart=/usr/bin/find /var/tmp/myapp -type f -mtime +7 -delete
Nice=15
IOSchedulingClass=idle
```

```ini
# /etc/systemd/system/cleanup.timer
[Unit]
Description=Run cleanup daily

[Timer]
OnCalendar=*-*-* 03:15:00
RandomizedDelaySec=10min
Persistent=true                  # run once at boot if a run was missed while powered off

[Install]
WantedBy=timers.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now cleanup.timer     # enable the TIMER, not the service
systemd-analyze calendar "*-*-* 03:15:00"     # validate syntax and see the next trigger
systemctl list-timers cleanup.timer           # NEXT and LAST columns
sudo systemctl start cleanup.service          # run the job once, right now, to test it
journalctl -u cleanup.service -n 5 --no-pager
```

Expected output (abridged):

```text
  Original form: *-*-* 03:15:00
Normalized form: *-*-* 03:15:00
    Next elapse: Wed 2026-12-09 03:15:00 UTC
       (in UTC): Wed 2026-12-09 03:15:00 UTC
       From now: 17h left

NEXT                        LEFT     LAST PASSED UNIT          ACTIVATES
Wed 2026-12-09 03:21:47 UTC 17h left n/a  n/a    cleanup.timer cleanup.service
```

The `NEXT` time is a few minutes after 03:15 because of `RandomizedDelaySec`. The equivalent cron line would be `15 3 * * * find /var/tmp/myapp ...`, without logging, jitter or catch-up.

## Pitfalls

- **Editing a unit file and forgetting `systemctl daemon-reload`.** systemd keeps the parsed unit in memory, so it keeps running the old definition and prints a warning. Always reload after any edit, then `restart`.
- **Confusing `enable` with `start`.** `enable` only wires the unit into boot; `start` runs it now. Use `enable --now` for both. For timers, enable the `.timer` and not the `.service`.
- **Reaching for `kill -9` first.** `SIGKILL` leaves lock files, half-written data and orphaned child processes. Send `SIGTERM`, wait, then escalate. Also make your own apps handle `SIGTERM`.
- **Relative paths and shell syntax in `ExecStart=`.** systemd does not use a shell: the executable must be an absolute path, and pipes, `&&`, `$VAR` and `~` do not work as in Bash. Wrap in `ExecStart=/bin/bash -c '...'` when needed, or write a script.
- **Running services as root and with default sandboxing.** Set `User=` and add `NoNewPrivileges=`, `ProtectSystem=` and friends. Check with `systemd-analyze security`.
- **Not persisting the journal.** If `/var/log/journal` does not exist on your distro, logs are lost at reboot. Create the directory (`sudo mkdir -p /var/log/journal`) or set `Storage=persistent`, then `systemctl restart systemd-journald`.
- **Zombies and PID 1 in containers.** A container whose PID 1 does not reap children collects zombies, and a PID 1 that ignores `SIGTERM` makes `docker stop` wait 10 seconds before `SIGKILL`. Use `docker run --init` or a tiny init such as `tini`, and write entrypoints that forward signals (`exec myapp` at the end of a shell script).
- **Cron job environment surprises.** Cron runs with a minimal `PATH` and no login environment, so a script that works in your terminal can fail there. Use absolute paths, or move to a timer where the environment is explicit.

> **Note:** A process in state `D` (uninterruptible sleep) ignores even `SIGKILL` until its I/O completes. If many processes pile up in `D` and load average is high while CPU is idle, the cause is storage or an NFS mount, not the processes themselves.

## Revision questions

<details>
<summary>What is the difference between SIGTERM and SIGKILL, and which should you send first?</summary>

`SIGTERM` (15) can be caught by the process, so it can flush data, close connections and exit gracefully; it is the default for `kill`. `SIGKILL` (9) cannot be caught or ignored and the kernel ends the process immediately with no cleanup. Send `SIGTERM` first, wait, and only use `SIGKILL` if the process does not exit.

</details>

<details>
<summary>What is a zombie process, and how do you get rid of it?</summary>

A zombie is a process that has finished but whose parent has not yet collected its exit status with `wait()`, so its entry stays in the process table (state `Z`). You cannot kill it, since it is already dead. Fix the parent so it reaps children, or terminate the parent so PID 1 adopts and reaps the zombie.

</details>

<details>
<summary>What does `systemctl enable --now myapp` do, and how is it different from `systemctl start myapp`?</summary>

`enable` creates the symlink that makes the service start at boot (from `WantedBy=` in `[Install]`), and `--now` also starts it immediately. `start` only runs it for the current boot. After a reboot a service that was only started will not come back.

</details>

<details>
<summary>You edited /etc/systemd/system/myapp.service but the old behaviour persists. Why?</summary>

systemd caches parsed unit files. You must run `systemctl daemon-reload` to re-read them, then `systemctl restart myapp` so the running process picks up the new definition.

</details>

<details>
<summary>Name three advantages of a systemd timer over a cron job.</summary>

Output is logged automatically in the journal under the service unit; `Persistent=true` runs missed jobs after the machine was off; and the job inherits service features such as sandboxing, resource limits (`Nice=`, `MemoryMax=`), dependencies and no overlapping runs. `RandomizedDelaySec=` also spreads load across many machines.

</details>

<details>
<summary>How do you read only the error-level logs of the service `api` since yesterday?</summary>

`journalctl -u api -p err --since yesterday`. Add `-f` to follow new entries or `-o json-pretty` for structured output.

</details>

## Related

- [[linux-essentials]] for the shell, filesystem and permissions that this topic builds on
- [[bash-scripting]] for writing the scripts your services and timers run
- [[text-processing-cli]] for filtering journal output with grep, awk and jq
- [[docker-basics]] for how PID 1 and signals behave inside containers
- [[monitoring-alerting]] for alerting on failed units and resource saturation
