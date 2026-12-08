---
title: "AWS IAM and VPC networking"
summary: "Who can do what and who can reach what in AWS: IAM users, roles, JSON policies, least privilege and STS assume-role, plus VPC subnets, route tables, internet and NAT gateways, and security groups versus network ACLs."
parent: aws-core
order: 20
level: intermediate
tags: [devops, aws, iam, vpc, security, networking]
updated: 2026-12-08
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

## Explained simply

Picture an office building. **IAM** is the keycard system: every person or service gets a card (a role session) that opens only particular doors (policies), and temporary visitor cards expire at the end of the day (STS). The rule is "no card, no entry", and a "banned" stamp (explicit deny) beats any permission. Giving everyone a master key is the opposite of least privilege.

The **VPC** is the building's floor plan and security staff. **Subnets** are floors. The reception floor (public subnet) has a door to the street, the **internet gateway**. Back-office floors (private subnets) have no street door; staff who need the outside make requests through the mailroom (**NAT gateway**), which sends the letter and hands the reply back, but never lets a stranger in. A **security group** is a guard at each office door with a guest list that remembers who walked in, so their reply may leave without a fresh check (stateful). A **network ACL** is a barrier at each floor's lift that checks every direction separately (stateless).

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
