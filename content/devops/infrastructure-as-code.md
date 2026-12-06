---
title: "Infrastructure as code with Terraform"
summary: "Describe servers, networks and buckets in text files, then let Terraform work out what to create, change or delete. Covers providers, resources, variables, state, modules and the plan/apply workflow."
parent: null
order: 60
level: intermediate
tags: [terraform]
updated: 2026-12-06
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

## Explained simply

Think of Terraform as an architect with a clipboard.

1. Your `.tf` files are the **blueprint**: "the house has three bedrooms and one garage".
2. The state file is the architect's **inventory notebook**: "I built bedroom A, bedroom B and the garage; here are their serial numbers".
3. When you change the blueprint to four bedrooms, the architect walks the site (refresh), checks the notebook, and writes a **to-do list** (the plan): "build one more bedroom". It does not knock the house down and start again.
4. Only when you sign the to-do list (apply) do the builders start.
5. If two architects worked from two different notebooks, they would both build the fourth bedroom. That is why the notebook lives in one shared place with a lock on it (remote backend with locking).

If somebody sneaks in and paints a wall by hand, the next walk-around notices the difference and the plan proposes painting it back. That is drift detection.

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
