---
title: "File systems"
summary: "How operating systems store files on disk: files, directories, inodes, hard and soft links, the page cache, journaling, copy-on-write, fsync durability, and ext4, XFS, btrfs, ZFS, NTFS, APFS and network file systems compared."
parent: null
order: 60
level: intermediate
tags: [os, storage, filesystem, linux]
updated: 2026-12-08
sources:
  - https://docs.kernel.org/filesystems/ext4/index.html
  - https://man7.org/linux/man-pages/man2/fsync.2.html
  - https://man7.org/linux/man-pages/man7/inode.7.html
  - https://docs.kernel.org/filesystems/vfs.html
  - https://openzfs.github.io/openzfs-docs/
  - https://btrfs.readthedocs.io/en/latest/
---

## TL;DR

A **file system** turns a raw array of disk blocks into named files and directories. Each file is described by an **inode** (metadata plus pointers to data blocks); directories map names to inodes; **hard links** are extra names for one inode and **symlinks** are files that store a path. Writes go to the in-memory **page cache** first, so a successful `write()` does not mean the data is durable: you need `fsync()`. **Journaling** or **copy-on-write** keeps the structure consistent after a crash.

## Core idea

### Files, directories and the VFS

A **file** is a named sequence of bytes plus metadata (size, owner, permissions, timestamps). A **directory** is a special file that maps names to file identifiers. The OS presents a single tree (`/`) in Unix-like systems; other file systems are **mounted** at directories (`mount /dev/nvme0n1p2 /data`).

Linux uses the **VFS** (virtual file system) layer: one common interface (`open`, `read`, `write`, `stat`) that dispatches to a specific file system driver (ext4, XFS, NFS, tmpfs, procfs...). That is why `cat` works the same on a local disk, a network share, or `/proc`. The VFS has four core objects: **superblock** (a mounted file system), **inode** (a file's metadata), **dentry** (a cached directory entry, name to inode), and **file** (an open file description with a current offset).

### On-disk layout

A typical Unix-style file system (ext4 is the model) divides the device into fixed-size **blocks** (commonly 4 KB):

| Region | Purpose |
| --- | --- |
| Superblock | Global info: block size, counts, feature flags, location of other regions |
| Block group descriptors | Per-group metadata locations (ext4 splits the disk into groups to keep related data close) |
| Inode bitmap and block bitmap | Which inodes and blocks are free |
| Inode table | The array of inodes |
| Data blocks | File contents and directory contents |
| Journal | Log of pending metadata changes (journaling file systems) |

### Inodes

An **inode** (index node) stores everything about a file except its name: type, permissions, owner (uid, gid), size, timestamps (atime, mtime, ctime), link count, and where the data lives. The inode number is the file's real identity within one file system.

How the inode points to data:

- **Block pointers (ext2/ext3)**: 12 direct pointers, then single, double and triple indirect blocks. Large files need several extra reads.
- **Extents (ext4, XFS, btrfs, NTFS)**: an **extent** is "start block plus length", describing a contiguous run in one entry. Fewer pointers, less fragmentation, faster for big files.

```mermaid
flowchart LR
  D["Directory entry: report.txt -> inode 1234"] --> I["Inode 1234: size, mode, uid, mtime, link count 1"]
  I --> E1["Extent: blocks 9000-9255"]
  I --> E2["Extent: blocks 12000-12063"]
  E1 --> B1[("Data blocks")]
  E2 --> B2[("Data blocks")]
```

You can see inode numbers with `ls -i` and metadata with `stat`. A file system can run out of **inodes** while still having free space (many tiny files); `df -i` shows inode usage.

### Directories and path lookup

A directory file contains entries (name, inode number). Opening `/home/ana/notes.txt` walks the path: read the root inode, find `home`, read its inode, find `ana`, and so on, then find `notes.txt`. Each step checks execute permission on the directory. The kernel's **dentry cache** keeps recent lookups in memory, so repeated path resolution is cheap. Big directories use hashed or B-tree indexes (ext4 HTree, XFS B+tree) to avoid linear scans.

### Hard links and symbolic links

| | Hard link | Symbolic (soft) link |
| --- | --- | --- |
| What it is | Another directory entry pointing to the same inode | A tiny file containing a path string |
| Create | `ln target name` | `ln -s target name` |
| Survives deleting the original name | Yes, data lives until link count reaches 0 and no process has it open | No, it dangles |
| Cross file systems | No (inode numbers are per file system) | Yes |
| Link to directories | Not allowed for users (would create cycles) | Allowed |
| Own inode | No, shares the target's | Yes |

Deleting a file really means **unlink**: remove a name and decrement the link count. Data blocks are freed only when the count is 0 **and** no process holds the file open. This is why deleting a huge log file that a process still writes does not free disk space until the process closes it (`lsof +L1` finds these).

### File descriptors and open files

`open()` returns a small integer, a **file descriptor**, an index into the process's table pointing to an open file description (offset, flags) that points to the inode. After `fork()`, parent and child share the same open file descriptions, so they share the offset. See [[processes]] and [[system-calls]].

### The page cache

Reads and writes go through the **page cache**, a region of RAM holding file data in page-sized chunks (4 KB). A read that hits the cache never touches the disk; a write modifies the cached page and marks it **dirty**. The kernel writes dirty pages back later (background writeback after a few seconds, or when dirty memory crosses thresholds such as `vm.dirty_background_ratio`). Free memory shown by `free -h` as "buff/cache" is mostly this cache and is reclaimable. **Readahead** prefetches the next pages for sequential reads.

Consequences:

- A successful `write()` means "the kernel accepted the bytes", **not** "they are on disk".
- A power loss can lose recent writes, or persist them out of order.
- To bypass caching, use `O_DIRECT` (the application manages its own cache, common in databases) or `posix_fadvise` hints. `mmap` maps file pages into the address space, sharing the page cache (see [[memory-management]]).

### Durability: fsync and friends

| Call | Guarantee |
| --- | --- |
| `write()` | Data in the page cache only |
| `fsync(fd)` | Flush that file's data and metadata to stable storage and wait |
| `fdatasync(fd)` | Like fsync but skips metadata not needed to read the data (such as mtime) |
| `O_SYNC` / `O_DSYNC` | Each write behaves as if followed by fsync / fdatasync |
| `sync_file_range`, `msync` | Partial or mmap-specific flushing; no metadata guarantees |
| fsync on the **directory** | Needed to make a newly created or renamed file's directory entry durable |

The safe pattern to replace a file atomically: write a temp file in the same directory, `fsync` it, `rename()` it over the target (rename is atomic on POSIX file systems), then `fsync` the directory. Beware that disks and SSDs have their own volatile write caches; correct drives honour **flush/FUA** commands issued by fsync. Databases are famous victims here (the 2018 PostgreSQL "fsyncgate" revealed that after a failed fsync, dirty pages could be marked clean and errors lost, so PostgreSQL now treats fsync failure as fatal).

### Crash consistency: journaling and copy-on-write

An operation like creating a file touches several structures (inode bitmap, inode, directory entry). A crash in the middle leaves them inconsistent. Old file systems ran a slow full **fsck** at boot. Modern ones use one of:

**1. Journaling (write-ahead log).** Changes are first written to a **journal**, committed, and then applied in place. After a crash, replay committed transactions and discard incomplete ones. ext4 offers three modes:

| ext4 mode | What is journaled | Trade-off |
| --- | --- | --- |
| `data=journal` | Data and metadata | Safest, slowest (data written twice) |
| `data=ordered` (default) | Metadata only, but data is written before the metadata commit | Good safety and speed |
| `data=writeback` | Metadata only, no ordering | Fastest, stale data can appear in files after a crash |

**2. Copy-on-write (CoW).** Never overwrite live blocks; write new versions elsewhere and atomically flip a root pointer. ZFS and btrfs work this way, giving cheap **snapshots** (just keep the old root), checksums on every block, and always-consistent on-disk state. Cost: fragmentation and write amplification for random overwrites, and tuning is needed for databases and VM images.

**3. Log-structured designs** (F2FS for flash, LFS research) write everything sequentially as a log and garbage-collect, which suits flash storage ([[storage-devices]]).

```mermaid
sequenceDiagram
  participant App
  participant FS as File system
  participant J as Journal
  participant D as Disk home location
  App->>FS: create file and write data
  FS->>J: write transaction blocks
  FS->>J: write commit record
  Note over J: crash here: replay on mount
  FS->>D: checkpoint, apply changes in place
  FS->>J: free journal space
```

### Types of file systems

| File system | Type | Highlights | Typical use |
| --- | --- | --- | --- |
| **ext4** | Journaling, extents | Default on many Linux distros; mature; max file 16 TiB, volume 1 EiB; online grow; no snapshots or built-in checksums of data | General Linux servers and desktops |
| **XFS** | Journaling, extents, B+trees | Scales to huge files and parallel I/O; allocation groups; online grow but cannot shrink; default on RHEL | Large files, databases, high concurrency |
| **btrfs** | CoW | Snapshots, subvolumes, checksums, compression, built-in RAID 0/1/10 (RAID 5/6 still considered unstable by the project docs) | Desktops, NAS, openSUSE and Fedora default |
| **ZFS (OpenZFS)** | CoW, volume manager plus FS | End-to-end checksums, snapshots, send/receive replication, RAID-Z, ARC cache, compression; out-of-tree on Linux (CDDL licence) | Storage servers, TrueNAS, Proxmox |
| **NTFS** | Journaling (metadata) | Windows default; MFT records, ACLs, compression, alternate data streams | Windows |
| **APFS** | CoW | macOS and iOS; snapshots, clones, space sharing, encryption | Apple devices |
| **FAT32 / exFAT** | Allocation table | Simple, cross-platform; FAT32 has a 4 GiB file limit; no permissions or journaling | USB sticks, SD cards |
| **F2FS** | Log-structured | Flash-aware | Android phones, SSDs |
| **tmpfs / ramfs** | In memory | Fast, lost on reboot | `/tmp`, `/dev/shm` |
| **procfs / sysfs** | Pseudo | Kernel information as files, no disk | `/proc`, `/sys` |
| **overlayfs** | Union | Layers a writable upper over read-only lower directories | Containers ([[containers-under-the-hood]]) |
| **NFS / SMB / CephFS** | Network | Files served from another host; semantics (locking, caching, consistency) differ from local disks | Shared storage |

### Quotas, permissions, and special files

POSIX permissions (`rwx` for user, group, other), **ACLs** and extended attributes control access; the **setuid** bit and capabilities adjust privilege. Unix "everything is a file" also exposes devices (`/dev/sda`), pipes, sockets and symlinks as file types. Check with `ls -l`: the first character is `-`, `d`, `l`, `b`, `c`, `p` or `s`.

## Explained simply

Imagine a library. The **inode** is the catalogue card for a book: author, size, shelf locations, but not the title people search by. The **directory** is the index listing "title, card number". A **hard link** is a second index entry pointing to the same card; a **symlink** is a sticky note saying "look in the fiction section, third shelf". The **page cache** is the desk where the librarian keeps books recently requested, and writing on the desk copy does not change the shelf version until it is carried back. **Journaling** is the librarian first writing "I am about to move these three books" in a notebook, so after a power cut they can finish or undo the job.

## Example

### 1. Inodes and links in a shell

```bash
$ echo "hello" > a.txt
$ ln a.txt hard.txt          # hard link: same inode
$ ln -s a.txt soft.txt       # symlink: its own inode, stores the path
$ ls -li a.txt hard.txt soft.txt
1234 -rw-r--r-- 2 ana ana 6 Dec  8 10:00 a.txt
1234 -rw-r--r-- 2 ana ana 6 Dec  8 10:00 hard.txt
1240 lrwxrwxrwx 1 ana ana 5 Dec  8 10:00 soft.txt -> a.txt
$ rm a.txt
$ cat hard.txt               # still works: link count dropped from 2 to 1
hello
$ cat soft.txt               # dangling
cat: soft.txt: No such file or directory
$ df -i /                    # inode usage, not just bytes
```

Inode numbers shown are illustrative.

### 2. Durable atomic file replacement in Python

```python
import os, tempfile

def atomic_write(path: str, data: bytes) -> None:
    d = os.path.dirname(os.path.abspath(path))
    fd, tmp = tempfile.mkstemp(dir=d)            # same directory => same file system
    try:
        os.write(fd, data)
        os.fsync(fd)                              # data durable before the rename
        os.close(fd)
        os.replace(tmp, path)                     # atomic rename over the target
        dfd = os.open(d, os.O_DIRECTORY)
        try:
            os.fsync(dfd)                         # make the directory entry durable
        finally:
            os.close(dfd)
    except BaseException:
        os.unlink(tmp)
        raise

atomic_write("config.json", b'{"version": 2}')
```

If the process or machine crashes at any point, readers see either the complete old file or the complete new file, never a half-written one.

### 3. Seeing the page cache work

```bash
$ dd if=/dev/zero of=big.bin bs=1M count=1024 status=none
$ sync; echo 3 | sudo tee /proc/sys/vm/drop_caches >/dev/null   # drop clean cache (test machine only)
$ time cat big.bin > /dev/null      # cold: reads from disk
real    0m0.9s
$ time cat big.bin > /dev/null      # warm: served from RAM
real    0m0.2s
$ free -h                           # note the buff/cache column grew by about 1 GiB
```

Timings are illustrative; the cold-versus-warm gap is the point.

## Choosing a file system

| Need | Reasonable choice |
| --- | --- |
| Default Linux server, boring and reliable | ext4 |
| Many cores, huge files, parallel writes | XFS |
| Snapshots, checksums, easy desktop rollback | btrfs |
| Data integrity at scale, replication via send/receive | ZFS |
| Container image layers | overlayfs on top of ext4 or XFS |
| Removable media shared with Windows and macOS | exFAT |
| Network shared directory | NFS (Unix) or SMB (mixed) |

## Pitfalls

- Assuming `write()` or `close()` makes data durable. Only `fsync` (plus directory fsync for new names) does, and `close()` does not flush.
- Ignoring fsync errors: after a failure the state of dirty pages is undefined on some kernels; treat it as fatal or retry from your own copy.
- Running out of inodes (millions of tiny files) while `df -h` shows free space; format with more inodes or use a database or object store.
- Deleting a large open file and wondering why space is not freed: the inode lives until the last descriptor closes.
- Using hard links across file systems or expecting them for directories; use symlinks or bind mounts.
- Trusting network file system semantics: NFS caching, locking and rename atomicity differ from local disks, and SQLite or databases on NFS risk corruption.
- Using btrfs RAID 5/6 or ZFS without ECC RAM and backups; RAID and snapshots are not backups.
- Using `data=writeback` or disabling barriers and write caches for speed, then losing metadata on power loss.

> **Note:** A journal protects the **file system structure** (metadata), by default not your **file contents**. Application-level consistency is your job: use fsync, atomic rename, or a database with its own write-ahead log (see [[dbms/recovery-and-wal]]).

## Revision questions

<details>
<summary>What is an inode and what does it not contain?</summary>

An inode holds a file's metadata (type, permissions, owner, size, timestamps, link count) and the locations of its data blocks or extents. It does not contain the file name; names live in directory entries that map a name to an inode number.

</details>

<details>
<summary>What is the difference between a hard link and a symbolic link?</summary>

A hard link is another directory entry for the same inode, so it shares data and survives deletion of the other name; it cannot cross file systems or point to directories. A symlink is a separate file storing a path; it can cross file systems and point to directories, but it dangles if the target is removed.

</details>

<details>
<summary>Your program calls write() and the machine loses power. Is the data safe? How do you make it safe?</summary>

Not necessarily: write() only updates the page cache. Call fsync (or fdatasync) on the file, and fsync the containing directory if the file was newly created or renamed. Also make sure the drive honours flush commands. For atomic updates, write a temp file, fsync, rename over the target, fsync the directory.

</details>

<details>
<summary>How does journaling make a file system crash-consistent, and how does copy-on-write differ?</summary>

Journaling logs intended metadata changes (write-ahead) and commits them before updating the real locations; after a crash, committed transactions are replayed and incomplete ones are ignored. Copy-on-write never overwrites live blocks: it writes new blocks and atomically switches a root pointer, which also gives cheap snapshots and checksums but can fragment.

</details>

<details>
<summary>Why might a disk be "full" with free space showing in df -h?</summary>

Possibly inode exhaustion (check df -i), deleted-but-open files still holding space (lsof +L1), reserved blocks for root (ext4 reserves about 5% by default), or quotas and snapshots consuming space.

</details>

<details>
<summary>When would you choose XFS or ZFS over ext4?</summary>

XFS for very large files and highly parallel I/O workloads on big machines. ZFS (or btrfs) when you want built-in checksums, snapshots, compression and replication, accepting more RAM use and an out-of-tree module on Linux. ext4 remains the safe default where none of that is needed.

</details>

## Related

- [[storage-devices]] for the HDDs, SSDs and RAID underneath file systems
- [[io-models]] for how applications issue and wait for I/O
- [[memory-management]] for mmap and how the page cache shares physical memory
- [[system-calls]] for open, read, write, fsync as kernel entry points
- [[containers-under-the-hood]] for overlayfs and image layers
- [[dbms/recovery-and-wal]] for write-ahead logging in databases
- [[dbms/storage-and-pages]] for how databases lay data out on top of files
- [[devops/linux-essentials]] for everyday Linux file commands
