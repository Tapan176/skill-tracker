---
title: "Linux essentials"
summary: "The Linux skills every DevOps task rests on: the shell, the filesystem layout, users and permissions, processes and signals, package managers, and running services with systemd and journald."
parent: null
order: 10
level: beginner
tags: [devops]
updated: 2026-12-09
sources:
  - https://www.gnu.org/software/coreutils/manual/coreutils.html
  - https://refspecs.linuxfoundation.org/FHS_3.0/fhs/index.html
  - https://www.freedesktop.org/software/systemd/man/latest/systemctl.html
  - https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html
  - https://www.freedesktop.org/software/systemd/man/latest/journalctl.html
  - https://man7.org/linux/man-pages/man7/signal.7.html
  - https://ubuntu.com/server/docs
---

## TL;DR

Almost every server, container and CI runner you will touch runs **Linux**. You drive it through a **shell** (usually Bash), where everything is a file under one directory tree starting at `/`. Each file has an owner, a group and read/write/execute permissions; each running program is a **process** with an ID you can inspect and signal; software comes from a **package manager** (`apt`, `dnf`); and long-running services are started, restarted and logged by **systemd**. Learn these five areas and most DevOps tooling stops feeling like magic.

## Explained simply

### The problem, before any jargon

Almost every server, container and CI runner you will deploy to runs **Linux**, and usually there is no desktop: no windows, no mouse, no file explorer. You get a text prompt over SSH and have to answer practical questions by typing: where is the config file, why does my script say "Permission denied", is the app still running, why did it stop, how do I install a tool, how do I make the app start again after a reboot?

This topic is the small set of ideas behind those answers: the **shell** you type into, the **filesystem** layout, **users and permissions**, **processes and signals**, **package managers**, and **systemd** for services. Once these click, most DevOps tooling (Docker, CI pipelines, Kubernetes) looks like automation of things you already understand.

### The picture to keep in your head

Think of the server as an office building.

- The **kernel** is building management: it controls power, rooms, memory and who may enter. A **distribution** (Ubuntu, Debian, Fedora, Alpine) is a particular building company's package: the same management, plus its own furniture and supply chain.
- The **shell** (usually Bash) is the front desk where you type requests. A command looks like `program [options] [arguments]`, for example `ls -l /etc`.
- The **filesystem** is one giant filing cabinet with a single top drawer, `/` (the **root directory**). Config lives in `/etc`, logs in `/var/log`, personal files in `/home/<user>` (shorthand `~`). Extra disks are attached inside this tree (**mounted**) instead of getting drive letters. A path starting with `/` is **absolute**; anything else is **relative** to where you are now (`pwd` shows that).
- Every folder and file has a label: which **user** owns it, which **group** (team) it belongs to, and what the owner, the group and everyone else may do. **root** is the building manager with a master key; `sudo` lets you borrow that key for one command.
- Each worker in the building is a **process** with a badge number, its **PID**. You can tap a worker on the shoulder with a **signal**: `SIGTERM` means "please finish up and leave", `SIGKILL` means security removes them on the spot. When a worker leaves they hand in a number, the **exit code**: `0` means success, anything else means failure.
- **systemd** is the receptionist (always PID 1, the first process) who knows which workers must always be present. If one collapses, it calls a replacement and writes everything in a logbook, **journald**.

### Step by step: "Permission denied" on a script

You write a two-line script `hello.sh` in `~/demo` and run `./hello.sh`. Bash answers `Permission denied`.

1. **Look at the label.** `ls -l hello.sh` shows something like `-rw-r--r--`. The first character is the type (`-` file, `d` directory). Then three groups of three: owner, group, others. `r` read, `w` write, `x` execute, `-` not allowed.
2. **Read it.** Owner `rw-`, group `r--`, others `r--`. Nobody has `x`, so nobody may run it. New files start like this because of the **umask** `022`, which gives new files `644` and new directories `755`.
3. **Decide what you want.** Owner may read, write, run. Group may read and run. Others get nothing.
4. **Convert to octal.** Each permission has a value: r = 4, w = 2, x = 1. Add them per group:

| Who | Wanted | Sum | Digit |
| --- | --- | --- | --- |
| Owner | rwx | 4 + 2 + 1 | 7 |
| Group | r-x | 4 + 0 + 1 | 5 |
| Others | --- | 0 | 0 |

5. **Apply it.** `chmod 750 hello.sh`. `ls -l` now shows `-rwxr-x---`.
6. **Run again.** `./hello.sh` prints `running as` followed by your username.

The tempting shortcut, `chmod 777`, would also work, and would let every user and every process on the machine rewrite your script. Grant only what is needed. For directories, `x` means "may enter" and `r` means "may list the names inside". Secrets such as SSH keys get `600` (owner read and write only).

### Step by step: a pipeline that counts visitors

Each program has three **standard streams**: **stdin** (input), **stdout** (normal output) and **stderr** (errors). A **pipe** `|` connects one program's stdout to the next one's stdin. Given an access log with lines `10.0.0.5 GET /`, `10.0.0.7 GET /api`, `10.0.0.5 GET /login`, `10.0.0.5 GET /`:

```bash
cut -d' ' -f1 logs/access.log | sort | uniq -c | sort -rn | head -3
```

1. `cut -d' ' -f1` keeps the first space-separated field: `10.0.0.5`, `10.0.0.7`, `10.0.0.5`, `10.0.0.5`.
2. `sort` groups equal lines: three `10.0.0.5`, then `10.0.0.7`.
3. `uniq -c` counts adjacent duplicates: `3 10.0.0.5`, `1 10.0.0.7`. It only merges neighbours, which is why the first `sort` is needed.
4. `sort -rn` orders by number, largest first. `head -3` keeps the top three.

Related redirections: `>` writes stdout to a file (overwriting), `>>` appends, `2>` sends errors to a file, `2>&1` merges errors into normal output.

### Keeping an app running with systemd

A **service** (or **daemon**) is a program that runs in the background, like a web server. You describe it in a **unit file** such as `/etc/systemd/system/webdemo.service`: which user runs it, which command starts it, and `Restart=on-failure`. Then:

- `sudo systemctl daemon-reload` makes systemd re-read unit files after you edit them.
- `start` runs it now; `enable` makes it start at boot; `enable --now` does both. Forgetting `enable` means the app is gone after the next reboot.
- `systemctl status webdemo` shows whether it is active and its PID. `journalctl -u webdemo` shows its logs.

In this topic's example, killing the app with `kill -9` (SIGKILL) makes systemd log `status=9/KILL`, then start it again two seconds later (`RestartSec=2`). That is the same pattern real backends use.

### Installing software

A **package manager** fetches software from trusted online **repositories**, installs its dependencies, and tracks what is installed. Debian and Ubuntu use `apt` (`sudo apt update`, then `sudo apt install nginx`), Fedora and RHEL use `dnf`, Alpine uses `apk`. Always refresh the index (`apt update`) before installing.

### How you will use this

- Reading a Dockerfile or CI log: `apt install`, `chmod +x`, `cd`, `>` and `|` everywhere.
- "Permission denied": `ls -l` and `id`, then the smallest `chown` or `chmod` that works.
- "Is it running?": `systemctl status`, `ps aux | grep name`, `journalctl -u name`.
- Server misbehaving: `df -h` (full disk?), `free -h` (memory), `top` (CPU).
- Stopping something: `kill` (SIGTERM) first, wait, `kill -9` only as a last resort.
- Scripts and CI: check `echo $?`; any non-zero exit code fails the job.

## Core idea

### Kernel, distribution and shell

The **kernel** is the core program that talks to hardware, schedules processes and manages memory. "Linux" strictly means this kernel. A **distribution** (distro) bundles the kernel with tools, a package manager and defaults: Ubuntu and Debian use `.deb` packages and `apt`; Fedora, RHEL, Rocky and AlmaLinux use `.rpm` packages and `dnf`; Alpine (popular in containers) uses `apk`.

The **shell** is the program that reads the commands you type and runs them. **Bash** is the default on most distros; `sh` (often `dash` on Debian/Ubuntu) is a smaller, stricter shell used for scripts and many container images. A **terminal** is just the window that shows the shell's text.

A command has the shape `program [options] [arguments]`, for example `ls -l /etc`. Options usually start with `-` (short, combinable: `-la`) or `--` (long: `--all`). Use `man ls` (the **manual page**) or `ls --help` to read about any command.

### The filesystem tree

Linux has a single tree rooted at `/` (the **root directory**). Disks and network shares are **mounted** at some directory inside it, instead of getting drive letters. The **Filesystem Hierarchy Standard** (FHS) describes where things live:

| Path | What lives there |
| --- | --- |
| `/etc` | System-wide configuration files (text) |
| `/var` | Variable data: logs (`/var/log`), caches, databases |
| `/home/<user>` | Users' personal files; `~` is shorthand for yours |
| `/root` | Home directory of the `root` (admin) user |
| `/usr/bin`, `/usr/local/bin` | Installed programs; `local` is for things you add by hand |
| `/tmp` | Temporary files, often cleared on reboot |
| `/proc`, `/sys` | Virtual files generated by the kernel describing processes and hardware |
| `/dev` | Device files such as disks (`/dev/sda`) and `/dev/null` |

A **path** is **absolute** if it starts with `/` (`/etc/hosts`) and **relative** otherwise (`logs/app.log`, resolved from your **current working directory**, shown by `pwd`). `.` means "this directory" and `..` means "the parent".

The phrase "everything is a file" means many things that are not documents, such as devices, process info and pipes, are exposed as file-like objects that you can read and write with the same tools.

### Users, groups and permissions

Every process runs as a **user** and belongs to one or more **groups**. The superuser **root** (user ID 0) can do anything. Normal admins use **sudo** to run a single command as root, which is safer and leaves an audit trail.

Every file has an owner, a group and three permission sets. `ls -l` shows them:

```text
-rwxr-x--- 1 deploy www-data 2048 Dec  6 10:00 deploy.sh
```

Reading the first column: the first character is the type (`-` file, `d` directory, `l` symlink), then three triplets for **u**ser (owner), **g**roup and **o**thers. `r` is read, `w` write, `x` execute. For directories, `x` means "may enter/traverse" and `r` means "may list names".

Permissions are often written in **octal**: r=4, w=2, x=1, summed per triplet.

| Octal | Symbolic | Typical use |
| --- | --- | --- |
| 755 | `rwxr-xr-x` | Programs and directories others may enter |
| 644 | `rw-r--r--` | Normal readable files |
| 600 | `rw-------` | Secrets such as SSH private keys |
| 700 | `rwx------` | Private directories like `~/.ssh` |

`chmod` changes permissions, `chown` changes owner and group. The **umask** decides default permissions for new files (commonly `022`, giving 644 files and 755 directories).

### Processes and signals

A **process** is a running instance of a program, identified by a **PID** (process ID). Each has a parent (PPID); PID 1 is the first process started by the kernel, usually systemd on servers (inside a container it is your app, which matters for signal handling).

Useful tools: `ps aux` (snapshot of all processes), `top` or `htop` (live view), `pgrep name` (find PIDs), `free -h` (memory), `df -h` (disk space), `du -sh dir` (size of a directory).

A **signal** is a small message the kernel delivers to a process:

| Signal | Number | Meaning |
| --- | --- | --- |
| `SIGTERM` | 15 | "Please stop": the process can clean up. Default for `kill`. |
| `SIGKILL` | 9 | Immediate stop, cannot be caught. Last resort. |
| `SIGINT` | 2 | What Ctrl+C sends. |
| `SIGHUP` | 1 | Terminal closed; many daemons treat it as "reload config". |

Every process ends with an **exit code**: `0` means success, anything else means failure. `echo $?` shows the last one. CI systems, scripts and orchestrators all rely on this convention.

### Streams, redirection and pipes

Each process starts with three **standard streams**: **stdin** (0, input), **stdout** (1, normal output) and **stderr** (2, errors). You can redirect them: `>` writes stdout to a file (overwrites), `>>` appends, `2>` redirects stderr, `2>&1` sends stderr to wherever stdout goes, and `<` feeds a file to stdin. A **pipe** `|` connects one command's stdout to the next command's stdin, which is how small tools (`grep`, `sort`, `uniq`, `wc`, `awk`) combine into powerful one-liners.

### Packages

A **package manager** downloads software from **repositories** (trusted online package collections), resolves dependencies, and tracks what is installed so it can be upgraded or removed cleanly.

| Task | Debian/Ubuntu | Fedora/RHEL | Alpine |
| --- | --- | --- | --- |
| Refresh index | `apt update` | `dnf makecache` | `apk update` |
| Install | `apt install nginx` | `dnf install nginx` | `apk add nginx` |
| Upgrade all | `apt upgrade` | `dnf upgrade` | `apk upgrade` |
| Remove | `apt remove nginx` | `dnf remove nginx` | `apk del nginx` |
| Search | `apt search nginx` | `dnf search nginx` | `apk search nginx` |

### Services with systemd

A **daemon** or **service** is a program that runs in the background, such as a web server. On nearly all mainstream distros, **systemd** is PID 1 and manages services described by **unit files** (for example `/etc/systemd/system/myapp.service`). `systemctl` controls them; **journald** collects their logs, which you read with `journalctl`.

```mermaid
stateDiagram-v2
  [*] --> inactive
  inactive --> activating: systemctl start
  activating --> active: process running
  activating --> failed: exits with error
  active --> deactivating: systemctl stop
  deactivating --> inactive
  active --> failed: crash
  failed --> activating: Restart=on-failure
  failed --> inactive: systemctl reset-failed
```

`enable` and `start` are different: **start** runs the service now; **enable** makes it start at boot. `systemctl enable --now myapp` does both.

```mermaid
flowchart LR
  K[Kernel] --> S["systemd (PID 1)"]
  S --> N[nginx.service]
  S --> A[myapp.service]
  S --> J[systemd-journald]
  N -->|stdout and stderr| J
  A -->|stdout and stderr| J
  J --> Q["journalctl -u myapp"]
```

## Example

### 1. Find your way around and inspect a file

```bash
pwd                         # where am I?
cd /etc && ls -l hosts      # absolute path, then a long listing
cat /etc/os-release | head -3   # which distro is this?
cd ~ && mkdir -p demo/logs  # -p creates parent dirs and does not fail if they exist
echo "hello" > demo/note.txt
ls -la demo                 # -a shows hidden files starting with .
```

Expected output (details vary by machine):

```text
/home/tapan
-rw-r--r-- 1 root root 221 Dec  6 09:12 hosts
PRETTY_NAME="Ubuntu 24.04.1 LTS"
NAME="Ubuntu"
VERSION_ID="24.04"
total 16
drwxr-xr-x  3 tapan tapan 4096 Dec  6 10:00 .
drwxr-x--- 12 tapan tapan 4096 Dec  6 10:00 ..
drwxr-xr-x  2 tapan tapan 4096 Dec  6 10:00 logs
-rw-r--r--  1 tapan tapan    6 Dec  6 10:00 note.txt
```

Notice the new file got `644` and the directory `755`: that is the default umask of `022` at work.

### 2. Permissions and a quick log analysis pipeline

```bash
cd ~/demo
printf '#!/bin/sh\necho "running as $(whoami)"\n' > hello.sh
./hello.sh                  # fails: no execute bit yet
chmod 750 hello.sh          # owner rwx, group r-x, others nothing
./hello.sh

# Fake an access log, then find the top client IPs
printf '10.0.0.5 GET /\n10.0.0.7 GET /api\n10.0.0.5 GET /login\n10.0.0.5 GET /\n' > logs/access.log
cut -d' ' -f1 logs/access.log | sort | uniq -c | sort -rn | head -3
# cut: take field 1 split on spaces; uniq -c counts adjacent duplicates (hence sort first)
```

Expected output:

```text
bash: ./hello.sh: Permission denied
running as tapan
      3 10.0.0.5
      1 10.0.0.7
```

### 3. Run a real app as a systemd service

Install a tiny web server, write a unit file, and let systemd keep it alive. Run on an Ubuntu or Debian VM (systemd is not normally running inside Docker containers).

```bash
sudo apt update && sudo apt install -y python3
sudo useradd --system --no-create-home --shell /usr/sbin/nologin webdemo  # dedicated, non-login user
sudo mkdir -p /srv/webdemo && echo "<h1>hi</h1>" | sudo tee /srv/webdemo/index.html
sudo chown -R webdemo:webdemo /srv/webdemo

sudo tee /etc/systemd/system/webdemo.service > /dev/null <<'EOF'
[Unit]
Description=Demo static web server
After=network-online.target
Wants=network-online.target

[Service]
User=webdemo
WorkingDirectory=/srv/webdemo
ExecStart=/usr/bin/python3 -m http.server 8080
Restart=on-failure
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload            # re-read unit files after editing them
sudo systemctl enable --now webdemo     # start now AND at boot
systemctl status webdemo --no-pager | head -4
curl -s localhost:8080
sudo kill -9 "$(systemctl show -p MainPID --value webdemo)"   # simulate a crash
sleep 3; systemctl is-active webdemo     # systemd restarted it
journalctl -u webdemo -n 3 --no-pager    # last 3 log lines of this unit
```

Expected output (trimmed):

```text
● webdemo.service - Demo static web server
     Loaded: loaded (/etc/systemd/system/webdemo.service; enabled; preset: enabled)
     Active: active (running) since Sun 2026-12-06 10:05:11 UTC; 1s ago
   Main PID: 4242 (python3)
<h1>hi</h1>
active
Dec 06 10:05:20 vm systemd[1]: webdemo.service: Main process exited, code=killed, status=9/KILL
Dec 06 10:05:20 vm systemd[1]: webdemo.service: Failed with result 'signal'.
Dec 06 10:05:22 vm systemd[1]: Started webdemo.service - Demo static web server.
```

This is the same pattern used for real backends: a non-root user, a restart policy, and logs in the journal instead of a hand-made log file.

## Pitfalls

- **Running everything as root.** One typo (`rm -rf / tmp/x` with a stray space) or a compromised app then owns the whole machine. Use a normal user, `sudo` for single commands, and dedicated system users for services.
- **`chmod 777` to "fix" a permission error.** It makes the file writable by every user and process. Find out which user needs access (`ls -l`, `id`) and grant only that with `chown` or a group.
- **Forgetting `systemctl daemon-reload`** after editing a unit file. systemd keeps using the old definition and warns that the unit file changed on disk.
- **Confusing `start` with `enable`.** A service that was only started will be gone after the next reboot. Use `enable --now`.
- **Reaching for `kill -9` first.** SIGKILL gives the program no chance to flush data or close connections. Send SIGTERM, wait, and only then SIGKILL.
- **Filling the disk with logs.** A full disk makes databases and package installs fail in odd ways. Check with `df -h`, find big directories with `du -sh /var/log/*`, and rely on journald limits or `logrotate`.
- **Running `apt upgrade` without `apt update`.** The package index is stale, so you install old versions or get "not found". Always refresh first, and in Dockerfiles do both in the same `RUN`.

> **Note:** Exit codes are the contract between Linux programs. `0` is success, anything else is failure, and every script, CI job, health check and orchestrator decides what to do next based on that number.

## Revision questions

<details>
<summary>What is the difference between a kernel and a distribution?</summary>

The kernel is the core program that manages hardware, memory and processes. A distribution packages that kernel with user-space tools, a package manager, default configuration and a release cycle, for example Ubuntu (apt) or Fedora (dnf).

</details>

<details>
<summary>A file shows `-rw-r-----` and is owned by `app:app`. Who can read it, and what octal mode is it?</summary>

The owner `app` can read and write, members of group `app` can read, everyone else has no access. The mode is `640` (6 = 4+2, 4, 0).

</details>

<details>
<summary>Why should you send SIGTERM before SIGKILL?</summary>

SIGTERM can be caught, so the program can finish in-flight requests, flush buffers and release locks before exiting. SIGKILL cannot be caught, so the process dies instantly and may leave corrupted or half-written data.

</details>

<details>
<summary>What would happen if you edited a unit file and ran only `systemctl restart myapp`?</summary>

systemd would restart the service using the old, cached unit definition and print a warning that the file changed on disk. You must run `systemctl daemon-reload` first so the new settings take effect.

</details>

<details>
<summary>What does `2>&1` do in `make build > build.log 2>&1`?</summary>

It redirects stderr (stream 2) to the same place stdout (stream 1) currently points, which is `build.log`. Order matters: written as `2>&1 > build.log`, stderr would still go to the terminal.

</details>

<details>
<summary>Practical: show the 5 largest entries under `/var/log`, sorted by size.</summary>

```bash
sudo du -sh /var/log/* 2>/dev/null | sort -rh | head -5
```

`du -sh` prints human-readable sizes, `sort -rh` sorts human-readable numbers in reverse, and `2>/dev/null` hides permission errors.

</details>

## Related

- [[bash-scripting]]
- [[networking-basics]]
- [[docker-basics]]
- [[logging-stack]]
- [[security-devsecops]]
