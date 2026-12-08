---
title: "Cloud cost management and FinOps"
summary: "How cloud billing works and how to keep it under control: cost drivers (compute, storage, egress), right-sizing, reserved instances and savings plans, spot, tagging, budgets and alerts, and the FinOps practice of shared accountability."
parent: aws-core
order: 30
level: intermediate
tags: [devops, aws, cost, finops]
updated: 2026-12-08
sources:
  - https://docs.aws.amazon.com/cost-management/latest/userguide/what-is-costmanagement.html
  - https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html
  - https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances.html
  - https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html
  - https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
  - https://www.finops.org/framework/
---

## TL;DR

Cloud is billed by usage, which makes it cheap to start and easy to overspend. Bills are dominated by **compute**, **storage**, **data transfer out (egress)** and managed services, and most waste comes from idle or oversized resources. Cut cost by **right-sizing**, buying **Savings Plans or reserved capacity** for steady load, using **spot** for interruptible work, **tagging** everything so spend has an owner, and setting **budgets and alerts**. **FinOps** is the team practice that makes engineers, finance and product share responsibility for this.

## Core idea

### How cloud billing works

In the on-premises world you buy servers up front (**capital expenditure**, CapEx). In the cloud you pay as you go (**operating expenditure**, OpEx): every resource has a **unit price** multiplied by **usage**. Your bill is a sum of many small meters.

- **Compute** is billed per second or hour of an instance, per vCPU and GB-second of a container (Fargate) or per request and GB-second of a function (see [[serverless-lambda]]).
- **Storage** is billed per GB-month, by storage class, plus request counts for object stores.
- **Data transfer** has three directions that matter: traffic **into** AWS is generally free; traffic **out to the internet (egress)** is billed per GB after a small free allowance; traffic **between Availability Zones or Regions** is billed too.
- **Managed services** bill by size and time (a database instance, a NAT gateway, a load balancer) *plus* usage (GB processed, requests).
- **Support plan, marketplace, licences** add on top.

A mistake that surprises beginners: many resources cost money **even when idle**, such as a running instance with no traffic, an unattached EBS volume, an Elastic IP not in use (public IPv4 addresses now cost money by the hour), a NAT gateway or a load balancer.

### The big cost drivers

| Driver | What to watch | Typical fix |
| --- | --- | --- |
| **Compute** | Oversized or always-on instances, dev environments running 24/7 | Right-size, schedule off-hours, Savings Plans, spot, Graviton (Arm) instances |
| **Storage** | Old snapshots, unattached volumes, everything in the hot tier, no lifecycle rules | Lifecycle policies, Intelligent-Tiering, delete orphaned volumes |
| **Egress / data transfer** | Traffic to the internet, cross-AZ and cross-Region chatter, NAT gateway per-GB charge | CDN (CloudFront), VPC endpoints, keep chatty services in one AZ where acceptable |
| **Databases** | Over-provisioned instances, Multi-AZ in dev, long backup retention | Right-size, Aurora Serverless or smaller dev tiers, reserved instances |
| **Observability** | Verbose logs, high-cardinality metrics kept forever | Log levels, sampling, retention limits (see [[logging-stack]]) |

Compute is usually the biggest line, and network and storage the most often *forgotten* ones. For networking specifics see [[aws-vpc-iam]].

### Pricing models for compute

AWS (like other clouds) sells the same capacity at different commitments:

| Model | How it works | Discount vs on-demand | Trade-off |
| --- | --- | --- | --- |
| **On-demand** | Pay by the second, no commitment | 0% (baseline) | Most flexible and most expensive |
| **Savings Plans** | Commit to a spend per hour (e.g. 10 USD/hour) for 1 or 3 years. **Compute Savings Plans** apply across instance families, Regions, Fargate and Lambda; **EC2 Instance Savings Plans** are cheaper but tied to a family and Region | Up to roughly 66-72% | Commitment even if usage falls |
| **Reserved Instances (RI)** | Older model: reserve a specific instance configuration for 1 or 3 years, mainly still used for RDS and similar | Up to roughly 70%+ | Less flexible than Savings Plans for EC2 |
| **Spot Instances** | Use spare capacity at a steep discount; AWS may reclaim with a **two-minute warning** | Up to roughly 90% | Interruptions: only for fault-tolerant work |

Exact discounts vary by instance, Region, term and payment option (all upfront, partial, none), so check the pricing page and the AWS Pricing Calculator for your case. A common strategy: cover the **steady baseline** (the minimum usage you always run) with Savings Plans, handle **variable load** with on-demand and autoscaling, and run **batch, CI and stateless workers** on spot.

### Right-sizing

**Right-sizing** means matching resource size to actual need. Studies repeatedly show that many instances use under 20% of their CPU. The process:

1. Collect utilisation data (CPU, memory, network) over at least two weeks, covering peaks. Memory needs the CloudWatch agent, as EC2 does not report it by default.
2. Use **AWS Compute Optimizer** or Cost Explorer's rightsizing recommendations.
3. Move down one size or switch family (for example to Graviton instances with better price-performance) and watch the metrics.
4. Repeat. Right-sizing is continuous, not a one-off project.

For containers, set accurate CPU and memory **requests** ([[kubernetes-basics]]) and use autoscaling, because over-requested pods waste node capacity.

### Tagging and cost allocation

A **tag** is a key-value label on a resource, such as `team=payments`, `env=prod`, `app=checkout`. Tags are how a single shared bill is split into per-team or per-product costs (**showback**: show teams their cost, **chargeback**: actually bill them).

- Activate **cost allocation tags** in the Billing console; tags only appear in cost reports after activation, and are not retroactive.
- Agree on a small mandatory set (owner, environment, application, cost centre) and enforce it with **tag policies**, **SCPs** or IaC defaults (see [[infrastructure-as-code]]).
- Resources without tags are "unallocated" spend; track that percentage as a KPI.
- For accounts, use **AWS Organizations** with one account per environment or team and consolidated billing, which also pools usage for volume and commitment discounts.

### Visibility, budgets and alerts

- **Cost Explorer**: graphs and filters of spend by service, tag, account and Region, with forecasts.
- **AWS Budgets**: set a monthly cost, usage or Savings Plan coverage budget and get an alert at thresholds (for example 80% actual and 100% forecast) by email or SNS, and optionally trigger actions.
- **Cost Anomaly Detection**: machine-learning alerts on unusual daily spend, which catches a runaway loop within a day instead of at month end.
- **Cost and Usage Report (CUR)** and **Data Exports**: the most detailed line-item data, queried with Athena or a BI tool.
- **Free Tier**: new accounts get limited free usage, and since 2025 new accounts also receive credits. Read the current terms, and set a budget on day one.

### FinOps: the practice

**FinOps** (Cloud Financial Operations) is a culture and operating model, defined by the FinOps Foundation, where engineering, finance and business teams manage cloud value together. Its cycle has three phases:

```mermaid
flowchart LR
  I["Inform<br/>visibility, allocation,<br/>forecasting"] --> O["Optimize<br/>right-size, commit,<br/>remove waste"]
  O --> P["Operate<br/>governance, automation,<br/>review cadence"]
  P --> I
```

Principles: teams own their usage, data is accessible and timely, decisions are driven by business value (not only the lowest price), and everyone collaborates. Practical outputs are **unit economics** (cost per customer, per order or per 1,000 requests), monthly cost reviews, and engineering metrics that include cost. The goal is not the smallest bill but the best return per dollar.

```mermaid
flowchart TB
  B["Cloud bill"] --> T{"Tagged?"}
  T -->|"Yes"| A["Allocated to team and product"]
  T -->|"No"| U["Unallocated: fix tagging"]
  A --> R["Review: trend, anomalies,<br/>unit cost"]
  R --> D["Action: right-size,<br/>commit, delete"]
  D --> B
```

## Explained simply

Cloud billing is like running a household with utilities and subscriptions. **On-demand** is paying the taxi fare each trip: flexible, expensive if you commute daily. A **Savings Plan** is a monthly transit pass: you commit for a year, and each ride costs far less, but you pay even on weeks you stay home. **Spot** is a ride-share seat that is nearly free but the driver may drop you off after two minutes' notice, so only use it if you are happy to finish the journey later.

**Right-sizing** is noticing you rented a ten-seat van to drive one person. **Egress** is the toll you pay every time something leaves the building. **Idle resources** are lights left on in empty rooms, and **tags** are the sticky notes saying whose room it is, so you know who to ask before turning the lights off. **Budgets and alerts** are the bank texting you when your spending passes a limit, and **FinOps** is the household meeting where everyone looks at the bill together instead of one person finding out at the end of the month.

## Example

You need **AWS CLI v2**, and permission to use Cost Explorer (`ce:*`), Budgets and tagging APIs. The Cost Explorer API charges a small fee (around 0.01 USD) per paginated request, so avoid running it in loops. Replace `123456789012` and the email address.

### 1. Find out where the money goes

```bash
# Last month's spend grouped by service, sorted from highest to lowest
START=$(date -d "$(date +%Y-%m-01) -1 month" +%Y-%m-%d)   # first day of last month (GNU date)
END=$(date +%Y-%m-01)                                      # first day of this month, exclusive
aws ce get-cost-and-usage \
  --time-period Start=$START,End=$END \
  --granularity MONTHLY \
  --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=SERVICE \
  --query 'ResultsByTime[0].Groups[].[Keys[0],Metrics.UnblendedCost.Amount]' \
  --output text | sort -k2 -nr | head -5
```

Expected output (values are illustrative):

```text
Amazon Elastic Compute Cloud - Compute     412.8830
Amazon Relational Database Service         198.2010
EC2 - Other                                 96.4410
Amazon Virtual Private Cloud                71.0920
Amazon Simple Storage Service               33.5070
```

`EC2 - Other` covers EBS, NAT gateway data and data transfer, and `Amazon Virtual Private Cloud` often means NAT and public IPv4 charges. Those two lines are the typical "hidden" network costs. Re-run grouped by `Key=USAGE_TYPE` to see exactly which usage type (for example `NatGateway-Bytes`) drives them.

### 2. Tag resources and set a monthly budget with alerts

```bash
# Tag an instance and a volume with an owner and environment (both keys must match your policy)
aws ec2 create-tags --resources i-0abc123def456 vol-0123abcd4567ef89 \
  --tags Key=team,Value=payments Key=env,Value=prod Key=app,Value=checkout

# Activate "team" and "env" as cost allocation tags (takes up to 24 hours to show in reports)
# (run in the management or payer account; the Cost Explorer API is global, use us-east-1)
aws ce update-cost-allocation-tags-status --region us-east-1 \
  --cost-allocation-tags-status TagKey=team,Status=Active TagKey=env,Status=Active

# A 500 USD monthly budget: alert at 80% of actual spend and at 100% of forecast
cat > budget.json <<'EOF'
{ "BudgetName": "monthly-total", "BudgetType": "COST", "TimeUnit": "MONTHLY",
  "BudgetLimit": { "Amount": "500", "Unit": "USD" } }
EOF
cat > notifications.json <<'EOF'
[
 { "Notification": { "NotificationType": "ACTUAL", "ComparisonOperator": "GREATER_THAN",
     "Threshold": 80, "ThresholdType": "PERCENTAGE" },
   "Subscribers": [{ "SubscriptionType": "EMAIL", "Address": "ops@example.com" }] },
 { "Notification": { "NotificationType": "FORECASTED", "ComparisonOperator": "GREATER_THAN",
     "Threshold": 100, "ThresholdType": "PERCENTAGE" },
   "Subscribers": [{ "SubscriptionType": "EMAIL", "Address": "ops@example.com" }] }
]
EOF
aws budgets create-budget --account-id 123456789012 \
  --budget file://budget.json --notifications-with-subscribers file://notifications.json
aws budgets describe-budgets --account-id 123456789012 \
  --query 'Budgets[].[BudgetName,BudgetLimit.Amount]' --output text
```

Expected output:

```text
monthly-total   500.0
```

You will get emails when real spend passes 400 USD and when the month's forecast is predicted to exceed 500 USD. Forecast alerts need a few weeks of history on a new account before they fire.

### 3. Find waste: unattached volumes and low-CPU instances

```bash
# Unattached EBS volumes still cost money every month ("available" means not in use)
aws ec2 describe-volumes --filters Name=status,Values=available \
  --query 'Volumes[].[VolumeId,Size,VolumeType,CreateTime]' --output table

# Average CPU of one instance over 14 days; under ~10% suggests it is oversized
aws cloudwatch get-metric-statistics --namespace AWS/EC2 --metric-name CPUUtilization \
  --dimensions Name=InstanceId,Value=i-0abc123def456 \
  --start-time "$(date -u -d '14 days ago' +%FT%TZ)" --end-time "$(date -u +%FT%TZ)" \
  --period 86400 --statistics Average Maximum \
  --query 'sort_by(Datapoints,&Timestamp)[].[Timestamp,Average,Maximum]' --output text | tail -3
```

Expected output (illustrative):

```text
-------------------------------------------------
|                DescribeVolumes                |
+---------------------+-----+------+------------+
|  vol-0aa11bb22cc33  | 200 | gp3  | 2026-03-02 |
+---------------------+-----+------+------------+
2026-12-06T00:00:00Z    6.2    21.4
2026-12-07T00:00:00Z    5.8    19.9
2026-12-08T00:00:00Z    6.5    24.1
```

A 200 GB gp3 volume attached to nothing is pure waste: snapshot it if needed, then delete it. An instance averaging about 6% CPU with a 24% peak is a right-sizing candidate: try one size smaller, and check memory too before changing. For a safe route to savings, use Compute Optimizer: `aws compute-optimizer get-ec2-instance-recommendations` (after opting in).

## Pitfalls

- **Committing too early.** Buying a 3-year Savings Plan for load you have not measured locks you in. Right-size first, commit to the stable baseline only, and start with 1 year or 70-80% of the baseline.
- **Using spot for the wrong workload.** A database or single-instance service on spot will be interrupted. Use it for stateless, retryable, checkpointed work, diversify instance types, and handle the two-minute notice.
- **Forgetting data transfer.** Cross-AZ chatter, internet egress and NAT gateway processing are billed per GB. Use VPC gateway endpoints for S3 and DynamoDB, a CDN for public content, and check architecture diagrams for expensive paths.
- **Untagged or inconsistently tagged resources.** You cannot act on spend you cannot attribute. Enforce tags in IaC and with policies; remember that tag keys are case-sensitive and cost allocation tags need activating.
- **Budgets without owners.** An alert nobody reads is no control. Send alerts to a shared channel or on-call route, add anomaly detection, and make each team responsible for its own budget.
- **Optimising the price, not the value.** Shutting down something to save money can hurt reliability or revenue. Compare cost against unit economics and SLOs (see [[sre-incidents]]).
- **Leaving experiments running.** Forgotten dev clusters and snapshots add up. Schedule shutdown of non-prod, set TTL tags, and clean up with scripts or IaC `destroy`.

> **Note:** Pricing, free-tier rules and discount ranges change often, and they differ by Region and service. Treat any numbers here as illustrations and confirm them on the official pricing pages or the AWS Pricing Calculator before making commitments.

## Revision questions

<details>
<summary>Name the main categories of cloud cost and one way to reduce each.</summary>

Compute (right-size, Savings Plans, spot, schedule off), storage (lifecycle rules, cheaper tiers, delete orphans), data transfer and egress (CDN, VPC endpoints, fewer cross-AZ or cross-Region calls), and managed services (right-size, remove idle load balancers, NAT gateways and databases).

</details>

<details>
<summary>Compare on-demand, Savings Plans and spot.</summary>

On-demand has no commitment and the highest price. Savings Plans trade a 1 or 3 year hourly spend commitment for discounts of up to roughly two-thirds, suiting steady baseline load. Spot uses spare capacity for the deepest discounts, but instances can be reclaimed with two minutes' notice, so it fits fault-tolerant, stateless or batch work.

</details>

<details>
<summary>What is right-sizing and how do you do it safely?</summary>

Matching instance size to measured usage. Gather at least two weeks of CPU, memory and network data including peaks, use Compute Optimizer or Cost Explorer recommendations, reduce one size at a time, and monitor performance after each change.

</details>

<details>
<summary>Why are tags important for cost management, and what is a common gotcha?</summary>

Tags let you allocate a shared bill to teams, products and environments (showback or chargeback). The gotcha is that tags must be activated as cost allocation tags in Billing, and only apply to usage after activation, so activate them early and enforce a standard set.

</details>

<details>
<summary>What does FinOps add beyond cutting costs?</summary>

It is a cross-functional practice (Inform, Optimize, Operate) where engineering, finance and product share ownership of cloud spend, measure unit economics, and decide using business value, not only minimal cost.

</details>

<details>
<summary>How would you stop a surprise bill from a runaway workload?</summary>

Set AWS Budgets with actual and forecast alerts, enable Cost Anomaly Detection, put alarms on usage drivers (invocations, NAT bytes), and use per-account separation and service quotas to limit the blast radius.

</details>

## Related

- [[aws-core]] for the services that generate the bill
- [[aws-vpc-iam]] for NAT gateways, endpoints and transfer paths
- [[serverless-lambda]] for pay-per-use compute and memory tuning
- [[infrastructure-as-code]] for enforcing tags and tearing down environments
- [[container-registries-artifacts]] for lifecycle rules on registry storage
- [[monitoring-alerting]] for alarms and dashboards
- [[kubernetes-basics]] for resource requests and autoscaling
