---
title: "AWS core services"
summary: "The handful of AWS services almost every system uses and how they fit together: IAM for who can do what, VPC for networking, EC2, ECS and Lambda for compute, S3 for files, and RDS for databases."
parent: null
order: 80
level: intermediate
tags: [aws, cloud]
updated: 2026-12-09
sources:
  - https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html
  - https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
  - https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html
  - https://docs.aws.amazon.com/ec2/
  - https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html
  - https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html
  - https://docs.aws.amazon.com/lambda/latest/dg/welcome.html
  - https://docs.aws.amazon.com/AmazonECS/latest/developerguide/Welcome.html
  - https://docs.aws.amazon.com/cli/latest/userguide/
  - https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html
---

## TL;DR

AWS has hundreds of services, but most applications are built from a small core. **IAM** decides who may call which API. A **VPC** is your private network, split into public and private **subnets** across **Availability Zones**. You run code on **EC2** (virtual machines), **ECS** or EKS (containers), or **Lambda** (functions, no servers to manage). You keep files in **S3** (object storage) and relational data in **RDS** (managed databases). A typical web app is a load balancer in public subnets, containers or VMs in private subnets, an RDS database in private subnets, and S3 for uploads, all glued together by IAM roles.

## Explained simply

### The problem, before any jargon

You have built a web app on your laptop: some code, a database, and a folder of user uploads. To put it online you need computers that stay on, a network that lets visitors in but keeps the database hidden, somewhere safe to store files, backups, and a way to stop anyone (including your own app if it is hacked) from doing more than it should.

**AWS** (Amazon Web Services) rents you all of these as services you create and control through APIs, the web console or the `aws` command-line tool. There are hundreds of services, which is overwhelming, but most applications use the same small core: **IAM** for permissions, **VPC** for networking, **EC2**, **ECS** or **Lambda** to run code, **S3** for files and **RDS** for the database. Learn how those five fit together and the rest is variations.

### The picture to keep in your head

Think of renting space in a huge business park.

- A **Region** is a city, such as `eu-west-1` (Ireland). Your resources live in one Region unless you copy them elsewhere. **Availability Zones (AZs)** are separate buildings in that city, each with its own power and network. Keeping copies in at least two AZs means one building failing does not take you down.
- A **VPC** (Virtual Private Cloud) is your fenced-off plot with its own private address range, written as a **CIDR block** such as `10.0.0.0/16`. **Subnets** are rooms, each inside one building (AZ). A **public subnet** has a door to the street, the **Internet Gateway**. A **private subnet** has no street door: staff inside can send post out through a mailroom, the **NAT Gateway**, but strangers cannot walk in.
- A **security group** is a bouncer at each door with a guest list, such as "let in port 5432 only from the app's security group". It is **stateful**: if a request is let in, its reply is let out automatically.
- **IAM** (Identity and Access Management) is the badge system. Every action in AWS is an API call, such as `s3:GetObject`, and IAM decides yes or no. A **role** is a visitor badge handed out for a few hours to a person, a server or a function, instead of a permanent key that could be copied and leaked. A **policy** is a JSON list of what a badge allows.
- For running code: **EC2** is renting an empty office and furnishing it yourself (a virtual machine, you install and patch everything). **ECS on Fargate** is a serviced desk: bring your container, everything else is provided. **Lambda** is a freelancer paid by the millisecond who appears only when a task arrives (up to 15 minutes per run).
- **S3** is a warehouse of labelled boxes: each file is an **object** stored in a **bucket** under a **key** such as `reports/2026/12.csv`. **RDS** is a managed filing department for a relational database (PostgreSQL, MySQL and others) whose staff take nightly backups and can keep a twin in another building (**Multi-AZ**).

### Step by step: one upload through a typical app

A user uploads a profile photo to a standard setup: a load balancer in public subnets, app containers and an RDS database in private subnets, an S3 bucket, and a Lambda that makes thumbnails.

1. **DNS.** The browser looks up the app's domain in **Route 53** (AWS's DNS) and gets the address of the **Application Load Balancer (ALB)**.
2. **Into the VPC.** The ALB sits in public subnets in two AZs. Its security group allows port 443 from anywhere. It forwards the request to a healthy app container in a private subnet.
3. **The app needs to save the file.** The container runs with an IAM role. When it calls `s3:PutObject` on `arn:aws:s3:::photos-bucket/uploads/*`, IAM evaluates its policies (see the next section). Allowed, so the photo is stored.
4. **The app records it in the database.** It connects to RDS on port 5432. The database's security group allows that port only from the app's security group, so nothing on the internet can even reach it.
5. **An event fires.** S3 emits "object created", which triggers the Lambda thumbnailer. Lambda has its own role that may read `uploads/*` and write `thumbs/*`, nothing else.
6. **The reply goes back.** The security groups let the responses out because they are stateful. The user sees "upload complete".
7. **If one AZ fails**, the ALB sends traffic to containers in the other AZ, and RDS Multi-AZ fails over to its standby.

| Hop | Who is allowed | Enforced by |
| --- | --- | --- |
| Internet to ALB | Anyone on 443 | ALB security group |
| ALB to app | Only the ALB | App security group |
| App to RDS | Only the app, port 5432 | DB security group |
| App to S3 | Only `PutObject` on `uploads/*` | IAM role policy |
| Lambda to S3 | Read `uploads/*`, write `thumbs/*` | Lambda's IAM role |

### How IAM decides yes or no

Three rules, applied to every API call:

1. Everything is **denied by default**.
2. An explicit `"Effect": "Allow"` in an attached policy grants access, matching the **action**, the **resource** (named by its **ARN**, Amazon Resource Name) and any conditions.
3. An explicit `"Effect": "Deny"` anywhere always wins over any Allow.

So if the app's role allows `s3:PutObject` on `uploads/*` and it tries `s3:DeleteObject`, the answer is no, because nothing allows it. That is **least privilege**: grant only what each workload needs, so a compromised container can do little damage. Humans should sign in through **IAM Identity Center** with short-lived credentials, and the original sign-up account (the **root user**) gets MFA and is locked away.

### Who is responsible for what

Under the **shared responsibility model**, AWS secures the buildings, hardware and its services ("security of the cloud"). You are responsible for your settings, data, permissions and patching your own EC2 machines ("security in the cloud"). A public bucket or an overly broad policy is your mistake, not AWS's.

### Picking where code runs

- Want full control of the operating system or special hardware: EC2.
- Have a container and want no servers to manage: ECS on Fargate.
- Run short, event-driven tasks or spiky APIs: Lambda.
- Team already standardised on Kubernetes: EKS.

### How to spot problems early

- `aws sts get-caller-identity` shows which account and identity you are really using; an `assumed-role` ARN means short-lived credentials, which is good.
- A policy with `"Action": "*"` and `"Resource": "*"`: far too broad.
- A database or app server with a public IP: it should be in a private subnet.
- Everything in one AZ: one outage takes it all down.
- Resources "missing": check the Region selector or `AWS_REGION`.
- Unexpected bill: NAT Gateways, idle load balancers, public IPv4 addresses and forgotten instances. Set an **AWS Budgets** alert on day one.

## Core idea

### Global structure: Regions and Availability Zones

- A **Region** is a geographic area such as `eu-west-1` (Ireland) or `us-east-1` (N. Virginia). Most resources live in one Region, and data stays there unless you copy it.
- An **Availability Zone (AZ)** is one or more separate data centres within a Region, with independent power and networking (`eu-west-1a`, `eu-west-1b`...). Spreading resources across at least two AZs is the basic way to survive a data-centre failure.
- A few services are **global**: IAM, Route 53 (DNS), CloudFront (CDN).

Under the **shared responsibility model**, AWS secures the physical infrastructure and the services themselves ("security of the cloud"); you are responsible for your configuration, data, access rules and patching your own VMs ("security in the cloud").

### IAM: identity and access

Every AWS action is an API call, such as `s3:GetObject` or `ec2:RunInstances`, and **IAM (Identity and Access Management)** decides whether the caller is allowed.

- **Root user**: the email you signed up with. All-powerful; lock it away with MFA and never use it day to day.
- **IAM user**: a long-lived identity with a password and/or **access keys**. Now discouraged for humans; long-lived keys leak.
- **IAM Identity Center** (formerly AWS SSO): the recommended way for humans to sign in, getting short-lived credentials.
- **Role**: an identity with no permanent credentials that is **assumed** by someone or something trusted, receiving temporary credentials from **STS** (Security Token Service). EC2 instances, Lambda functions, ECS tasks and CI pipelines (via OIDC) should all use roles.
- **Policy**: a JSON document listing `Effect` (Allow or Deny), `Action`, `Resource` and optional `Condition`. Attached to an identity (identity-based) or a resource such as a bucket (resource-based).

Evaluation rule: everything is **denied by default**; an explicit `Allow` grants access; an explicit `Deny` anywhere always wins. Aim for **least privilege**: grant only the actions and resources actually needed.

A resource is identified by an **ARN** (Amazon Resource Name), e.g. `arn:aws:s3:::my-bucket/reports/*`.

### VPC: your private network

A **VPC (Virtual Private Cloud)** is an isolated network with an IP range you choose (a **CIDR block** such as `10.0.0.0/16`; see [[networking-basics]]).

| Building block | What it is |
| --- | --- |
| **Subnet** | A slice of the VPC range inside one AZ, e.g. `10.0.1.0/24` |
| **Route table** | Rules saying where traffic from a subnet goes |
| **Internet Gateway (IGW)** | Connects the VPC to the internet |
| **Public subnet** | Its route table sends `0.0.0.0/0` to the IGW, so resources with public IPs are reachable |
| **Private subnet** | No route to the IGW; not reachable from the internet |
| **NAT Gateway** | Lets private resources make outbound connections (to download updates) without being reachable inbound |
| **Security group** | A **stateful** firewall attached to an instance or network interface; allow rules only; replies are allowed automatically |
| **Network ACL** | A **stateless** firewall at subnet level with allow and deny rules; rarely needed beyond defaults |
| **VPC endpoint** | Private connection from the VPC to AWS services like S3 without going via the internet |

Security groups can reference each other ("allow port 5432 from the `app` security group"), which is cleaner than listing IP addresses.

### Compute: EC2, ECS, Lambda

| Service | You manage | Billing | Good for |
| --- | --- | --- | --- |
| **EC2** (Elastic Compute Cloud) | VM, OS, patching, scaling | Per second while running, by **instance type** (e.g. `t3.micro`, `m7g.large`) | Full control, legacy apps, special hardware |
| **ECS** (Elastic Container Service) on **Fargate** | Container images and task definitions | Per vCPU and GB of memory per second | Containerised services without managing servers |
| **EKS** (Elastic Kubernetes Service) | Kubernetes workloads; AWS runs the control plane | Per cluster hour plus nodes | Teams standardised on [[kubernetes-basics]] |
| **Lambda** | Just function code | Per request and per GB-second of execution | Event-driven tasks, APIs with spiky traffic, glue |

EC2 key terms: an **AMI** (Amazon Machine Image) is the disk template an instance boots from; **EBS** (Elastic Block Store) volumes are its network-attached disks; **user data** is a script run on first boot; an **Auto Scaling group** keeps a desired number of instances across AZs. ECS key terms: a **task definition** describes containers (image, CPU, memory, env); a **service** keeps N tasks running behind a load balancer. Lambda functions run for at most 15 minutes, with 128 MB to 10,240 MB of memory, and are triggered by events (an HTTP request, an S3 upload, a queue message, a schedule).

An **Application Load Balancer (ALB)** spreads HTTP(S) traffic across instances, tasks or Lambdas in several AZs, with health checks.

### Storage and databases: S3, EBS, RDS

- **S3** (Simple Storage Service) stores **objects** (files plus metadata) in **buckets**, addressed by a **key** such as `reports/2026/12.csv`. Practically unlimited capacity, objects up to 5 TB, designed for eleven nines of durability, and strongly consistent reads after writes. **Storage classes** (Standard, Intelligent-Tiering, Glacier...) trade access speed for price. New buckets block public access by default; keep it that way and share via **presigned URLs** or CloudFront.
- **EBS** is a disk for one EC2 instance in one AZ. **EFS** is a shared network file system for many instances.
- **RDS** (Relational Database Service) runs PostgreSQL, MySQL, MariaDB, Oracle or SQL Server for you: provisioning, patching, automated backups with **point-in-time recovery**, and **Multi-AZ** standby replicas for failover. **Aurora** is AWS's own MySQL- and PostgreSQL-compatible engine. **DynamoDB** is the main managed NoSQL key-value database.

### How it fits together

```mermaid
flowchart TB
  U["Users"] --> R53["Route 53 DNS"]
  R53 --> ALB["Application Load Balancer"]
  subgraph VPC["VPC 10.0.0.0/16"]
    subgraph PUB["Public subnets, 2 AZs"]
      ALB
      NAT["NAT Gateway"]
    end
    subgraph PRIV["Private subnets, 2 AZs"]
      APP["ECS tasks or EC2"]
      DB[("RDS Multi-AZ")]
    end
  end
  ALB --> APP
  APP -->|"SG allows 5432"| DB
  APP -->|"IAM role"| S3[("S3 bucket")]
  APP --> NAT
  NAT --> IGW["Internet Gateway"]
  S3 -->|"object created event"| L["Lambda thumbnailer"]
```

Supporting services you will meet immediately: **CloudWatch** (metrics, logs, alarms; see [[monitoring-alerting]]), **CloudTrail** (audit log of every API call), **Secrets Manager** and **SSM Parameter Store** (configuration and secrets), **ECR** (container image registry), **SQS** and **SNS** (queues and notifications), and **AWS Organizations** (multiple accounts, one per environment, is the recommended structure).

## Example

These use **AWS CLI v2** with credentials configured (`aws configure sso` is recommended). They create real resources, which may cost a little outside the free allowances, so clean up at the end of each. Replace `123456789012` and bucket names with your own.

### 1. Who am I, and a first S3 bucket

```bash
aws sts get-caller-identity                   # which account and identity am I using?
export AWS_REGION=eu-west-1
BUCKET=learnbook-demo-$RANDOM                 # bucket names are globally unique

aws s3 mb s3://$BUCKET
echo "hello s3" > hello.txt
aws s3 cp hello.txt s3://$BUCKET/notes/hello.txt
aws s3 ls s3://$BUCKET --recursive
aws s3 presign s3://$BUCKET/notes/hello.txt --expires-in 300   # temporary download link
```

Expected output:

```text
{
    "UserId": "AROAEXAMPLE:tapan",
    "Account": "123456789012",
    "Arn": "arn:aws:sts::123456789012:assumed-role/AWSReservedSSO_Admin_abc/tapan"
}
make_bucket: learnbook-demo-21817
upload: ./hello.txt to s3://learnbook-demo-21817/notes/hello.txt
2026-12-06 10:15:02          9 notes/hello.txt
https://learnbook-demo-21817.s3.eu-west-1.amazonaws.com/notes/hello.txt?X-Amz-Algorithm=...
```

The `assumed-role` ARN shows you are using short-lived role credentials, which is what you want. Anyone with the presigned URL can download that one object for 5 minutes, while the bucket itself stays private. Clean up: `aws s3 rb s3://$BUCKET --force`.

### 2. A Lambda function with a least-privilege role

First the role. The **trust policy** says who may assume it (the Lambda service); the attached managed policy lets it write logs to CloudWatch.

```bash
cat > trust.json <<'EOF'
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Service": "lambda.amazonaws.com" },
    "Action": "sts:AssumeRole"
  }]
}
EOF
aws iam create-role --role-name hello-lambda-role \
  --assume-role-policy-document file://trust.json --query Role.Arn --output text
aws iam attach-role-policy --role-name hello-lambda-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
```

Then the function:

```python
# app.py
import json, os

def handler(event, context):
    name = event.get("name", "world")
    return {"message": f"hello {name}", "region": os.environ["AWS_REGION"]}
```

```bash
zip function.zip app.py
sleep 10   # new roles take a few seconds to propagate
aws lambda create-function --function-name hello \
  --runtime python3.13 --handler app.handler \
  --role arn:aws:iam::123456789012:role/hello-lambda-role \
  --zip-file fileb://function.zip --query State --output text
aws lambda wait function-active-v2 --function-name hello
aws lambda invoke --function-name hello \
  --cli-binary-format raw-in-base64-out \
  --payload '{"name": "Tapan"}' out.json
cat out.json
```

Expected output:

```text
arn:aws:iam::123456789012:role/hello-lambda-role
Pending
{
    "StatusCode": 200,
    "ExecutedVersion": "$LATEST"
}
{"message": "hello Tapan", "region": "eu-west-1"}
```

The function's print output and errors appear in CloudWatch Logs under `/aws/lambda/hello`. Clean up: `aws lambda delete-function --function-name hello`, then detach the policy and `aws iam delete-role --role-name hello-lambda-role`.

### 3. An EC2 web server in the default VPC with a security group

This shows VPC, security groups, AMIs and user data working together.

```bash
VPC=$(aws ec2 describe-vpcs --filters Name=is-default,Values=true \
  --query 'Vpcs[0].VpcId' --output text)
# Latest Amazon Linux 2023 AMI, looked up from a public SSM parameter
AMI=$(aws ssm get-parameter \
  --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 \
  --query Parameter.Value --output text)

SG=$(aws ec2 create-security-group --group-name web-demo \
  --description "HTTP from anywhere" --vpc-id $VPC --query GroupId --output text)
aws ec2 authorize-security-group-ingress --group-id $SG \
  --protocol tcp --port 80 --cidr 0.0.0.0/0          # only port 80, no SSH

cat > userdata.sh <<'EOF'
#!/bin/bash
dnf install -y nginx
echo "hello from $(hostname)" > /usr/share/nginx/html/index.html
systemctl enable --now nginx
EOF

ID=$(aws ec2 run-instances --image-id $AMI --instance-type t3.micro \
  --security-group-ids $SG --user-data file://userdata.sh \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=web-demo}]' \
  --query 'Instances[0].InstanceId' --output text)
aws ec2 wait instance-status-ok --instance-ids $ID      # takes a couple of minutes
IP=$(aws ec2 describe-instances --instance-ids $ID \
  --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)
curl -s http://$IP
```

Expected output:

```text
hello from ip-172-31-20-15.eu-west-1.compute.internal
```

The default VPC's subnets are public, so the instance got a public IP; the security group allows only port 80 in. In a real system the instance would sit in a private subnet behind an ALB, and you would connect for maintenance with **SSM Session Manager** instead of opening SSH. Clean up: `aws ec2 terminate-instances --instance-ids $ID`, wait for termination, then `aws ec2 delete-security-group --group-id $SG`.

In practice you would declare all of this with [[infrastructure-as-code]] rather than CLI commands; the CLI is great for learning and inspecting.

## Pitfalls

- **Using the root user or long-lived access keys.** Leaked keys in Git are the most common AWS breach. Enable MFA on root, use IAM Identity Center for people and roles (with OIDC for CI) for machines, and never commit keys.
- **Policies with `"Action": "*"` and `"Resource": "*"`.** Convenient and dangerous. Start from AWS managed policies or IAM Access Analyzer's generated policies, then narrow to specific actions and ARNs.
- **Making S3 buckets public to share files.** Keep Block Public Access on; use presigned URLs or CloudFront with origin access control.
- **Databases in public subnets.** RDS should be in private subnets with a security group that only allows the app's security group on the database port.
- **Single-AZ everything.** One AZ outage takes you down. Use at least two AZs for load balancers, app instances and RDS Multi-AZ for production.
- **Surprise bills.** NAT Gateways, idle load balancers, public IPv4 addresses (charged per hour since 2024), forgotten instances and data transfer between AZs or to the internet add up. Set an **AWS Budgets** alert on day one, tag resources, and delete experiments.
- **Wrong Region.** Resources "disappear" when your CLI or console is pointed at another Region. Set `AWS_REGION` or a profile default and check the console's Region selector.

> **Note:** IAM is deny by default and an explicit Deny always wins. Give every workload its own role with only the permissions it needs, and you have removed most of the ways an AWS account gets compromised.

## Revision questions

<details>
<summary>What is the difference between a Region and an Availability Zone, and why does it matter?</summary>

A Region is a geographic area containing several Availability Zones; an AZ is one or more isolated data centres with independent power and networking. Deploying across at least two AZs lets your system survive the loss of one data centre without leaving the Region.

</details>

<details>
<summary>What makes a subnet "public" in AWS?</summary>

Its route table has a route for `0.0.0.0/0` to an Internet Gateway. Instances in it also need a public IP to be reachable. A private subnet has no such route and reaches the internet outbound only through a NAT Gateway.

</details>

<details>
<summary>Why should an EC2 instance or Lambda function use an IAM role instead of access keys?</summary>

A role provides temporary credentials that rotate automatically and never need to be stored on disk or in code. Access keys are long-lived, can leak, and must be rotated manually.

</details>

<details>
<summary>What is the difference between a security group and a network ACL?</summary>

A security group is stateful (replies are allowed automatically), supports allow rules only, and attaches to network interfaces. A network ACL is stateless (you must allow both directions), supports allow and deny rules, and applies to a whole subnet.

</details>

<details>
<summary>When would you choose Lambda over ECS on Fargate?</summary>

Lambda suits short (under 15 minutes), event-driven or very spiky workloads where you want zero idle cost and no servers. ECS on Fargate suits long-running services, steady traffic, custom runtimes, or anything that needs longer execution or more control over the container.

</details>

<details>
<summary>What would happen if a policy allowed `s3:*` on a bucket but another attached policy denied `s3:DeleteObject`?</summary>

Deleting objects is refused, because an explicit Deny always overrides any Allow. All other S3 actions on that bucket remain allowed.

</details>

<details>
<summary>Practical: write an IAM policy that lets an app read and write objects only under the `uploads/` prefix of bucket `acme-media`.</summary>

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:GetObject", "s3:PutObject"],
    "Resource": "arn:aws:s3:::acme-media/uploads/*"
  }]
}
```

</details>

## Related

- [[infrastructure-as-code]]
- [[networking-basics]]
- [[kubernetes-basics]]
- [[monitoring-alerting]]
- [[security-devsecops]]
- [[backend/system-design]]
