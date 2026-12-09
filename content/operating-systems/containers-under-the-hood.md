---
title: "Containers under the hood: namespaces and cgroups"
summary: "A container is a normal Linux process with a restricted view (namespaces), limited resources (cgroups v2), layered files (overlayfs) and reduced privileges (capabilities, seccomp). Compare with VMs, hypervisors, gVisor and Firecracker."
parent: null
order: 80
level: advanced
tags: [os, containers, linux, namespaces, cgroups]
updated: 2026-12-09
sources:
  - https://man7.org/linux/man-pages/man7/namespaces.7.html
  - https://docs.kernel.org/admin-guide/cgroup-v2.html
  - https://man7.org/linux/man-pages/man7/capabilities.7.html
  - https://docs.docker.com/engine/security/seccomp/
  - https://docs.kernel.org/filesystems/overlayfs.html
  - https://github.com/opencontainers/runtime-spec
---

## TL;DR

There is no "container" object in the Linux kernel. A container is an ordinary process (tree) that the kernel has put in a set of **namespaces** (what it can see), a **cgroup** (how much it can use), a root file system assembled from image layers with **overlayfs**, and a reduced set of privileges via **capabilities**, **seccomp** and LSMs like AppArmor or SELinux. Containers share the host kernel, so they start in milliseconds but isolate less strongly than **virtual machines**, which run their own kernel on virtualised hardware.

## Explained simply

### The problem, before any jargon

You build an app on your laptop and it works. On the server it breaks because a library is a different version, or another program already uses the same port. Worse, if you run ten apps on one server, a bug in one can eat all the memory and take down the other nine.

One fix is a **virtual machine (VM)**: a full pretend computer with its own operating system. It works, but each one is heavy: gigabytes of disk, a minute to boot. People wanted something lighter: separate apps on the same machine that feel isolated, start in milliseconds, and cannot hog everything. That is a **container**. The surprising part is that the Linux kernel has no "container" feature. A container is an ordinary process that the kernel has been told to restrict in four ways.

### The picture to keep in your head

An **apartment building**. The building (the host **kernel**, the core of the operating system) is shared by everyone.

- Each apartment gets its own front door and numbering. Tenants only see their own address and neighbours. These are **namespaces**: they control what a process can **see** (its own process list, hostname, network interfaces, mounts, user ids).
- Each apartment has meters limiting electricity and water. These are **cgroups** (control groups): they control how much a process can **use** (CPU, memory, number of processes).
- Each apartment has its own furnishing, assembled from stacked layers of stuff. That is the container's **root file system**, built from image layers merged by **overlayfs**.
- Each tenant gets a key ring that opens only some doors. That is **capabilities** and **seccomp**, which limit what the process is **allowed to do** (for example, which system calls it may make).

A VM is instead a separate house with its own foundation: stronger separation, but heavier and slower to build. Where the picture breaks: tenants in one building share the plumbing, so a flaw in the building (a kernel bug) can affect all of them. That is why containers isolate less strongly than VMs.

### Step by step: what `docker run --memory 256m` really does

Say you run `docker run --memory 256m --cpus 0.5 alpine sh`.

1. The runtime (`containerd`, then a small tool called `runc`) asks the kernel to start a new process with fresh namespaces: its own PID, mount, network, hostname (UTS), IPC and cgroup views, and optionally its own user ids.
2. Inside the PID namespace, `sh` is process number 1. On the host it is some ordinary pid such as 4312. Same process, two numbers.
3. The runtime creates a cgroup and writes two values into it: `memory.max` = 268435456 bytes (256 MiB) and `cpu.max` = `50000 100000`, meaning 50 ms of CPU time in every 100 ms period, which is 0.5 CPU.
4. It mounts an overlay file system: read-only image layers underneath, a thin writable layer on top, then switches the process's root directory to it (`pivot_root`).
5. It drops most capabilities, applies the default seccomp filter, and runs `sh`.

Now the limits bite. If the process allocates more than 256 MiB and the kernel cannot reclaim memory, the **OOM killer** kills a process inside that cgroup. The exit code is 137 (128 plus signal 9, SIGKILL), which Kubernetes reports as `OOMKilled`. With the CPU limit, a busy process gets 50 ms, then is paused for the rest of the 100 ms period.

You can do steps 1 and 2 by hand: `sudo unshare --pid --fork --mount-proc --uts bash` gives you a shell where `ps` shows only a couple of processes and a changed hostname does not affect the host. No Docker involved.

### Layers and why writes are special

An image is a stack of read-only layers. **overlayfs** shows them as one folder: a lower stack merged with a writable **upper** layer. Reading finds the file in the highest layer containing it. Writing to a file from a lower layer first copies it up into the writable layer (**copy-up**). Deleting one leaves a **whiteout** marker. The writable layer disappears with the container, so keep real data in **volumes** (storage that outlives the container).

### Containers versus virtual machines

A VM runs its own guest kernel on virtual hardware, so a kernel bug inside it does not reach the host directly. A container shares the host kernel, so it starts in milliseconds and adds almost no overhead, but a kernel exploit or a risky setting (`--privileged`, mounting the Docker socket) can reach the host. For hostile multi-tenant code, people use VMs, microVMs (Firecracker) or a sandbox like gVisor. On macOS and Windows, Docker runs Linux containers inside a hidden Linux VM, because containers need a Linux kernel.

### How to spot it

- `ps` on the host shows the container's processes as normal entries.
- `ls -l /proc/<pid>/ns` and `lsns` list a process's namespaces.
- Exit code 137 or `OOMKilled`: the memory limit was hit.
- Latency spikes with low average CPU: CPU throttling, visible as `nr_throttled` in `cpu.stat`.
- `nproc` or `free` inside a container showing host numbers: the tool is not reading cgroup files.
- A service that ignores SIGTERM in a container: it is PID 1 and has no default signal handling; use an init process such as `--init`.

## Core idea

### What a container really is

Run `docker run -d nginx` and on the host `ps` shows an `nginx` process like any other. The runtime stack is:

```mermaid
flowchart LR
  CLI["docker / kubectl"] --> D["Engine or kubelet"]
  D --> CD["containerd (high-level runtime)"]
  CD --> R["runc (low-level OCI runtime)"]
  R --> K["Linux kernel: clone with namespaces, cgroups, mount, seccomp, capabilities"]
  K --> P["Container process"]
```

- **OCI (Open Container Initiative)** specs define the image format, the runtime spec (`config.json`) and distribution.
- **runc** reads the runtime spec, calls `clone`/`unshare`, sets up namespaces, cgroups, mounts, drops privileges and `exec`s the entrypoint. Alternatives: **crun** (C, fast), **youki** (Rust), **gVisor `runsc`**, **Kata Containers**.
- **containerd** and **CRI-O** manage images, snapshots and container lifecycle for Docker and Kubernetes.

### Namespaces: what a process can see

A **namespace** wraps a global kernel resource so that processes inside see their own isolated instance. A process belongs to one namespace of each type; created by `clone(CLONE_NEW*)`, `unshare(2)`, or joined with `setns(2)`. Inspect with `ls -l /proc/<pid>/ns`.

| Namespace | Flag | Isolates | Effect in a container |
| --- | --- | --- | --- |
| **PID** | `CLONE_NEWPID` | Process IDs | The entrypoint is PID 1; the container cannot see host processes. Inside, PID 1 must reap zombies and handle signals ([[processes]]) |
| **Mount** | `CLONE_NEWNS` | Mount table | Own root file system (via `pivot_root`), own `/proc`, `/sys`, volumes |
| **Network** | `CLONE_NEWNET` | Interfaces, IPs, routes, iptables, ports | Own `eth0`, loopback; connected to the host via a **veth pair** and a bridge |
| **UTS** | `CLONE_NEWUTS` | Hostname and domain name | Container has its own hostname |
| **IPC** | `CLONE_NEWIPC` | System V IPC, POSIX message queues | Separate shared memory and semaphores ([[ipc]]) |
| **User** | `CLONE_NEWUSER` | UID and GID mappings | Root (UID 0) inside maps to an unprivileged UID outside; basis of **rootless containers** |
| **Cgroup** | `CLONE_NEWCGROUP` | View of the cgroup tree | Container sees its own cgroup as the root |
| **Time** | `CLONE_NEWTIME` (Linux 5.6) | Boot and monotonic clock offsets | Mainly for checkpoint/restore; rarely used by default |

Namespaces provide **isolation of view**, not resource limits and not full security by themselves.

```mermaid
flowchart TB
  subgraph Host["Host kernel, host namespaces"]
    HP["host PID 4312 sees all"]
    subgraph C1["Container A namespaces"]
      A1["PID 1 = host PID 4312"]
    end
    subgraph C2["Container B namespaces"]
      B1["PID 1 = host PID 4399"]
    end
  end
```

### cgroups: how much a process can use

**Control groups (cgroups)** organise processes into a hierarchy and apply resource **accounting** and **limits** through **controllers**. Linux now defaults to **cgroups v2**, the **unified hierarchy** (a single tree at `/sys/fs/cgroup`, mounted as `cgroup2`). Docker, Kubernetes and systemd all support it; v1 (one hierarchy per controller) is legacy though still found on older distributions.

Key v2 controllers and files:

| Controller | What it limits | Main files |
| --- | --- | --- |
| **cpu** | CPU time | `cpu.max` (`quota period`, e.g. `50000 100000` = 0.5 CPU), `cpu.weight` (relative share, 1 to 10000), `cpu.stat` (throttling counters) |
| **memory** | RAM (and swap) | `memory.max` (hard limit, exceeding triggers OOM kill in that cgroup), `memory.high` (throttle and reclaim), `memory.min`/`low` (protection), `memory.swap.max`, `memory.current`, `memory.events` |
| **io** | Block I/O bandwidth and IOPS | `io.max`, `io.weight` |
| **pids** | Number of processes | `pids.max` (stops fork bombs) |
| **cpuset** | Which CPUs and NUMA nodes | `cpuset.cpus`, `cpuset.mems` |
| **hugetlb**, **rdma**, **misc** | Huge pages, RDMA, other scalar resources | |

Rules: a process belongs to exactly one cgroup; v2 enforces the "no internal processes" rule (non-leaf cgroups pass controllers down). The **OOM killer** works per cgroup: if a container exceeds `memory.max` and reclaim fails, a process in it is killed (exit code 137 = 128 + SIGKILL), which Kubernetes reports as `OOMKilled`. Recent kernels also support `memory.oom.group` to kill the whole group.

**CPU throttling gotcha:** with `cpu.max` quota, a multi-threaded container can exhaust its quota early in each 100 ms period and be paused for the rest, causing latency spikes even though average CPU looks low. Kubernetes maps `limits.cpu` to `cpu.max` and `requests.cpu` to `cpu.weight`. Older runtimes (Java before JDK 10, some Node and Go setups) read host CPU counts and over-provision threads; modern JVMs, and Go 1.25 for `GOMAXPROCS`, are container-aware.

### Union file systems and image layers

A container image is a stack of read-only **layers** (tarballs, each a diff from the previous), described by a manifest. **overlayfs** merges a stack of **lower** directories with a writable **upper** directory into one **merged** view:

- Reading a file finds it in the topmost layer that has it.
- Writing a file from a lower layer triggers **copy-up**: the file is copied to the upper layer, then modified.
- Deleting a lower file creates a **whiteout** marker in the upper layer.

```bash
mount -t overlay overlay -o lowerdir=/base,upperdir=/upper,workdir=/work /merged
```

Layers are content-addressed (SHA-256) and shared between images, saving disk and download time. Older storage drivers (AUFS, devicemapper, btrfs, zfs) exist; **overlay2** is the default. The container's writable layer vanishes with the container, so persistent data goes in **volumes** or **bind mounts** (see [[devops/docker-basics]]).

### Reducing privileges

Even with namespaces, UID 0 in a container is powerful. Hardening layers:

- **Capabilities**: root's powers are split into about 40 units (`CAP_NET_ADMIN`, `CAP_SYS_ADMIN`, `CAP_NET_BIND_SERVICE`...). Docker keeps a small default set and drops the rest; `--cap-drop ALL --cap-add NET_BIND_SERVICE` is a common tight profile. `CAP_SYS_ADMIN` is near-root and should be avoided (also `--privileged` disables most protections).
- **seccomp-bpf**: a filter that allows or denies system calls ([[system-calls]]). Docker's default profile blocks a few dozen dangerous calls (for example `mount`, `reboot`, `kexec_load`, `bpf` in some configs). Kubernetes can apply `RuntimeDefault` profiles.
- **LSMs**: **AppArmor** (path-based, Ubuntu/Debian) or **SELinux** (label-based, RHEL/Fedora) constrain file and resource access.
- **no_new_privs**, **read-only root file system**, non-root `USER`, and **user namespaces** (rootless Docker/Podman).
- **Masked and read-only paths**: `/proc/kcore`, `/sys/firmware` and others are hidden.

### Containers versus virtual machines

A **hypervisor** (virtual machine monitor) creates virtual hardware and runs full guest operating systems.

- **Type 1 (bare metal)**: runs directly on hardware: Xen, VMware ESXi, Microsoft Hyper-V, KVM (a Linux kernel module that turns Linux into a type 1 hypervisor with QEMU for device emulation).
- **Type 2 (hosted)**: runs as an application on a host OS: VirtualBox, VMware Workstation, Parallels.
- Hardware support: Intel VT-x/AMD-V, nested paging (EPT/NPT), IOMMU, **virtio** paravirtualised devices for near-native I/O.

| | Container | Virtual machine | MicroVM (Firecracker, Cloud Hypervisor) | User-space kernel sandbox (gVisor) |
| --- | --- | --- | --- | --- |
| Kernel | Shared host kernel | Own guest kernel | Own minimal guest kernel | User-space "Sentry" kernel intercepts syscalls |
| Isolation boundary | Kernel namespaces and filters | Hypervisor and hardware virtualisation | Hypervisor (KVM) | Syscall interception plus host filters |
| Startup | Milliseconds | Seconds to a minute | About 125 ms or less to boot | Milliseconds |
| Overhead | Near zero | Memory for guest OS, some CPU overhead | Low (few MB) | Syscall and I/O overhead |
| Image size | MBs | GBs | Small rootfs | MBs |
| OS variety | Linux (same kernel) | Any | Linux guests mainly | Linux apps |
| Typical use | Microservices, CI | Strong tenancy, legacy, different OS | AWS Lambda and Fargate, multi-tenant serverless | Google Cloud Run (gen1), GKE Sandbox |
| Security | A kernel bug or misconfig can escape | Stronger (smaller attack surface) | Strong plus fast | In between |

Hybrid approaches combine both: **Kata Containers** run each pod in a lightweight VM behind the standard container interface. Containers on macOS and Windows (Docker Desktop) actually run inside a hidden Linux VM (or WSL 2), because the containers need a Linux kernel.

```mermaid
flowchart TB
  subgraph VM["Virtual machines"]
    HW1["Hardware"] --> HV["Hypervisor"]
    HV --> G1["Guest OS + app A"]
    HV --> G2["Guest OS + app B"]
  end
  subgraph CT["Containers"]
    HW2["Hardware"] --> OS["Host OS kernel"]
    OS --> RT["Container runtime"]
    RT --> C1["App A + libs"]
    RT --> C2["App B + libs"]
  end
```

## Example

### 1. Build a "container" by hand with unshare

```bash
# Needs root (or use --user --map-root-user for a user namespace)
$ sudo unshare --pid --fork --mount-proc --uts --net --mount \
      bash -c 'hostname demo; echo "hostname=$(hostname)"; ps aux; ip link'
hostname=demo
USER  PID %CPU %MEM COMMAND
root    1  0.0  0.0 bash -c ...
root    2  0.0  0.0 ps aux
1: lo: <LOOPBACK> mtu 65536 state DOWN
```

Inside: its own hostname, only two processes, and a network namespace with just a down loopback. No Docker involved. Add a root file system with `chroot` or `pivot_root` and you have the core of a container.

### 2. Apply cgroup v2 limits manually

```bash
$ sudo mkdir /sys/fs/cgroup/demo
$ echo "+cpu +memory +pids" | sudo tee /sys/fs/cgroup/cgroup.subtree_control   # enable controllers
$ echo "50000 100000" | sudo tee /sys/fs/cgroup/demo/cpu.max     # 0.5 CPU
$ echo 256M | sudo tee /sys/fs/cgroup/demo/memory.max            # 256 MiB hard limit
$ echo 100 | sudo tee /sys/fs/cgroup/demo/pids.max
$ echo $$ | sudo tee /sys/fs/cgroup/demo/cgroup.procs            # move this shell in
$ stress-ng --cpu 4 --timeout 10s &   # uses only half a CPU in total; check with top
```

### 3. Docker flags map to kernel features

```bash
$ docker run --rm -it \
    --cpus 0.5 --memory 256m --pids-limit 100 \   # cgroup limits
    --cap-drop ALL --security-opt no-new-privileges \
    --read-only --user 1000:1000 \                 # reduced privilege
    alpine sh
/ $ cat /sys/fs/cgroup/memory.max
268435456
/ $ ps
PID   USER  COMMAND
  1   1000  sh
```

On the host, `docker inspect -f '{{.State.Pid}}' <id>` returns the real PID, and `sudo ls -l /proc/<pid>/ns` lists the namespaces; `lsns` shows them system-wide.

## Pitfalls

- Believing containers are secure sandboxes. They share the kernel; a kernel exploit or a misconfiguration (`--privileged`, mounting `/var/run/docker.sock`, `CAP_SYS_ADMIN`, host PID/network namespaces) can give host access. For hostile multi-tenant code use VMs, microVMs or gVisor.
- Running as root inside the container "because it is isolated". Use a non-root user and user namespaces (rootless).
- PID 1 problems: the entrypoint process does not get default signal handling and must reap zombies; use `--init` (tini) or `exec` form entrypoints so SIGTERM arrives.
- Memory limit surprises: page cache counts toward cgroup memory, JVM and Go heaps need tuning to stay below `memory.max`, and exceeding it means exit 137.
- CPU limits causing throttling and tail latency; consider requests without strict limits, or check `cpu.stat` (`nr_throttled`).
- Reading `/proc/cpuinfo`, `free` or `nproc` inside a container shows host values for some tools; tools must read cgroup files.
- Treating the writable layer as storage. It is slow (copy-up), not shared and deleted with the container.
- Mixing cgroup v1 and v2 assumptions in scripts and monitoring; check `stat -fc %T /sys/fs/cgroup` (`cgroup2fs` means v2).

> **Note:** Windows has its own container isolation (process containers using job objects and silos, and Hyper-V isolated containers), and Docker on macOS or Windows runs Linux containers in a lightweight VM, so "container = namespaces + cgroups" is specifically the Linux story.

## Revision questions

<details>
<summary>What is a container, technically, in Linux?</summary>

A normal process (or process tree) started with a set of namespaces that restrict what it sees (PID, mount, network, UTS, IPC, user, cgroup), placed in a cgroup that limits and accounts resources, with a root file system built from image layers (overlayfs) and reduced privileges through capabilities, seccomp and an LSM. It shares the host kernel.

</details>

<details>
<summary>What is the difference between namespaces and cgroups?</summary>

Namespaces limit visibility (separate views of PIDs, mounts, network, hostnames, users, and so on). Cgroups limit and account for resource usage (CPU, memory, I/O, process count). A container needs both; neither provides full security alone.

</details>

<details>
<summary>What happens when a container exceeds its memory limit? What about its CPU limit?</summary>

Exceeding memory.max (after reclaim fails) triggers the cgroup OOM killer, killing a process in the container, exit code 137, reported as OOMKilled in Kubernetes. Exceeding the CPU quota does not kill anything: the cgroup's threads are throttled until the next period, which can add latency.

</details>

<details>
<summary>How do containers differ from virtual machines in isolation, performance and startup?</summary>

Containers share the host kernel, start in milliseconds and have near-native performance but a larger attack surface (the kernel's syscall interface). VMs run a separate guest kernel on virtual hardware under a hypervisor, giving stronger isolation and the ability to run different OSes, at the cost of memory overhead and slower boot. MicroVMs such as Firecracker narrow the gap.

</details>

<details>
<summary>How do image layers and overlayfs work, and what does copy-up mean?</summary>

An image is a stack of read-only layers, merged by overlayfs with a writable upper layer. A read comes from the highest layer containing the file. Modifying a file that lives in a lower layer first copies the whole file up into the writable layer, and deletions are recorded as whiteouts. Layers are shared among containers and images.

</details>

<details>
<summary>What does a rootless container do and why does it matter?</summary>

It runs the runtime and container processes as an unprivileged host user, using a user namespace that maps container UID 0 to a non-root host UID. Even if the process escapes the container, it holds no host root privileges, which sharply limits the damage.

</details>

## Related

- [[processes]] for the process model that containers build on, including PID 1 duties
- [[system-calls]] for the interface that seccomp filters
- [[cpu-scheduling]] for the CFS and EEVDF schedulers that enforce cpu.max and cpu.weight
- [[memory-management]] for the OOM killer and page cache accounting
- [[file-systems]] for overlayfs and mount semantics
- [[ipc]] for the IPC namespace and shared memory
- [[devops/docker-basics]] and [[devops/dockerfile-best-practices]] for using Docker well
- [[devops/kubernetes-basics]] for how requests and limits map onto cgroups
