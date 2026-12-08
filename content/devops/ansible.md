---
title: "Ansible configuration management"
summary: "Configure servers with Ansible: inventories, playbooks, modules, idempotency, variables, handlers, roles and Vault, plus how Ansible compares with Terraform, Chef and Puppet."
parent: infrastructure-as-code
order: 10
level: intermediate
tags: [devops, iac, ansible, configuration-management]
updated: 2026-12-08
sources:
  - https://docs.ansible.com/ansible/latest/getting_started/index.html
  - https://docs.ansible.com/ansible/latest/inventory_guide/intro_inventory.html
  - https://docs.ansible.com/ansible/latest/playbook_guide/index.html
  - https://docs.ansible.com/ansible/latest/user_guide/playbooks_reuse_roles.html
  - https://docs.ansible.com/ansible/latest/vault_guide/index.html
  - https://docs.ansible.com/ansible/latest/collections/ansible/builtin/index.html
---

## TL;DR

**Ansible** configures machines over SSH using plain YAML files called **playbooks**, with no agent to install on the targets. You list your servers in an **inventory**, describe the desired state with **modules** (`apt`, `copy`, `template`, `service`), and rerun safely because well-written tasks are **idempotent**: they change something only when it differs. Group tasks into **roles**, keep secrets in **Ansible Vault**, and use Ansible for what runs *on* servers while Terraform creates the servers themselves.

## Core idea

### Configuration management

**Infrastructure as Code** (see [[infrastructure-as-code]]) has two halves. **Provisioning** creates resources: virtual machines, networks, databases. **Configuration management** (CM) then makes the machine itself right: packages installed, config files written, services running, users created. Doing this by hand or with ad hoc shell scripts leads to **configuration drift** (servers slowly diverging) and "snowflake" servers nobody can rebuild. CM tools describe the end state in version-controlled files and enforce it repeatedly.

### How Ansible works

Ansible runs from a **control node** (your laptop or a CI runner; Linux or macOS, Windows only via WSL) and connects to **managed nodes** over **SSH** (or WinRM for Windows). It is **agentless**: nothing permanent is installed on the target. For each task Ansible copies a small Python module to the target (so managed Linux hosts need Python), runs it, collects a JSON result, and removes it. Because it uses plain SSH, you can start with just a key and a user that can use `sudo`. This is a **push** model, so changes happen when you run `ansible-playbook`. Install with `pipx install ansible` or `pip install ansible` (the full community package, which bundles collections), or use the slimmer `ansible-core` plus the collections you want. At the time of writing the current major line is the 2.2x series of `ansible-core`, and playbooks in this topic run on any recent version.

```mermaid
flowchart LR
    CN["Control node<br/>ansible-playbook"] --> INV["Inventory<br/>hosts and groups"]
    CN --> PB["Playbook<br/>YAML tasks"]
    CN -->|"SSH"| W1["web1"]
    CN -->|"SSH"| W2["web2"]
    CN -->|"SSH"| D1["db1"]
    PB --> M["Modules<br/>apt, template, service"]
```

### Inventory

The **inventory** lists the hosts Ansible manages and organises them into **groups**. The simple INI format:

```ini
[web]
web1.example.com
web2.example.com ansible_user=deploy

[db]
db1.example.com ansible_host=10.0.2.5

[prod:children]
web
db

[prod:vars]
ansible_python_interpreter=/usr/bin/python3
```

A host can be in several groups; `[prod:children]` creates a group of groups; `[prod:vars]` sets variables for a whole group. The same data can be written in YAML. There are always two implicit groups: `all` and `ungrouped`. For cloud fleets, a **dynamic inventory** (an inventory plugin such as `amazon.aws.aws_ec2`) queries the provider's API at run time, usually filtered by tags. Useful connection variables: `ansible_host`, `ansible_user`, `ansible_port`, `ansible_ssh_private_key_file`, `ansible_become`.

### Ad hoc commands

Before writing playbooks, you can run a single module against hosts: `ansible all -i inventory.ini -m ping` (a connectivity and Python test, not ICMP ping), `ansible web -m command -a "uptime"`, `ansible db -b -m apt -a "name=htop state=present"` (`-b` means **become**, i.e. sudo). They are good for quick checks and one-offs, but repeatable work belongs in playbooks.

### Playbooks, plays and tasks

A **playbook** is a YAML list of **plays**. Each play maps a set of hosts to a list of **tasks**, executed in order, top to bottom, on each host. Each task calls a **module** with arguments.

```yaml
- name: Configure web servers     # a play
  hosts: web                      # inventory pattern
  become: true                    # run tasks with sudo
  tasks:
    - name: Install nginx         # a task: name is for humans and logs
      ansible.builtin.apt:        # fully qualified module name (FQCN)
        name: nginx
        state: present
        update_cache: true
```

Run it with `ansible-playbook -i inventory.ini site.yml`. Helpful flags: `--check` (**dry run**, predicts changes without making them), `--diff` (shows file differences), `-l web1` (limit to hosts), `--tags`, `-v` to `-vvv` (verbosity), `--start-at-task`. Always use fully qualified collection names (`ansible.builtin.copy`, `community.general.ufw`), which avoid ambiguity as modules move into **collections** (versioned bundles of modules and plugins installed via `ansible-galaxy collection install`).

### Modules and idempotency

A **module** is a unit of work with a declarative interface: you say `state: present` rather than "run apt-get install". Commonly used built-ins:

| Module | Purpose |
| --- | --- |
| `ansible.builtin.package` / `apt` / `dnf` | Install, remove, upgrade packages |
| `ansible.builtin.copy` | Copy a static file or inline `content:` |
| `ansible.builtin.template` | Render a **Jinja2** template with variables to a file |
| `ansible.builtin.lineinfile` / `blockinfile` | Ensure a line or block exists in a file |
| `ansible.builtin.file` | Set owner, mode, or create directories and symlinks |
| `ansible.builtin.service` / `systemd_service` | Start, stop, enable services |
| `ansible.builtin.user` / `group` | Manage accounts |
| `ansible.builtin.git`, `get_url`, `unarchive` | Fetch code and artifacts |
| `ansible.builtin.command` / `shell` / `script` | Run arbitrary commands (last resort) |
| `ansible.builtin.debug`, `assert`, `wait_for` | Print, check conditions, wait for a port |

**Idempotency** means running something once or ten times leaves the system in the same state. Modules check the current state first and report `ok` (nothing to do) or `changed` (they acted). A second playbook run that reports `changed=0` proves the server matches the description. The `command` and `shell` modules are *not* inherently idempotent because Ansible cannot know what your command does, so they always report `changed`. Make them safe with `creates:` or `removes:` (skip if a file exists or not), `changed_when:` and `failed_when:`, or just use a proper module.

### Variables, facts, conditionals and loops

**Variables** make playbooks reusable. They can come from many places, and when names collide the more specific source wins. A simplified order from lowest to highest: role `defaults/`, inventory group variables, inventory host variables, `group_vars/` and `host_vars/` files, play `vars:`, role `vars/`, task `vars:`, `--extra-vars` (`-e`, highest). A good habit is to set safe defaults in the role, override per environment in `group_vars/prod.yml`, and avoid `-e` except for one-offs. Variables are used with Jinja2 braces: `"{{ app_port }}"`. A value that starts with a variable must be quoted in YAML.

**Facts** are variables Ansible gathers automatically from each host at the start of a play (`ansible_facts`: distribution, IP addresses, memory, CPU count). Examples: `ansible_facts['os_family']`, `ansible_facts['default_ipv4']['address']`. Disable with `gather_facts: false` to speed up simple plays. `register:` captures a task's result in a variable.

**Conditionals** use `when:`, which takes a raw Jinja2 expression without braces: `when: ansible_facts['os_family'] == "Debian"`. **Loops** use `loop:` with the item as `{{ item }}`: `loop: [git, curl, htop]`. `with_items` is the older syntax. Combining both lets one task adapt to many hosts.

### Handlers and templates

A **handler** is a task that runs only when notified by a task that reported `changed`, and only once at the end of the play, no matter how many tasks notified it. This is the standard way to reload a service after its config changes:

```yaml
tasks:
  - name: Render nginx site config
    ansible.builtin.template:
      src: site.conf.j2
      dest: /etc/nginx/conf.d/site.conf
    notify: Reload nginx          # fires only if the file actually changed
handlers:
  - name: Reload nginx
    ansible.builtin.service:
      name: nginx
      state: reloaded
```

**Templates** are Jinja2 text files (`.j2`) combining static text with `{{ variables }}`, `{% for %}` loops and `{% if %}` conditions. They are how you generate config files differing per host.

### Roles and collections

A **role** is a standard directory layout that packages tasks, handlers, templates, files and variables for one purpose, such as "nginx" or "postgres". It makes playbooks short and reusable:

```text
roles/nginx/
  tasks/main.yml        # entry point
  handlers/main.yml
  templates/site.conf.j2
  defaults/main.yml     # lowest-precedence variables, meant to be overridden
  vars/main.yml         # high-precedence internal constants
  meta/main.yml         # dependencies, metadata
```

Create the skeleton with `ansible-galaxy role init nginx`. Use it from a play with `roles: [nginx]` or `ansible.builtin.include_role`. **Ansible Galaxy** is the public hub for roles and collections; for production prefer pinning versions in `requirements.yml` and installing with `ansible-galaxy install -r requirements.yml`. Test roles with **Molecule** and lint with `ansible-lint`.

### Ansible Vault

**Ansible Vault** encrypts sensitive variables or whole files with AES-256 so they can live in Git. Common commands: `ansible-vault create secrets.yml`, `ansible-vault encrypt vars/db.yml`, `ansible-vault edit`, `ansible-vault view`, `ansible-vault rekey`, and `ansible-vault encrypt_string 's3cr3t' --name 'db_password'` (encrypts a single value to paste into a plain YAML file). Run playbooks with `--ask-vault-pass` or `--vault-password-file ~/.vault_pass` (a file that must never be committed). Use **vault IDs** (`--vault-id prod@prompt`) for separate passwords per environment. Vault is fine for small teams; at scale, fetch secrets at run time from a dedicated store, as discussed in [[secrets-management]]. Mark tasks that handle secrets with `no_log: true` so values do not leak into output.

### Ansible versus Terraform, Chef and Puppet

| Tool | Main job | Language | Model | Notes |
| --- | --- | --- | --- | --- |
| **Ansible** | Configure and orchestrate hosts | YAML and Jinja2 | Agentless push over SSH, procedural order with idempotent modules | Easy start; Red Hat maintains it |
| **Terraform** / **OpenTofu** | Provision cloud resources | HCL | Declarative with a **state file** and a dependency graph; plan then apply | Best for creating and changing infrastructure |
| **Chef** | Configure hosts | Ruby DSL (recipes and cookbooks) | Agent (`chef-client`) pulls from a server | Powerful but heavy; declining mindshare |
| **Puppet** | Configure hosts | Puppet DSL (manifests) | Agent pulls from a Puppet server, continuous enforcement | Strong for large, long-lived fleets and compliance |

Practical guidance: use **Terraform to create** the VM, network and load balancer, then **Ansible to configure** what is inside (or bake an image with Packer and Ansible). Ansible has cloud modules too, but it keeps no state about what it created, which makes cleanup and drift detection harder than in Terraform. Pull-based agents (Chef, Puppet) continuously correct drift on their own every 30 minutes or so, while Ansible only fixes drift when you run it (schedule it from CI or use AWX or the commercial Ansible Automation Platform). In container and Kubernetes-heavy shops, much of this work moves to Dockerfiles and Helm, leaving Ansible for the underlying hosts, network devices and one-off orchestration. See [[docker-basics]] and [[helm]].

## Explained simply

Imagine you manage a hundred identical rental flats. Doing each by hand is slow and errors creep in: one flat has the wrong lock, another lacks a smoke alarm. Instead you write a **checklist** (the playbook): "make sure a smoke alarm is fitted; make sure the thermostat reads 20 degrees; make sure the fridge is on." You also keep a **directory** (the inventory) of which flats exist and which are in which building.

Then a caretaker (Ansible) visits every flat on the list, using the master key (SSH), and for each line asks "is this already true?" If yes, she moves on and touches nothing (idempotent). If not, she fixes it and notes "changed". At the end she gives you a report: 98 flats fine, 2 fixed. If a repair needs a follow-up, like restarting the boiler after replacing a part, a sticky note (the **handler**) is attached and acted upon once at the end. **Roles** are reusable chapters of the checklist ("kitchen", "security"), and the **vault** is a locked box holding the spare keys. Terraform, by contrast, is the builder who constructs the flats in the first place.

## Example

### Example 1: inventory, ad hoc ping and a first playbook

```bash
mkdir -p ansible-demo && cd ansible-demo
cat > inventory.ini <<'EOF'
[web]
web1 ansible_host=203.0.113.21
web2 ansible_host=203.0.113.22

[web:vars]
ansible_user=deploy
ansible_python_interpreter=/usr/bin/python3
EOF

ansible -i inventory.ini web -m ansible.builtin.ping     # connectivity and Python check

cat > site.yml <<'EOF'
- name: Baseline web server
  hosts: web
  become: true                       # sudo for every task
  tasks:
    - name: Install packages
      ansible.builtin.apt:
        name: [nginx, curl, htop]    # a list installs all in one transaction
        state: present
        update_cache: true
        cache_valid_time: 3600       # skip apt update if done within the last hour

    - name: Ensure nginx is running and enabled at boot
      ansible.builtin.service:
        name: nginx
        state: started
        enabled: true
EOF

ansible-playbook -i inventory.ini site.yml --check      # dry run first
ansible-playbook -i inventory.ini site.yml              # real run
ansible-playbook -i inventory.ini site.yml              # run again to prove idempotency
```

Expected output (abridged). The ping:

```text
web1 | SUCCESS => {"changed": false, "ping": "pong"}
web2 | SUCCESS => {"changed": false, "ping": "pong"}
```

First real run, then the second run with nothing left to change:

```text
PLAY RECAP *********************************************************
web1 : ok=3 changed=2 unreachable=0 failed=0 skipped=0 rescued=0 ignored=0
web2 : ok=3 changed=2 unreachable=0 failed=0 skipped=0 rescued=0 ignored=0
...
PLAY RECAP *********************************************************
web1 : ok=3 changed=0 unreachable=0 failed=0 skipped=0 rescued=0 ignored=0
web2 : ok=3 changed=0 unreachable=0 failed=0 skipped=0 rescued=0 ignored=0
```

`changed=0` on the second run is the signature of idempotency.

### Example 2: variables, a template, a handler and a role-style layout

```bash
mkdir -p templates group_vars
cat > group_vars/web.yml <<'EOF'
site_name: demo.example.com
app_port: 8080
extra_packages: [git, unzip]
EOF

cat > templates/site.conf.j2 <<'EOF'
# managed by Ansible, do not edit by hand
server {
    listen 80;
    server_name {{ site_name }};
    location / {
        proxy_pass http://127.0.0.1:{{ app_port }};
        # rendered on {{ ansible_facts['hostname'] }}
    }
}
EOF

cat > app.yml <<'EOF'
- name: Configure reverse proxy
  hosts: web
  become: true
  tasks:
    - name: Install extra packages (loop)
      ansible.builtin.apt:
        name: "{{ item }}"           # quote values that start with a variable
        state: present
      loop: "{{ extra_packages }}"

    - name: Render nginx site config
      ansible.builtin.template:
        src: site.conf.j2
        dest: /etc/nginx/conf.d/site.conf
        owner: root
        mode: "0644"                 # quote modes so YAML does not read octal as a number
      notify: Reload nginx

    - name: Only on Debian family, show the distro
      ansible.builtin.debug:
        msg: "{{ ansible_facts['distribution'] }} {{ ansible_facts['distribution_version'] }}"
      when: ansible_facts['os_family'] == "Debian"

  handlers:
    - name: Reload nginx
      ansible.builtin.service:
        name: nginx
        state: reloaded
EOF

ansible-playbook -i inventory.ini app.yml --diff        # --diff prints the file changes
ansible-playbook -i inventory.ini app.yml               # second run: no change, handler does NOT fire
```

Expected output (abridged):

```text
TASK [Render nginx site config] ***************************************
--- before
+++ after: templates/site.conf.j2
@@ -0,0 +1,7 @@
+# managed by Ansible, do not edit by hand
+server {
+    listen 80;
+    server_name demo.example.com;
...
changed: [web1]

RUNNING HANDLER [Reload nginx] ****************************************
changed: [web1]
...
# second run
TASK [Render nginx site config] ... ok: [web1]
web1 : ok=5 changed=0 unreachable=0 failed=0 skipped=0 rescued=0 ignored=0
```

To turn this into a role, move the tasks to `roles/proxy/tasks/main.yml`, the handler to `roles/proxy/handlers/main.yml`, the template to `roles/proxy/templates/`, and the variable defaults to `roles/proxy/defaults/main.yml`. Then the playbook shrinks to `- hosts: web` / `become: true` / `roles: [proxy]`.

```mermaid
flowchart TD
    A["Task: template"] --> B{"File content<br/>changed?"}
    B -->|"yes"| C["notify handler"]
    B -->|"no"| D["ok, nothing queued"]
    C --> E["End of play:<br/>run handler once"]
```

### Example 3: encrypting a secret with Vault

```bash
# 1) store the vault password outside Git (and add the file to .gitignore)
echo 'correct-horse-battery' > ~/.vault_pass && chmod 600 ~/.vault_pass

# 2) encrypt one value; paste the output into group_vars/prod.yml
ansible-vault encrypt_string 'change-me' --name 'db_password' \
  --vault-password-file ~/.vault_pass

# 3) use it in a playbook, hiding it from the logs
cat > db.yml <<'EOF'
- name: Create database user
  hosts: db
  become: true
  vars_files: [group_vars/prod.yml]    # contains the !vault block
  tasks:
    - name: Create app user
      community.postgresql.postgresql_user:
        name: appuser
        password: "{{ db_password }}"
      become_user: postgres
      no_log: true                      # stops the password appearing in output or logs
EOF

ansible-playbook -i inventory.ini db.yml --vault-password-file ~/.vault_pass
```

Expected output of step 2 (ciphertext differs every time):

```text
Encryption successful
db_password: !vault |
          $ANSIBLE_VAULT;1.1;AES256
          6638346634303738616162336232303636393061386434...
          ...
```

The ciphertext is safe to commit, but anyone with the vault password can read it, so protect the password file and rotate it when team members leave (`ansible-vault rekey`).

## Pitfalls

- **Using `shell` and `command` for everything.** They always report `changed` and are not idempotent. Prefer a real module; if you must, add `creates:`, `changed_when:` and `failed_when:`.
- **Unquoted YAML values.** `mode: 0644` can be misread as a number, `"{{ var }}"` at the start of a value must be quoted, and unquoted `yes`, `no`, `on` or `NO` (Norway's country code) become booleans in YAML 1.1. Quote strings, and run `ansible-lint` to catch these.
- **Confusing variable precedence.** A value in `-e` or role `vars/` silently beats the `group_vars` you edited. Put overridable defaults in `defaults/`, keep few sources, and debug with `ansible -m debug -a "var=hostvars[inventory_hostname]"`.
- **Skipping `--check` and `--diff`.** Run them before production, remembering that check mode cannot predict everything (tasks relying on earlier changes or on `command` output may be skipped). Combine with a staging inventory.
- **Committing plaintext secrets or the vault password.** Encrypt with Vault or fetch from a secret manager, add the password file to `.gitignore`, and use `no_log: true` on tasks that touch secrets, because `-vvv` output otherwise prints them.
- **Handlers that never fire or fire too late.** Handlers run at the end of the play, only if notified by a `changed` task. Use `meta: flush_handlers` when a later task needs the reloaded service, and note that a task that fails before the end can leave the handler unrun. Handler names must match exactly.
- **Treating Ansible as state-aware like Terraform.** Removing a task from the playbook does not remove what it did. To delete something, write an explicit `state: absent` task. This is why one-way "cleanup" tasks are often kept for a while.
- **Slow runs from defaults.** Fact gathering and many SSH connections add up. Use `gather_facts: false` when unneeded, enable SSH `ControlPersist` and pipelining (`pipelining = True` in `ansible.cfg`), and raise `forks` (default 5) for big fleets.

> **Note:** The `template` and `copy` modules have a `validate:` option that runs a command against the rendered temporary file (`%s` stands for its path). It works well for files that are complete on their own, such as `sudoers` (`validate: visudo -cf %s`). A partial file like an nginx fragment cannot be checked this way, so run `nginx -t` as a task before the reload handler instead.

## Revision questions

<details>
<summary>What does "agentless" mean for Ansible, and what does a managed node still need?</summary>

Nothing permanent runs on the managed node: the control node connects over SSH (or WinRM), pushes small module programs, runs them and removes them. A Linux target still needs SSH access, a user (usually with sudo) and a Python interpreter, because most modules are Python scripts executed remotely.

</details>

<details>
<summary>What is idempotency, and how does Ansible show it?</summary>

An idempotent operation gives the same end state no matter how many times it is run. Modules compare current and desired state, only change what differs, and report `ok` versus `changed`. Running a playbook twice and seeing `changed=0` in the second recap shows the system already matches.

</details>

<details>
<summary>When does a handler run, and why is that useful?</summary>

A handler runs only when a task that notified it reported `changed`, and only once at the end of the play (or at `meta: flush_handlers`) however many tasks notified it. This lets you restart or reload a service exactly when its configuration actually changed, and not on every run.

</details>

<details>
<summary>What is the difference between a role's `defaults/` and `vars/` directories?</summary>

`defaults/main.yml` holds the lowest-precedence variables, intended to be overridden by inventory, group vars or the play. `vars/main.yml` has much higher precedence and is meant for internal constants that users should not normally override.

</details>

<details>
<summary>When would you choose Terraform over Ansible, and how do they work together?</summary>

Terraform (or OpenTofu) is best at creating and tracking cloud resources with a state file and plan and apply workflow: VMs, networks, load balancers. Ansible is best at configuring what runs inside machines. A typical flow is Terraform provisions servers and outputs their addresses, and Ansible (via inventory or a dynamic inventory) configures them, or Packer plus Ansible builds an image that Terraform then launches.

</details>

<details>
<summary>How do you keep a database password in Git safely when using Ansible?</summary>

Encrypt it with Ansible Vault (`ansible-vault encrypt_string` or an encrypted vars file), store the vault password outside the repo and supply it with `--vault-password-file` or CI secrets, and set `no_log: true` on tasks that use it. For larger setups, fetch secrets from a dedicated store such as HashiCorp Vault or AWS Secrets Manager with a lookup plugin.

</details>

## Related

- [[infrastructure-as-code]] for the wider IaC picture, including Terraform, state and drift
- [[linux-processes-systemd]] for the services and unit files that Ansible's service module manages
- [[ssh-and-tls]] for the SSH keys and bastion setup Ansible connects through
- [[secrets-management]] for storing secrets beyond Ansible Vault
- [[bash-scripting]] for the scripts that Ansible replaces with idempotent modules
- [[ci-cd-pipelines]] for running playbooks automatically from a pipeline
