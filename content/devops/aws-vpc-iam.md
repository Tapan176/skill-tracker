---
title: "AWS IAM and VPC networking"
summary: "Who can do what and who can reach what in AWS: IAM users, roles, JSON policies, least privilege and STS assume-role, plus VPC subnets, route tables, internet and NAT gateways, and security groups versus network ACLs."
parent: aws-core
order: 20
level: intermediate
tags: [devops, aws, iam, vpc, security, networking]
updated: 2026-12-09
sources:
  - https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
  - https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html
  - https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html
  - https://docs.aws.amazon.com/vpc/latest/userguide/how-it-works.html
  - https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html
  - https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html
---

## TL;DR

Two questions secure almost everything in AWS. **IAM** answers "who is allowed to call which API on which resource", using identities (users, roles) and JSON **policies**, with temporary credentials from **STS** and a default of deny. A **VPC** answers "which network traffic can reach which resource", using subnets, route tables, gateways, and two firewalls: stateful **security groups** and stateless **network ACLs**. Get least privilege and private subnets right and you have most of AWS security.

## Explained simply

### The problem, before any jargon

An AWS account can hold servers, databases, file storage and hundreds of other services, all controlled by calling AWS over the internet. Two different things can go wrong.

First, the wrong *caller* can do something: a leaked password lets a stranger delete your storage, or a test script with too many rights wipes production. Second, the wrong *traffic* can arrive: your database is reachable from the whole internet, and someone guesses its password.

AWS handles these with two separate systems. **IAM** (Identity and Access Management) decides who may call which AWS operation on which thing. A **VPC** (Virtual Private Cloud) decides which network packets can reach which machine. A request often has to pass both, and mixing them up is a common source of confusion: a perfect firewall does not stop someone with stolen admin keys, and perfect permissions do not hide a database that is open to the world.

### The picture to keep in your head

Think of an office building.

**IAM is the keycard system.**

- Every person or program presents a card. A **user** is a permanent named card, with a password or long-lived **access keys** (a key ID plus a secret). A **role** is a card with no permanent secret: someone trusted borrows it for a while.
- **STS** (Security Token Service) is the front desk that hands out those borrowed cards. They are **temporary credentials** that expire, by default after 1 hour (anywhere from 15 minutes to 12 hours).
- A **policy** is the list printed on the card of which doors it opens. It is a small JSON document naming an **Effect** (Allow or Deny), **Actions** (operations such as `s3:GetObject`, "read a file from S3 storage") and **Resources** (which specific things, written as an **ARN**, Amazon's long ID string).
- The building rule is "no listed door, no entry" (**implicit deny**), and a "banned" stamp (**explicit Deny**) beats any permission.
- **Least privilege** means each card opens only the doors that job needs.

**The VPC is the floor plan and the guards.**

- The VPC is your private building inside one AWS Region, with its own address range such as `10.0.0.0/16` (about 65,000 private addresses).
- **Subnets** are floors, each a slice of that range in one data centre (an **Availability Zone**).
- A **route table** is the signage on a floor saying where each kind of traffic goes.
- The **internet gateway** is the street door. A **public subnet** is a floor whose signage points to the street door. A **private subnet** has no such sign.
- A **NAT gateway** is the mailroom on the ground floor: private floors can send letters out (download updates) and get the reply, but strangers cannot walk in.
- A **security group** is a guard at each office door with a guest list. It remembers who went in, so replies can leave without a new check (**stateful**).
- A **network ACL** is a barrier at each floor's lift that checks traffic in each direction separately, with no memory (**stateless**).

The analogy breaks in one place: a security group's guest list can name *another group of offices* ("anyone from the app servers") instead of addresses, which real guards cannot do. That feature is the main reason security groups are so useful.

### Step by step: one web request through both systems

Setup: a shop website. A load balancer sits in a public subnet `10.0.1.0/24`, app servers in a private subnet `10.0.11.0/24`, a PostgreSQL database in an isolated subnet `10.0.21.0/24`. The app runs with a role called `ReportsReader` whose policy allows `s3:GetObject` on `arn:aws:s3:::learnbook-reports/reports/*` and nothing else.

**The network path (VPC):**

1. A customer's browser connects to the load balancer on port 443. The public subnet's route table has `0.0.0.0/0 -> internet gateway`, so the traffic can come in.
2. The load balancer's security group allows port 443 from `0.0.0.0/0` (anyone). Pass.
3. The load balancer forwards to an app server on port 8080. The app security group allows 8080 *only from the load balancer's security group*. Pass. A packet from the internet straight to the app server would fail here, and also has no route.
4. The app queries the database on port 5432. The database security group allows 5432 only from the app security group. Pass. Because security groups are stateful, the query results flow back without any extra rule.

**The permission path (IAM):** the app now wants a report file from S3.

| Request | Explicit Deny? | Any Allow? | Result |
| --- | --- | --- | --- |
| `s3:GetObject` on `reports/q4.csv` | no | yes, the role policy | allowed |
| `s3:DeleteObject` on `reports/q4.csv` | no | no | implicit deny |
| `s3:GetObject` on `invoices/a.csv` | no | no (wrong prefix) | implicit deny |

5. The app does not hold any permanent key. When it started, it received temporary role credentials from STS; the AWS SDK refreshes them before they expire.
6. Suppose an attacker steals those credentials. They can read reports for at most an hour and cannot delete or read anything else. That is least privilege paying off.

### How AWS decides on a permission

Every request goes through the same short ladder:

1. Start at **deny**.
2. If any policy that applies has a matching explicit Deny, stop: denied.
3. Organisation-wide guardrails (**SCPs**) and per-identity ceilings (**permissions boundaries**) must also allow it. They never grant anything themselves.
4. Some policy must say Allow: either one attached to the caller (**identity-based**) or one attached to the resource, like a bucket policy (**resource-based**).
5. No Allow found: denied.

Assuming a role needs two yeses: the role's **trust policy** must name you as someone allowed to borrow it, and your own policy must allow `sts:AssumeRole`.

### Public, private and isolated in one sentence each

- **Public subnet**: route to the internet gateway and public IP addresses; for load balancers and NAT gateways.
- **Private subnet**: no route in from the internet; outbound only through a NAT gateway; for app servers.
- **Isolated subnet**: no default route at all; for sensitive databases.

"Public" is decided by the route table, not by a checkbox on the subnet.

### How you will use this

- Writing a policy: name exact actions and ARNs, never `"Action": "*"` with `"Resource": "*"`, then test it with the policy simulator.
- Giving code or CI access to AWS: attach a role (or use OIDC federation from your CI system) instead of pasting access keys into config.
- Debugging "Access Denied": look for an explicit Deny, an SCP or a boundary, then check whether any Allow actually matches the ARN.
- Debugging "connection timed out": check the route table first, then the security groups on both ends, then the network ACL.
- Opening a database: allow its port from the app's security group ID, never from `0.0.0.0/0`.
- Reviewing costs: NAT gateways bill per hour and per GB (as of December 2026), so S3 traffic is often sent through a free gateway endpoint instead.

## Core idea

This topic zooms into two parts of [[aws-core]]. Keep them separate in your head: IAM controls *API permissions* (can this caller delete that bucket), while the VPC controls *network reachability* (can this packet reach that database port). A request often has to pass both.

## Part 1: IAM

### Identities

- **Root user**: the account owner login. Protect with MFA, create no access keys for it and use it only for the few tasks that require it.
- **IAM user**: a named identity with long-lived credentials (password, **access keys**). Long-lived keys leak into repos and laptops, so prefer the alternatives below for people and workloads.
- **IAM group**: a collection of users that share policies. Groups cannot be assumed or nested.
- **IAM role**: an identity with no password or keys of its own. A trusted principal **assumes** it and gets temporary credentials. Roles are used by AWS services (Lambda, ECS tasks, EC2 instance profiles), by CI systems through OIDC federation, by people via IAM Identity Center, and for cross-account access.
- **Principal**: whoever makes the request: a user, a role session, a service or an account.

### Policies: the JSON permission language

A **policy** is a JSON document. Each **statement** has:

| Element | Meaning |
| --- | --- |
| `Effect` | `Allow` or `Deny` |
| `Action` | API operations, e.g. `s3:GetObject`; wildcards like `s3:Get*` allowed |
| `Resource` | **ARN**s the actions apply to, e.g. `arn:aws:s3:::my-bucket/*` |
| `Condition` | Optional tests: source IP, MFA present, resource tags, time, requested Region |
| `Principal` | Only in resource-based and trust policies: who the statement applies to |

Policy types you will meet:

- **Identity-based**: attached to a user, group or role. Can be **AWS managed** (maintained by AWS), **customer managed** (yours, reusable and versioned) or **inline** (embedded in one identity, avoid).
- **Resource-based**: attached to a resource such as an S3 bucket, SQS queue or KMS key, naming who may use it. These can grant cross-account access directly.
- **Trust policy**: the resource-based policy on a role saying *who may assume it*.
- **Permissions boundary**: a ceiling on what an identity-based policy can grant.
- **Service control policy (SCP)**: an AWS Organizations guardrail that limits what any identity in a member account can do, even the account admin. It never grants permissions by itself.
- **Session policy**: a further restriction passed when assuming a role.

### How AWS decides: evaluation logic

1. Everything starts as an **implicit deny**.
2. If any applicable policy contains an **explicit Deny** that matches, the request is denied, final.
3. Otherwise, the request needs an **Allow** from the relevant policies (and it must also pass SCPs and permissions boundaries if present).
4. No matching Allow means denied.

For a request within one account, an identity policy Allow *or* a resource policy Allow is enough. Across accounts, both sides must allow it.

```mermaid
flowchart TD
  A["API request"] --> B{"Explicit Deny<br/>anywhere?"}
  B -->|"Yes"| X["DENIED"]
  B -->|"No"| C{"SCP and boundary<br/>allow it?"}
  C -->|"No"| X
  C -->|"Yes"| D{"Identity or resource<br/>policy Allow?"}
  D -->|"No"| X
  D -->|"Yes"| OK["ALLOWED"]
```

### Least privilege

**Least privilege** means granting only the permissions needed, on only the resources needed, for only as long as needed. Practical ways to reach it:

- Start narrow and widen as needed; do not start with `AdministratorAccess` and plan to tighten later.
- Name specific actions and ARNs instead of `"Action": "*"` or `"Resource": "*"`.
- Use **conditions** such as `aws:RequestedRegion`, `aws:PrincipalTag` or `aws:MultiFactorAuthPresent`.
- Use **IAM Access Analyzer** to generate a policy from CloudTrail activity and to find unused permissions and externally shared resources.
- Prefer roles and short-lived credentials over access keys; rotate and delete unused keys.
- Separate environments into separate accounts under AWS Organizations.

### STS and assume-role

**STS (Security Token Service)** issues temporary credentials: an access key ID, a secret key and a **session token**, valid for 15 minutes up to 12 hours (the role's maximum, default 1 hour). To use a role, a principal calls `sts:AssumeRole` with the role ARN. AWS checks two things: the role's **trust policy** must allow the caller, and the caller's own policy must allow `sts:AssumeRole`.

```mermaid
sequenceDiagram
  participant D as Developer or CI
  participant S as STS
  participant R as Role trust policy
  participant A as AWS service
  D->>S: AssumeRole with role ARN
  S->>R: Is this principal trusted
  R-->>S: Yes
  S-->>D: Temporary credentials (expire)
  D->>A: API call signed with temp credentials
  A-->>D: Allowed by the role permissions
```

Common patterns: **cross-account roles** (an account B role trusts account A), a **service role** (a Lambda or ECS task role trusts the service), **OIDC federation** (GitHub Actions presents a signed token to `sts:AssumeRoleWithWebIdentity`, so no secret is stored; see [[ci-cd-pipelines]]), and **IAM Identity Center** for human sign-in. For cross-account access by third parties, add an **ExternalId** condition to stop the "confused deputy" problem.

## Part 2: VPC networking

### Building blocks

A **VPC (Virtual Private Cloud)** is your own isolated network inside one Region, with an IPv4 **CIDR block** such as `10.0.0.0/16` (see [[networking-basics]]). Inside it:

- **Subnet**: a slice of the VPC range that lives in exactly one Availability Zone, e.g. `10.0.1.0/24`. Reserve space by planning ranges in advance; AWS keeps 5 addresses per subnet.
- **Route table**: a list of destination-to-target rules attached to subnets. The local rule `10.0.0.0/16 -> local` always exists and lets resources in the VPC talk to each other.
- **Internet gateway (IGW)**: the VPC's door to the public internet, horizontally scaled and free of hourly charge.
- **NAT gateway**: sits in a *public* subnet and lets private resources start outbound connections (software updates, third-party APIs) while blocking inbound connections from the internet. It bills hourly plus per GB processed.
- **Elastic IP**: a static public IPv4 address you own until you release it.
- **VPC endpoints**: private paths to AWS services. A **gateway endpoint** (S3 and DynamoDB) adds a route and is free; an **interface endpoint** (most other services, via PrivateLink) creates a network interface in your subnet and bills hourly.

### Public versus private subnets

The terms describe routing, not a setting on the subnet:

- A **public subnet** has a route `0.0.0.0/0 -> igw-...` *and* its instances have public IPs. Put load balancers and NAT gateways here.
- A **private subnet** has no route to the IGW. Put application servers and databases here. For outbound access add `0.0.0.0/0 -> nat-...`.
- An **isolated subnet** has no default route at all, reachable only inside the VPC or through endpoints. Suitable for sensitive databases.

A resilient layout repeats this in at least two AZs.

```mermaid
flowchart TB
  NET(("Internet")) --- IGW["Internet gateway"]
  subgraph VPC["VPC 10.0.0.0/16"]
    subgraph PUB["Public subnet 10.0.1.0/24"]
      ALB["Load balancer"]
      NAT["NAT gateway"]
    end
    subgraph PRIV["Private subnet 10.0.11.0/24"]
      APP["App servers"]
    end
    subgraph DBS["Isolated subnet 10.0.21.0/24"]
      DB[("Database")]
    end
  end
  IGW --- ALB
  ALB --> APP
  APP --> DB
  APP --> NAT
  NAT --> IGW
```

### Security groups versus network ACLs

| | **Security group** | **Network ACL** |
| --- | --- | --- |
| Attached to | Network interface (instance, ENI, load balancer, Lambda in VPC) | Subnet |
| State | **Stateful**: replies to allowed traffic are automatically allowed | **Stateless**: you must allow return traffic (ephemeral ports 1024-65535) explicitly |
| Rules | Allow only | Allow and Deny |
| Evaluation | All rules together | Numbered rules in order, first match wins |
| Default | Deny all inbound, allow all outbound | Default NACL allows everything |
| Reference other groups | Yes (`source: sg-app`) | No, CIDRs only |

Use security groups as your main tool and chain them: the load balancer group accepts 443 from the world, the app group accepts 8080 only from the load balancer group, and the database group accepts 5432 only from the app group. Reach for NACLs only for coarse subnet-wide blocks, such as denying a known-bad IP range, since security groups cannot deny.

### Reaching private resources

You rarely SSH to a private instance through a public bastion host any more. Use **SSM Session Manager** (no inbound ports, access governed by IAM), a VPN, or **AWS Client VPN**. For connecting VPCs, use **VPC peering** (one-to-one, no overlapping CIDRs) or **Transit Gateway** (hub-and-spoke for many VPCs).

## Example

The examples use **AWS CLI v2** and `jq`. Use a sandbox account, replace `123456789012` with your account ID, and clean up afterwards.

### 1. A least-privilege policy and role for one bucket prefix

```bash
cat > policy.json <<'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadReportsOnly",
      "Effect": "Allow",
      "Action": ["s3:GetObject"],
      "Resource": "arn:aws:s3:::learnbook-reports/reports/*"
    },
    {
      "Sid": "ListReportsPrefix",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::learnbook-reports",
      "Condition": { "StringLike": { "s3:prefix": ["reports/*"] } }
    }
  ]
}
EOF
aws iam create-policy --policy-name ReportsReadOnly \
  --policy-document file://policy.json --query Policy.Arn --output text
```

Expected output:

```text
arn:aws:iam::123456789012:policy/ReportsReadOnly
```

The first statement allows reading objects only under `reports/`. The second allows listing, but only for that prefix. Because everything else is implicitly denied, this identity cannot delete, write or read other prefixes. Test it before attaching with `aws iam simulate-principal-policy` (see Example 2).

### 2. Assume a role and use its temporary credentials

```bash
# Trust policy: let principals in this account that are allowed sts:AssumeRole use the role
cat > trust.json <<'EOF'
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::123456789012:root" },
    "Action": "sts:AssumeRole",
    "Condition": { "Bool": { "aws:MultiFactorAuthPresent": "true" } }
  }]
}
EOF
aws iam create-role --role-name ReportsReader \
  --assume-role-policy-document file://trust.json --max-session-duration 3600
aws iam attach-role-policy --role-name ReportsReader \
  --policy-arn arn:aws:iam::123456789012:policy/ReportsReadOnly

# Ask STS for temporary credentials and export them for this shell
CREDS=$(aws sts assume-role \
  --role-arn arn:aws:iam::123456789012:role/ReportsReader \
  --role-session-name demo --duration-seconds 900 \
  --serial-number arn:aws:iam::123456789012:mfa/me --token-code 123456 \
  --query Credentials --output json)
export AWS_ACCESS_KEY_ID=$(echo "$CREDS" | jq -r .AccessKeyId)
export AWS_SECRET_ACCESS_KEY=$(echo "$CREDS" | jq -r .SecretAccessKey)
export AWS_SESSION_TOKEN=$(echo "$CREDS" | jq -r .SessionToken)   # required for temp creds
aws sts get-caller-identity --query Arn --output text
```

Expected output:

```text
arn:aws:sts::123456789012:assumed-role/ReportsReader/demo
```

The `assumed-role/.../demo` ARN proves you now act as the role. The credentials stop working after 15 minutes. Unset the three variables to return to your own identity. Dry-run a policy without assuming anything:

```bash
aws iam simulate-principal-policy \
  --policy-source-arn arn:aws:iam::123456789012:role/ReportsReader \
  --action-names s3:GetObject s3:DeleteObject \
  --resource-arns arn:aws:s3:::learnbook-reports/reports/q4.csv \
  --query 'EvaluationResults[].[EvalActionName,EvalDecision]' --output text
```

```text
s3:GetObject    allowed
s3:DeleteObject implicitDeny
```

### 3. Build a VPC with public and private subnets

```bash
export AWS_REGION=eu-west-1
VPC=$(aws ec2 create-vpc --cidr-block 10.0.0.0/16 --query Vpc.VpcId --output text)
PUB=$(aws ec2 create-subnet --vpc-id $VPC --cidr-block 10.0.1.0/24 \
  --availability-zone eu-west-1a --query Subnet.SubnetId --output text)
PRIV=$(aws ec2 create-subnet --vpc-id $VPC --cidr-block 10.0.11.0/24 \
  --availability-zone eu-west-1a --query Subnet.SubnetId --output text)

IGW=$(aws ec2 create-internet-gateway --query InternetGateway.InternetGatewayId --output text)
aws ec2 attach-internet-gateway --internet-gateway-id $IGW --vpc-id $VPC

# A custom route table for the public subnet: default route to the IGW
RT=$(aws ec2 create-route-table --vpc-id $VPC --query RouteTable.RouteTableId --output text)
aws ec2 create-route --route-table-id $RT --destination-cidr-block 0.0.0.0/0 --gateway-id $IGW
aws ec2 associate-route-table --route-table-id $RT --subnet-id $PUB   # now $PUB is public

# Security groups chained: DB accepts 5432 only from the app group
APP=$(aws ec2 create-security-group --group-name app --description app --vpc-id $VPC \
  --query GroupId --output text)
DB=$(aws ec2 create-security-group --group-name db --description db --vpc-id $VPC \
  --query GroupId --output text)
aws ec2 authorize-security-group-ingress --group-id $DB --protocol tcp --port 5432 \
  --source-group $APP        # reference by group, not by IP

aws ec2 describe-route-tables --route-table-ids $RT \
  --query 'RouteTables[0].Routes[].[DestinationCidrBlock,GatewayId]' --output text
```

Expected output:

```text
10.0.0.0/16     local
0.0.0.0/0       igw-0abc123example
```

`$PRIV` keeps the VPC main route table, which has only the `local` route, so it is private. To give it outbound internet, create a NAT gateway in `$PUB` and add `0.0.0.0/0 -> nat-...` to the private route table (this costs money by the hour). Clean up in reverse order: delete security groups, disassociate and delete the route table, detach and delete the IGW, delete subnets, then `aws ec2 delete-vpc --vpc-id $VPC`.

## Pitfalls

- **Wildcard policies.** `"Action": "*", "Resource": "*"` makes a leaked credential a full account takeover. Write specific actions and ARNs and use Access Analyzer to trim excess.
- **Long-lived access keys.** Keys in code, CI variables or laptops get stolen. Use roles, Identity Center and OIDC federation; if a key must exist, rotate it and monitor `LastUsed`.
- **Forgetting that Deny wins and boundaries cap.** A grant that "should work" may be blocked by an SCP, a permissions boundary or a resource policy. Debug with the policy simulator and CloudTrail's `errorMessage`.
- **Calling a subnet "private" but giving it a route to the IGW.** The route table decides. Check route tables and avoid auto-assigning public IPs in private subnets.
- **Security group too open.** `0.0.0.0/0` on SSH or a database port is the classic breach. Reference other security groups, use SSM instead of SSH, and scan with AWS Config rules.
- **One NAT gateway for everything, or none.** A single NAT in one AZ is a failure point and cross-AZ data is billed; one per AZ is resilient but costs more. Use S3 and DynamoDB **gateway endpoints** to avoid NAT charges for that traffic.
- **Overlapping CIDR blocks.** Peering and Transit Gateway cannot join VPCs with overlapping ranges. Plan an address scheme before creating the first VPC.

> **Note:** A new AWS account has a default VPC with public subnets in every AZ. It is fine for experiments but not for production. Create your own VPC with private subnets and keep databases out of public subnets.

## Revision questions

<details>
<summary>What is the difference between an IAM user and an IAM role, and why prefer roles?</summary>

A user has permanent credentials tied to one identity. A role has none; a trusted principal assumes it and receives temporary STS credentials that expire. Roles remove long-lived secrets, work for services and CI, and give cross-account access, so they are the recommended default.

</details>

<details>
<summary>Describe how AWS evaluates a request against policies.</summary>

The request starts as implicitly denied. Any matching explicit Deny wins immediately. Otherwise, the request must be allowed by an Allow in an applicable identity-based or resource-based policy, and must also fit within SCPs and permissions boundaries. If nothing allows it, it is denied.

</details>

<details>
<summary>What two policies are involved when a role is assumed?</summary>

The role's trust policy (a resource-based policy) must name the caller as a permitted principal for `sts:AssumeRole`, and the caller's own identity policy must allow `sts:AssumeRole` on that role (for cross-account, both sides must allow). The role's permission policies then define what the session can do.

</details>

<details>
<summary>What makes a subnet public?</summary>

Its route table has a default route (`0.0.0.0/0`) to an internet gateway, and its resources have public IP addresses. A private subnet lacks that route; it may reach the internet outbound through a NAT gateway placed in a public subnet.

</details>

<details>
<summary>Compare security groups and network ACLs.</summary>

Security groups are stateful, attach to network interfaces, support allow rules only and can reference other groups. NACLs are stateless, attach to subnets, support allow and deny rules evaluated in numbered order, and need explicit rules for return traffic.

</details>

<details>
<summary>How would you let a private database accept connections only from the application tier?</summary>

Put the database in a private or isolated subnet and give it a security group whose only inbound rule allows the database port from the application's security group ID, not from a CIDR range.

</details>

## Related

- [[aws-core]] for the overall service map
- [[serverless-lambda]] for execution roles and VPC-attached functions
- [[networking-basics]] for CIDR, routing and ports
- [[security-devsecops]] for wider security practice
- [[infrastructure-as-code]] for defining VPCs and policies in Terraform or CDK
- [[cloud-cost-finops]] for NAT and data-transfer costs
