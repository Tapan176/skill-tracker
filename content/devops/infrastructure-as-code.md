---
title: "Infrastructure as code with Terraform"
summary: "Describe servers, networks and buckets in text files, then let Terraform work out what to create, change or delete. Covers providers, resources, variables, state, modules and the plan/apply workflow."
parent: null
order: 60
level: intermediate
tags: [terraform]
updated: 2026-12-09
sources:
  - https://developer.hashicorp.com/terraform/docs
  - https://developer.hashicorp.com/terraform/language
  - https://developer.hashicorp.com/terraform/language/state
  - https://developer.hashicorp.com/terraform/language/backend/s3
  - https://developer.hashicorp.com/terraform/language/modules
  - https://registry.terraform.io/providers/hashicorp/aws/latest/docs
  - https://opentofu.org/docs/
---

## TL;DR

**Infrastructure as code (IaC)** means you describe your cloud resources (servers, networks, buckets, DNS records) in text files kept in Git, instead of clicking around a web console. **Terraform** reads those files, compares them with what really exists, shows you a **plan** of the differences, and on `apply` makes the real world match the files. It remembers what it manages in a **state** file, which must be stored safely and shared with a lock when a team works together.

## Explained simply

### The problem, before any jargon

Suppose you set up a production system in a cloud web console by hand: a network, two servers, a database, some firewall rules. It works. Six months later you need an identical copy for testing. Nobody remembers every checkbox that was ticked, and someone changed a firewall rule at 2 a.m. during an incident without writing it down. The live system has quietly become different from anything documented. That slow, invisible divergence is called **configuration drift**, and a hand-built server that nobody dares touch is nicknamed a **snowflake**.

**Infrastructure as code (IaC)** fixes this by writing the setup down as text files and letting a tool build the real thing from them. The files live in Git, so you get history, code review, and the ability to rebuild an environment with one command. **Terraform** is the most widely used IaC tool; **OpenTofu** is an open-source fork that works the same way with the command `tofu`.

### The picture to keep in your head

Think of Terraform as an architect with a clipboard, managing a building site.

- Your `.tf` files are the **blueprint**: "there is one storage bucket called reports, with versioning on." You describe what should exist, not the steps to get there. That style is called **declarative**. A shell script that says "create a bucket" is **imperative**: it lists steps, and running it twice may make two buckets.
- Each thing on the blueprint is a **resource**, written `resource "TYPE" "NAME" { ... }`. Its full name, such as `local_file.greeting`, is its **address**.
- The architect needs specialist builders who know how to talk to each kind of site (AWS, Google Cloud, Kubernetes, or just files on your disk). Each builder is a **provider**, a plugin that `terraform init` downloads.
- The architect keeps an **inventory notebook**: "blueprint item `local_file.greeting` is the real file at `./hello.txt`, with this content." That notebook is the **state** file (`terraform.tfstate`). Without it, Terraform could not tell which real object belongs to which line of your blueprint.
- Before any work, the architect walks the site, compares blueprint, notebook and reality, and writes a **to-do list**: add this, change that, remove the other. That to-do list is the **plan**. Nothing is touched yet.
- Only when you sign the to-do list do the builders start. That is **apply**.

The key property: if reality already matches the blueprint, the to-do list is empty and apply does nothing. Running the same thing twice giving the same result is called **idempotency**.

### Step by step: one file on your own disk

You can practise without a cloud account using the `local` provider, which manages files on your machine. The blueprint:

```hcl
resource "local_file" "greeting" {
  filename = "${path.module}/hello.txt"
  content  = "Hello from Terraform\n"
}
```

1. **`terraform init`.** Terraform reads the blueprint, sees it needs the `hashicorp/local` provider, and downloads it into a `.terraform/` folder. No file is created yet.
2. **`terraform plan`.** The notebook is empty and `hello.txt` does not exist. The to-do list shows `+ resource "local_file" "greeting"` and the summary `Plan: 1 to add, 0 to change, 0 to destroy.` The `+` means create.
3. **`terraform apply`.** Terraform creates `hello.txt`, then writes into the state: "`local_file.greeting` exists, here are its attributes." Output: `Apply complete! Resources: 1 added`.
4. **Apply again, unchanged.** Terraform compares and finds nothing to do: `No changes. Your infrastructure matches the configuration.` Idempotency in action.
5. **Delete `hello.txt` by hand, then plan.** The notebook says the file should exist; the site walk (called **refresh**) finds it missing. That is drift, and the plan proposes creating it again.
6. **Change the content in the blueprint.** For a local file the content cannot be edited in place, so the plan shows `-/+`, meaning destroy and then create a replacement. For a file this is harmless. For a database the same symbol means "delete the database and make a new empty one", which is why you always read the plan.

| Symbol in a plan | Meaning |
| --- | --- |
| `+` | create |
| `~` | update in place |
| `-` | destroy |
| `-/+` | destroy, then create a replacement |

### Why the notebook must be shared and locked

By default the state file sits on your laptop. In a team, two people would have two different notebooks, and both might build the same thing or delete each other's work. So teams store state in a **remote backend**, such as a cloud storage bucket, that everyone uses. The backend should support **state locking**, so two `apply` runs cannot write the notebook at the same moment. As of Terraform 1.10, the S3 backend can lock with a lock file in the bucket itself (`use_lockfile = true`).

The notebook also records every attribute, including passwords and keys, in plain text. Never commit it to Git; keep the state bucket encrypted, versioned and access-controlled.

### The other pieces in one sentence each

- A **variable** is an input to your blueprint, like a function parameter (for example the environment name `dev` or `prod`).
- An **output** is a value printed after apply, like a function's return value (for example a bucket's ID).
- A **module** is a folder of `.tf` files you call with inputs, so "a standard secure bucket" is written once and reused.
- When one resource mentions another (`bucket = aws_s3_bucket.reports.id`), Terraform learns that order matters and builds them in the right sequence, running independent ones in parallel.

### How you will use this

- Making every infrastructure change through a pull request that shows the plan, then applying the exact saved plan (`terraform plan -out=tfplan`, then `terraform apply tfplan`).
- Reading every `-/+` line before approving, especially on databases and anything holding data.
- Spotting drift: a scheduled `terraform plan -detailed-exitcode` that returns exit code 2 means reality and code differ.
- Keeping `*.tfstate` out of Git and storing it in a locked, encrypted remote backend.
- Creating a staging copy of production by pointing the same modules at a separate state, instead of clicking it together again.

## Core idea

### The problem IaC solves

Imagine you set up a production environment by hand: a network, two servers, a database, a load balancer, some firewall rules. Six months later you need an identical staging environment. Nobody remembers every checkbox that was ticked. Someone changed a firewall rule at 2 a.m. during an incident and never wrote it down. This slow, invisible divergence is called **configuration drift**, and hand-built servers that nobody dares to touch are called **snowflakes**.

IaC fixes this by making the text files the **source of truth**. Because they live in Git you get history (who changed what and why), code review through pull requests, and the ability to rebuild an environment from scratch with one command.

### Declarative vs imperative

There are two ways to write automation:

| Style | You write | Example tools | Re-running it |
| --- | --- | --- | --- |
| **Imperative** | The steps: "create a VM, then attach a disk" | Bash scripts, AWS CLI calls | May create duplicates unless you add checks |
| **Declarative** | The desired end state: "there is one VM with this disk" | Terraform, OpenTofu, CloudFormation, Pulumi (in code) | Does nothing if reality already matches |

Terraform is declarative. You never say "create" or "delete"; you say what should exist, and Terraform computes the steps. The property that running the same thing twice gives the same result is called **idempotency**.

### The building blocks

- **Provider**: a plugin that knows how to talk to one API, for example `hashicorp/aws`, `hashicorp/google`, `hashicorp/kubernetes`, or `hashicorp/local` (files on your machine). Providers are downloaded from the **Terraform Registry** by `terraform init`.
- **Resource**: one thing Terraform creates and manages, written as `resource "TYPE" "NAME" { ... }`, for example `resource "aws_s3_bucket" "logs" {}`. The pair `aws_s3_bucket.logs` is the resource's **address**.
- **Data source**: something Terraform only reads and does not manage, written `data "TYPE" "NAME" {}`, for example looking up the latest Ubuntu image ID.
- **Variable** (`variable` block): an input to your configuration, like a function parameter.
- **Output** (`output` block): a value printed after apply and readable by other tools, like a function's return value.
- **Local value** (`locals` block): a named expression to avoid repetition.
- **Module**: a folder of `.tf` files used as a reusable unit. The folder you run Terraform in is the **root module**; folders you call from it are **child modules**.

All files ending in `.tf` in one folder are read together, so splitting into `main.tf`, `variables.tf` and `outputs.tf` is only a convention. The language is **HCL** (HashiCorp Configuration Language).

### State: how Terraform remembers

Terraform needs to know which real object corresponds to which resource address. It records this mapping, plus every attribute it knows about each object, in the **state** file (`terraform.tfstate`, a JSON file).

On each plan, Terraform:

1. Reads your configuration (desired state).
2. Reads the state file (what it created last time).
3. **Refreshes**: asks the provider for the current real attributes.
4. Diffs desired against real and proposes actions: create (`+`), update in place (`~`), destroy (`-`), or replace (`-/+`) when an attribute cannot be changed in place.

By default state lives on your laptop. That breaks down in a team: two people would have two different states. The answer is a **remote backend**, such as an S3 bucket, Google Cloud Storage, Azure Blob Storage or HCP Terraform. A backend should support **state locking**, so that two `apply` runs cannot write state at the same time. Since Terraform 1.10 the S3 backend can lock using a lock file in the bucket itself (`use_lockfile = true`); the older DynamoDB-table locking is deprecated.

State often contains secrets (database passwords, private keys) in plain text, so treat the state bucket as sensitive: encryption, versioning, and tight access.

### The workflow

```mermaid
flowchart LR
  W["Write .tf files"] --> I["terraform init"]
  I --> V["terraform validate / fmt"]
  V --> P["terraform plan"]
  P --> R{"Review the diff"}
  R -->|looks right| A["terraform apply"]
  R -->|wrong| W
  A --> S[("Remote state updated")]
  S --> W
```

| Command | What it does |
| --- | --- |
| `terraform init` | Downloads providers and modules, configures the backend. Run once per folder and after adding providers. |
| `terraform fmt` | Rewrites files into the canonical style. |
| `terraform validate` | Checks syntax and types without calling any API. |
| `terraform plan` | Shows what would change. Add `-out=tfplan` to save it. |
| `terraform apply` | Executes a plan (asks for confirmation unless you pass a saved plan file). |
| `terraform destroy` | Deletes everything in the state. |
| `terraform output` | Prints outputs. |
| `terraform state list` | Lists resource addresses in state. |
| `terraform import` / `import` block | Adopts an existing real object into state. |

### Dependencies and the graph

When one resource refers to another (`bucket = aws_s3_bucket.logs.id`), Terraform records an **implicit dependency** and builds a dependency graph. It then creates independent resources in parallel and dependent ones in order. You rarely need `depends_on`; use it only for hidden dependencies Terraform cannot see from references.

### Modules and environments

A module lets you write "a standard S3 bucket with versioning and encryption" once and call it from many places:

```hcl
module "logs_bucket" {
  source = "./modules/bucket"   # local path, Git URL or registry address
  name   = "acme-logs-prod"
}
```

For multiple environments (dev, staging, prod) the most common and least surprising pattern is a separate root folder per environment, each with its own backend and state, all calling the same modules. Terraform **workspaces** (`terraform workspace new staging`) give you several states for one folder, but they make it easy to apply to the wrong environment, so many teams avoid them for anything except short-lived copies.

### Terraform, OpenTofu and alternatives

In 2023 HashiCorp moved Terraform to the Business Source License (BSL). The community forked the last open-source version into **OpenTofu** (Linux Foundation), whose CLI is `tofu` and which is still largely compatible for everyday use. IBM completed its acquisition of HashiCorp in 2025. Other IaC tools: **AWS CloudFormation** and **AWS CDK** (AWS only), **Pulumi** (real programming languages), and **Crossplane** (cloud resources managed from Kubernetes). The concepts on this page (desired state, plan, state, modules) carry over.

## Example

All three examples use Terraform 1.10 or newer (OpenTofu works the same with `tofu` instead of `terraform`).

### 1. Hello Terraform with a local file (no cloud account needed)

The `hashicorp/local` provider manages files on your own disk, which makes it perfect for learning the workflow.

```hcl
# main.tf
terraform {
  required_version = ">= 1.10"
  required_providers {
    local = {
      source  = "hashicorp/local"
      version = "~> 2.5"   # any 2.x from 2.5 upwards
    }
  }
}

resource "local_file" "greeting" {
  filename = "${path.module}/hello.txt"  # path.module = this folder
  content  = "Hello from Terraform\n"
}
```

```bash
terraform init      # downloads the local provider into .terraform/
terraform plan
terraform apply -auto-approve
cat hello.txt
```

Expected output (trimmed):

```text
Terraform will perform the following actions:

  # local_file.greeting will be created
  + resource "local_file" "greeting" {
      + content  = "Hello from Terraform\n"
      + filename = "./hello.txt"
      + id       = (known after apply)
    }

Plan: 1 to add, 0 to change, 0 to destroy.
...
Apply complete! Resources: 1 added, 0 changed, 0 destroyed.
Hello from Terraform
```

Now run `terraform apply` again: it reports `No changes. Your infrastructure matches the configuration.` That is idempotency. Delete `hello.txt` by hand and plan again: Terraform notices the drift and plans to recreate it.

### 2. Variables, for_each and outputs

Typical real configurations take inputs and create several similar resources.

```hcl
# variables.tf
variable "environment" {
  type        = string
  description = "Name of the environment"
  default     = "dev"

  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be dev, staging or prod."
  }
}

variable "services" {
  type    = map(number)          # service name => port
  default = { api = 8080, web = 3000 }
}
```

```hcl
# main.tf (add below the terraform block from example 1)
locals {
  prefix = "acme-${var.environment}"
}

resource "local_file" "service_config" {
  for_each = var.services        # one resource per map entry
  filename = "${path.module}/out/${each.key}.env"
  content  = "SERVICE=${local.prefix}-${each.key}\nPORT=${each.value}\n"
}

output "config_files" {
  value = [for f in local_file.service_config : f.filename]
}
```

```bash
terraform apply -auto-approve -var="environment=staging"
cat out/api.env
terraform state list
```

Expected output (trimmed):

```text
Plan: 2 to add, 0 to change, 0 to destroy.
Apply complete! Resources: 2 added, 0 changed, 0 destroyed.

Outputs:

config_files = [
  "./out/api.env",
  "./out/web.env",
]
SERVICE=acme-staging-api
PORT=8080
local_file.greeting
local_file.service_config["api"]
local_file.service_config["web"]
```

Notice the addresses `local_file.service_config["api"]`. Because `for_each` keys by name, removing `web` from the map deletes only the web file. With `count` (keyed by index 0, 1, 2) removing an item in the middle would shift and recreate everything after it.

Running with `-var="environment=test"` fails at plan time with the validation message, before any change is made.

### 3. Real world: an AWS S3 bucket with remote state

This needs an AWS account and credentials (for example `aws configure` or SSO). First, someone creates the state bucket once (by hand or in a small bootstrap configuration). Then every project points its backend at it.

```hcl
# backend.tf
terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  backend "s3" {
    bucket       = "acme-terraform-state"     # must already exist
    key          = "apps/reports/prod.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true                       # S3-native locking (1.10+)
  }
}

provider "aws" {
  region = "eu-west-1"
  default_tags {
    tags = { ManagedBy = "terraform", Project = "reports" }
  }
}
```

```hcl
# main.tf
resource "aws_s3_bucket" "reports" {
  bucket = "acme-reports-prod-123456"   # globally unique name
}

resource "aws_s3_bucket_versioning" "reports" {
  bucket = aws_s3_bucket.reports.id     # implicit dependency
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_public_access_block" "reports" {
  bucket                  = aws_s3_bucket.reports.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

output "bucket_arn" {
  value = aws_s3_bucket.reports.arn
}
```

```bash
terraform init                 # configures the S3 backend
terraform plan -out=tfplan     # save the exact plan that was reviewed
terraform apply tfplan         # applies exactly that plan, no prompt
```

Expected output (trimmed):

```text
Successfully configured the backend "s3"!
...
Plan: 3 to add, 0 to change, 0 to destroy.
...
aws_s3_bucket.reports: Creation complete after 2s [id=acme-reports-prod-123456]
aws_s3_bucket_versioning.reports: Creation complete after 1s
aws_s3_bucket_public_access_block.reports: Creation complete after 1s

Apply complete! Resources: 3 added, 0 changed, 0 destroyed.

Outputs:

bucket_arn = "arn:aws:s3:::acme-reports-prod-123456"
```

In a team this runs in CI: a pull request triggers `terraform plan` and posts the diff as a comment; merging to `main` runs `terraform apply` on the saved plan. The lock file in the state bucket stops two pipelines from applying at once.

## Pitfalls

- **Committing state or secrets to Git.** `terraform.tfstate` contains every attribute, including passwords. Add `*.tfstate*`, `.terraform/` and `*.tfvars` holding secrets to `.gitignore`, and use a remote encrypted backend. Do commit `.terraform.lock.hcl`, which pins provider versions.
- **Clicking in the console after adopting Terraform.** Manual changes cause drift that the next apply silently reverts. Make all changes through code, and run a scheduled `terraform plan -detailed-exitcode` (exit code 2 means changes) to detect drift.
- **Not reading the plan.** A rename of a resource or a changed immutable attribute shows as `-/+ destroy and then create replacement`. For a database that means data loss. Read every `-/+` line; use `moved` blocks when you rename resources and `lifecycle { prevent_destroy = true }` on precious ones.
- **Using `count` for lists of named things.** Removing one item reindexes the rest and recreates them. Prefer `for_each` with a map or set of strings.
- **Unpinned providers and modules.** A new major provider version (for example AWS provider 5 to 6) can change behaviour. Use version constraints like `~> 6.0` and upgrade deliberately with `terraform init -upgrade`.
- **One giant state for everything.** A single state for network, databases and all apps makes every plan slow and every mistake large. Split by lifetime and ownership (network, data, each app) and pass values between them with outputs or data sources.
- **Editing state by hand.** Use `terraform state mv`, `terraform state rm`, `moved` and `import` blocks instead of editing JSON, and keep versioning enabled on the state bucket so you can roll back.

> **Note:** The plan is the safety net. Always review it, and in automation apply the exact saved plan file (`terraform plan -out=tfplan` then `terraform apply tfplan`) so that what was reviewed is what runs.

## Revision questions

<details>
<summary>What is the difference between declarative and imperative infrastructure automation?</summary>

Imperative automation lists steps to run ("create a VM"); running it twice can create two VMs. Declarative automation describes the desired end state ("one VM exists") and the tool computes the steps, so running it again does nothing if reality already matches. Terraform is declarative.

</details>

<details>
<summary>Why does Terraform need a state file, and why should it be remote in a team?</summary>

State maps each resource address in your code to a real object ID and caches its attributes, so Terraform knows what it manages and can compute a diff. In a team a local file would give each person a different view; a remote backend with locking gives one shared state and prevents two applies from writing it at the same time.

</details>

<details>
<summary>What would happen if you renamed `resource "aws_db_instance" "main"` to `"primary"` and ran apply?</summary>

Terraform sees the old address disappear and a new one appear, so it plans to destroy the old database and create a new empty one. To avoid this, add a `moved { from = aws_db_instance.main  to = aws_db_instance.primary }` block (or use `terraform state mv`) so Terraform knows it is the same object.

</details>

<details>
<summary>When would you choose `for_each` over `count`?</summary>

Use `for_each` whenever the items have stable identities (names, keys). Instances are keyed by those names, so adding or removing one does not affect the others. `count` is fine for "N identical copies" or for an on/off toggle (`count = var.enabled ? 1 : 0`).

</details>

<details>
<summary>What is a provider, and what is a module?</summary>

A provider is a plugin that translates Terraform resources into API calls for one platform (AWS, Kubernetes, GitHub). A module is a folder of Terraform files that you call with inputs and that returns outputs, used to package and reuse a set of resources.

</details>

<details>
<summary>Practical: write a resource that creates `notes/readme.txt` with your name, and an output that prints its path.</summary>

```hcl
resource "local_file" "readme" {
  filename = "${path.module}/notes/readme.txt"
  content  = "Written by me\n"
}

output "readme_path" {
  value = local_file.readme.filename
}
```

Then `terraform init && terraform apply`.

</details>

<details>
<summary>How do you detect drift in a scheduled job?</summary>

Run `terraform plan -detailed-exitcode`. Exit code 0 means no changes, 2 means the real infrastructure differs from the code (or the code has unapplied changes), and 1 means an error. Alert on exit code 2.

</details>

## Related

- [[aws-core]]
- [[ci-cd-pipelines]]
- [[kubernetes-basics]]
- [[security-devsecops]]
- [[git-workflows]]
