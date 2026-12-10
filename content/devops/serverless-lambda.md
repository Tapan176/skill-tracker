---
title: "Serverless and AWS Lambda"
summary: "Run code without managing servers: how AWS Lambda handlers, triggers, cold starts, concurrency, layers and limits work, how API Gateway exposes functions over HTTP, how to deploy with SAM, CDK or Serverless Framework, and when serverless fits."
parent: aws-core
order: 10
level: intermediate
tags: [devops, aws, serverless, lambda]
updated: 2026-12-09
sources:
  - https://docs.aws.amazon.com/lambda/latest/dg/welcome.html
  - https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
  - https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html
  - https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api.html
  - https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html
  - https://docs.aws.amazon.com/cdk/v2/guide/home.html
---

## TL;DR

**Serverless** means you ship code and the cloud provider runs it, scales it and bills you only while it executes. **AWS Lambda** is the core service: you upload a function, attach a **trigger** (an HTTP request, a queue message, a file upload, a schedule), and AWS starts a copy of your code whenever an event arrives. **API Gateway** puts an HTTPS front door on functions, and tools like **SAM**, **CDK** and the **Serverless Framework** deploy everything from a template. It is excellent for spiky, event-driven work and a poor fit for long-running or latency-critical steady load.

## Explained simply

### The problem, before any jargon

Say you build a small service: when a user uploads a photo, make a thumbnail. Traditionally you would rent a server, install an operating system, keep it patched, and leave it running all day. But uploads are bursty: nothing for hours, then 300 in a minute after a marketing email. If the server is small, the burst overwhelms it. If it is big, you pay for an idle machine most of the day. Either way, you spend time looking after a computer instead of writing the thumbnail code.

**Serverless** flips this around. Servers still exist, but the cloud provider owns them entirely. You hand over just your code and say "run this whenever X happens". The provider starts as many copies as needed, stops them when the work dries up, and bills you only for the time your code actually runs. **AWS Lambda** is Amazon's service for this.

### The picture to keep in your head

Think of a catering company instead of your own restaurant kitchen.

- **The recipe card** is your **function**: your code plus a few settings (how much memory it gets, how long it may run, which language). The specific piece of code the caterer calls first is the **handler**, written like `app.handler` (file `app.py`, function `handler`).
- **The order ticket** is the **event**: a small JSON document describing what happened, such as "photo `cat.jpg` uploaded to bucket `photos`" or "GET request to `/hello?name=Tapan`".
- **Whatever sends orders in** is a **trigger**: an HTTP request, a file landing in S3 storage, a message in a queue, a timer.
- **A cook who turns up for an order** is an **execution environment**: a small isolated sandbox where your code runs. Each cook handles **one order at a time**.
- **The first order after a quiet spell** is slow because the cook has to arrive, put on an apron and fetch ingredients before cooking. That set-up time is a **cold start**. While the cook is still there, the next order is quick (a **warm** start). After a while with no orders, the cook goes home.
- **How many cooks are working at the same moment** is **concurrency**. Ten simultaneous orders need ten cooks.
- **The front desk taking phone orders** is **API Gateway**, the service that gives your function an HTTPS web address and passes each web request in as an event.
- **The caterer's permission slip**, saying which cupboards a cook may open, is the function's **execution role**: an AWS IAM role listing the AWS actions the code is allowed to perform. The code never carries its own long-lived passwords.

Where the analogy breaks: real cooks keep nothing between orders unless you plan for it, but Lambda environments *do* keep whatever your code set up before the handler (loaded libraries, database clients) for as long as they stay warm. That is a feature you should use.

### Step by step: one quiet morning, one burst

A `/hello` function sits behind API Gateway with 256 MB of memory.

1. **09:00:00, request A arrives.** No environment exists. Lambda creates a sandbox, downloads the code, starts Python and runs the top-level code (imports, client setup). This is the **Init** phase: 212 ms. Then the handler runs: 3 ms. The user waits about 215 ms. The log line for this request shows `Init Duration: 212.4 ms`, the sign of a cold start.
2. **09:00:20, request B arrives.** The environment from A is idle and warm. Lambda skips Init and runs only the handler: about 1.4 ms. No `Init Duration` in the log.
3. **09:00:21, three requests arrive at the same instant.** One warm environment exists, but it can serve only one request at a time. Lambda creates two more. One request is fast; two pay a cold start. Concurrency is now 3.
4. **Quiet again.** After several idle minutes, AWS freezes and eventually discards the environments. The next request is cold again.

| Request | Environment | Init | Handler | Cold? |
| --- | --- | --- | --- | --- |
| A | new #1 | 212 ms | 3 ms | yes |
| B | reused #1 | none | 1.4 ms | no |
| burst 1 | reused #1 | none | ~1.5 ms | no |
| burst 2 | new #2 | ~210 ms | ~3 ms | yes |
| burst 3 | new #3 | ~210 ms | ~3 ms | yes |

The lesson: do expensive set-up once, outside the handler, so warm calls skip it. If cold starts hurt, keep the package small, pick a fast-starting language, or pay for **provisioned concurrency** (environments kept initialised and waiting).

### How much concurrency, and what does it cost?

A handy rule: **concurrency ≈ requests per second × average duration in seconds**. 100 requests per second at 200 ms each is 100 × 0.2 = **20** environments busy at once. Every function in an AWS Region shares one pool, 1,000 by default. **Reserved concurrency** gives one function a fixed slice of that pool, which both guarantees it capacity and caps it, for instance so a burst cannot open 1,000 connections to your database. Beyond the limit, web callers get a **throttle** error (HTTP 429).

Billing has two parts: a small charge per request, and a charge for memory multiplied by run time, in **GB-seconds**. One million requests a month at 200 ms with 256 MB (0.25 GB) is 1,000,000 × 0.2 × 0.25 = **50,000 GB-seconds**, well inside the monthly free tier of 400,000 GB-seconds and one million requests (as of December 2026). More memory also gives more CPU, so a bigger setting can finish faster and sometimes cost less.

### Three ways an event can arrive

- **Synchronous**: the caller waits for the answer (API Gateway). If it fails, the caller decides whether to retry.
- **Asynchronous**: Lambda accepts the event and replies "got it" immediately (S3 uploads, SNS). If your code fails, Lambda retries twice, then can send the event to a **dead-letter queue** for inspection.
- **Polling**: Lambda reads batches from a queue or stream (SQS, Kinesis) and hands them to your function.

Because retries happen, the same event can arrive twice. Handlers should be **idempotent**: processing an event twice must not, say, charge a customer twice.

### Limits that shape the design

A single run may last at most **15 minutes**. Memory ranges from 128 MB to 10,240 MB. Synchronous requests and responses are capped at 6 MB. Shared libraries can be packaged once as a **layer** and attached to several functions. You describe all of this in code with tools such as **AWS SAM**, **AWS CDK** or the **Serverless Framework**, rather than clicking in the console.

### When you will meet this

- Webhooks, small APIs and prototypes with spiky or low traffic, where paying nothing when idle matters.
- Reacting to things: a file uploaded, a message queued, a nightly schedule.
- Log lines starting `REPORT RequestId:`; the `Init Duration` field tells you a cold start happened.
- A 429 or throttling alarm during a traffic spike: concurrency hit its limit.
- Design reviews where the job takes longer than 15 minutes, runs at a steady high volume, or needs very predictable latency. Those usually belong on containers or servers instead.

## Core idea

### What "serverless" means

Servers still exist. "Serverless" means *you* do not provision, patch or scale them. Compare the three levels of abstraction from [[aws-core]]:

| Model | You manage | You pay for |
| --- | --- | --- |
| VM (EC2) | OS, patches, scaling, capacity | Every second the VM runs, busy or idle |
| Containers (ECS/Fargate, [[kubernetes-basics]]) | Images, task sizing, scaling rules | Allocated CPU and memory while tasks run |
| **Functions as a Service (FaaS)**, e.g. Lambda | Only function code and configuration | Requests plus execution time, nothing when idle |

The defining traits are: **scale to zero** (no traffic, no cost and no running process), **automatic scaling** (more events, more copies of your code), **pay per use**, and an **event-driven** style where functions react to things that happen.

### Anatomy of a Lambda function

A **function** is your code plus configuration: runtime, memory, timeout, an IAM role and environment variables. The pieces:

- **Runtime**: the language environment AWS provides, such as `nodejs22.x`, `python3.13` or `java21`, or `provided.al2023` if you bring your own (Go, Rust and others compile to a custom runtime). AWS retires old runtimes on a published schedule, so check the runtime support table before you pick one.
- **Handler**: the entry point AWS calls, written as `file.function`. For `app.handler`, Lambda loads `app.py` and calls `handler`.
- **Event**: a JSON document describing what triggered the call. Its shape depends on the trigger: an HTTP request, an S3 notification or an SQS batch each look different.
- **Context**: an object with metadata such as the request ID and remaining time.
- **Execution role**: an IAM **role** the function assumes, which decides what AWS APIs it may call (see [[aws-vpc-iam]]). The function code itself never holds long-lived keys.
- **Memory setting**: 128 MB to 10,240 MB. CPU power scales with memory, so a bigger setting can make CPU-bound code finish faster and sometimes cost less overall.

### Triggers and invocation types

A **trigger** connects an event source to a function. There are three invocation styles:

| Style | How it works | Examples |
| --- | --- | --- |
| **Synchronous** | Caller waits for the response; errors go back to the caller | API Gateway, Application Load Balancer, direct `invoke` |
| **Asynchronous** | Lambda queues the event and returns immediately; failed events are retried twice by default, then can go to a **dead-letter queue** or **on-failure destination** | S3 events, SNS, EventBridge |
| **Event source mapping (polling)** | Lambda polls the source and invokes your function with a batch | SQS, Kinesis, DynamoDB Streams, Kafka |

Choosing the right style matters for error handling. In a synchronous call the client decides whether to retry; asynchronously Lambda retries for you; with SQS the message returns to the queue after the **visibility timeout** and eventually lands in a dead-letter queue. Because retries exist, handlers should be **idempotent**: running the same event twice must not double-charge a customer.

### The execution lifecycle and cold starts

Lambda runs your code inside an **execution environment**, a small isolated sandbox (a Firecracker micro-VM). Its lifecycle has three phases:

1. **Init**: AWS downloads your code, starts the runtime and runs any code *outside* the handler (imports, SDK clients, database connections).
2. **Invoke**: your handler runs with the event.
3. **Shutdown**: after a period of inactivity AWS freezes and eventually discards the environment.

The first request to a new environment pays the Init cost. That is a **cold start**. Later requests that reuse a "warm" environment skip Init and are fast. Cold starts typically add from tens of milliseconds to a few seconds depending on runtime, package size and what your init code does; Java and .NET are slowest without help.

```mermaid
sequenceDiagram
  participant C as Client
  participant L as Lambda service
  participant E as Execution environment
  C->>L: Request 1
  L->>E: Create sandbox and download code
  E->>E: Init runtime and run top-level code
  E->>E: Invoke handler
  E-->>C: Response (slow, cold start)
  C->>L: Request 2
  L->>E: Reuse warm sandbox
  E->>E: Invoke handler only
  E-->>C: Response (fast)
```

Ways to reduce cold-start pain:

- Keep the deployment package small and import only what you need.
- Do expensive setup once, outside the handler, so warm calls reuse it.
- Choose a fast-starting runtime (Node.js, Python, Go, Rust) for latency-sensitive paths.
- **SnapStart** snapshots an initialised environment and restores it on demand. It was created for Java and now also supports Python and .NET in supported Regions.
- **Provisioned concurrency** keeps a set number of environments initialised and ready, at an extra cost.

### Concurrency

**Concurrency** is the number of function instances running at the same moment. One execution environment handles one request at a time, so ten simultaneous requests mean ten environments. Rough formula: concurrency is requests per second multiplied by average duration in seconds. 100 requests per second at 200 ms each is about 20 concurrent executions.

- The **account concurrency quota** is 1,000 per Region by default (it can be raised on request). All functions in the Region share it.
- **Reserved concurrency** sets aside a slice of the quota for one function. That guarantees it capacity and also caps it, which protects a downstream database from being flooded.
- **Provisioned concurrency** pre-warms environments to remove cold starts.
- When demand exceeds the limit, synchronous callers get a **throttle** error (HTTP 429), while asynchronous events are retried for up to six hours.

Scale-up is fast but bounded: each function can add new environments at a documented burst rate per 10 seconds, so a sudden step from 0 to thousands of requests may briefly throttle.

### Layers, packaging and limits

A **layer** is a ZIP archive of libraries, data or a custom runtime that you attach to a function. Layers are extracted into `/opt` and let several functions share dependencies. A function can use up to five layers, and the total unzipped size, function code plus layers, must stay under the package limit. A function can alternatively be packaged as a **container image** up to 10 GB, built from AWS base images and stored in **ECR**.

Key limits to know (check the quotas page, as they change):

| Limit | Value |
| --- | --- |
| Maximum timeout | 15 minutes (900 seconds) |
| Memory | 128 MB to 10,240 MB |
| Package size | 50 MB zipped (direct upload), 250 MB unzipped including layers |
| Container image | Up to 10 GB |
| Ephemeral `/tmp` storage | 512 MB default, up to 10,240 MB configurable |
| Synchronous payload | 6 MB request and 6 MB response |
| Asynchronous payload | 1 MB (raised from 256 KB in late 2025) |
| Layers per function | 5 |
| Default concurrency | 1,000 per Region |

Billing has two parts: a small charge per request and a charge per **GB-second** (memory times duration, billed in 1 ms steps). The monthly free tier covers one million requests and 400,000 GB-seconds. Since August 2025 the Init phase is billed too, so heavy init code is no longer free.

### API Gateway: an HTTP front door

**Amazon API Gateway** receives HTTPS requests and routes them to Lambda (or other backends). It offers three flavours:

- **HTTP API**: cheaper, lower latency, simple routing, JWT authorisers. The default choice for new work.
- **REST API**: more features such as API keys, usage plans, request validation and WAF integration, at a higher price.
- **WebSocket API**: persistent two-way connections.

Alternatives for simple cases: a **Lambda function URL** gives a function its own HTTPS endpoint with no gateway at all, and an Application Load Balancer can invoke Lambda too. API Gateway adds throttling, authorisation (IAM, Cognito, JWT, custom Lambda authorisers), custom domains and stages.

### Deploying: SAM, CDK, Serverless Framework

Clicking in the console does not scale, so you describe functions in code. This is [[infrastructure-as-code]] applied to serverless.

| Tool | Style | Notes |
| --- | --- | --- |
| **AWS SAM** (Serverless Application Model) | YAML template, an extension of CloudFormation, with a CLI (`sam build`, `sam local invoke`, `sam deploy`) | Shortest path to a first function; good local testing |
| **AWS CDK** (Cloud Development Kit) | Write infrastructure in TypeScript, Python, Java and more; synthesises CloudFormation | Real programming constructs, loops and reuse |
| **Serverless Framework** | `serverless.yml`, large plugin ecosystem, multi-cloud history | Version 4 requires a licence key or login for larger organisations; check current terms |

All three end in **CloudFormation** stacks on AWS, so a failed deploy rolls back as a unit. A pipeline in [[ci-cd-pipelines]] usually runs `sam build && sam deploy` or `cdk deploy` with a role assumed through OIDC.

### When serverless fits

Good fits: webhooks and APIs with spiky or low traffic, file processing triggered by S3 uploads, scheduled jobs, queue consumers, glue between AWS services, and prototypes where you want zero idle cost.

Poor fits: jobs longer than 15 minutes, steady high-throughput load (a reserved container is often cheaper per request), workloads needing very low and predictable latency, large stateful in-memory workloads, or code that depends on special hardware. Also weigh **vendor lock-in** (event shapes, IAM, gateway features) and the harder **local debugging and observability** story; see [[monitoring-alerting]] and [[logging-stack]].

## Example

These examples use Python 3.13, **AWS CLI v2** and the **SAM CLI** (install guide on the AWS docs). They create real resources that fall in the free tier at this size. Remember to delete the stack at the end.

### 1. A handler and a local test event

```python
# app.py
import json
import os
import time

# Code at module level runs once per execution environment (the Init phase).
STARTED = time.time()
TABLE = os.environ.get("GREETING", "hello")

def handler(event, context):
    # API Gateway HTTP API (payload v2) puts the path and query in the event.
    name = (event.get("queryStringParameters") or {}).get("name", "world")
    body = {
        "message": f"{TABLE} {name}",
        "env_age_seconds": round(time.time() - STARTED, 2),  # grows on warm calls
        "request_id": context.aws_request_id,
    }
    return {"statusCode": 200, "headers": {"content-type": "application/json"},
            "body": json.dumps(body)}
```

```bash
# Simulate an event locally, no AWS needed
python3 - <<'EOF'
import app
class Ctx: aws_request_id = "local-123"
print(app.handler({"queryStringParameters": {"name": "Tapan"}}, Ctx()))
EOF
```

Expected output:

```text
{'statusCode': 200, 'headers': {'content-type': 'application/json'}, 'body': '{"message": "hello Tapan", "env_age_seconds": 0.0, "request_id": "local-123"}'}
```

`env_age_seconds` shows warm reuse: once deployed, repeated calls to the same environment report a growing number, while a cold start resets it to near zero.

### 2. Deploy a Lambda behind an HTTP API with SAM

```yaml
# template.yaml
AWSTemplateFormatVersion: '2010-09-09'
Transform: AWS::Serverless-2016-10-31      # turns on SAM shorthand
Resources:
  HelloFunction:
    Type: AWS::Serverless::Function
    Properties:
      Runtime: python3.13
      Handler: app.handler                 # file app.py, function handler
      MemorySize: 256
      Timeout: 10                          # seconds, keep it close to reality
      Environment:
        Variables:
          GREETING: hello
      Events:
        Api:
          Type: HttpApi                    # creates an API Gateway HTTP API
          Properties:
            Path: /hello
            Method: GET
Outputs:
  ApiUrl:
    Value: !Sub "https://${ServerlessHttpApi}.execute-api.${AWS::Region}.amazonaws.com/hello"
```

```bash
sam build                                   # packages code into .aws-sam/
sam deploy --guided --stack-name hello-demo # first time: answers saved to samconfig.toml
curl "$(aws cloudformation describe-stacks --stack-name hello-demo \
  --query 'Stacks[0].Outputs[0].OutputValue' --output text)?name=Tapan"
```

Expected output (abridged):

```text
Successfully created/updated stack - hello-demo in eu-west-1
{"message": "hello Tapan", "env_age_seconds": 0.0, "request_id": "8f2c..."}
```

Run the `curl` again within a minute and `env_age_seconds` is greater than zero, which proves the warm environment was reused. Clean up with `sam delete --stack-name hello-demo`.

### 3. Tune concurrency and read cold starts from the logs

```bash
FN=$(aws cloudformation describe-stack-resource --stack-name hello-demo \
  --logical-resource-id HelloFunction --query StackResourceDetail.PhysicalResourceId --output text)

# Reserve 5 concurrent executions: guarantees capacity and caps the function at 5
aws lambda put-function-concurrency --function-name "$FN" \
  --reserved-concurrent-executions 5

# Find REPORT lines; "Init Duration" appears only on cold starts
aws logs tail "/aws/lambda/$FN" --since 10m --format short | grep REPORT
```

Expected output:

```text
{ "ReservedConcurrentExecutions": 5 }
REPORT RequestId: 8f2c... Duration: 3.1 ms Billed Duration: 4 ms Memory Size: 256 MB Max Memory Used: 41 MB Init Duration: 212.4 ms
REPORT RequestId: a91d... Duration: 1.4 ms Billed Duration: 2 ms Memory Size: 256 MB Max Memory Used: 41 MB
```

The first line has an `Init Duration`, so it was a cold start; the second is warm. Remove the cap with `aws lambda delete-function-concurrency --function-name "$FN"`. If a sixth simultaneous request arrives while capped at 5, API Gateway returns a 429/503-style throttle response.

## Pitfalls

- **Creating clients inside the handler.** Rebuilding SDK clients or database connections on every call wastes time. Create them at module level so warm invocations reuse them.
- **Ignoring retries and duplicates.** Asynchronous and queue triggers deliver at least once. Make handlers idempotent (use an idempotency key or conditional writes) and configure a dead-letter queue.
- **Overwhelming a database.** A burst of 1,000 Lambdas can open 1,000 database connections. Use **RDS Proxy**, reserved concurrency, or a queue in front to smooth load.
- **Timeout set far too high or too low.** The default is 3 seconds, which breaks slower work; 15 minutes hides hung calls and runs up cost. Set it to a little above the real worst case and alert on timeouts.
- **Over-permissive execution roles.** A role with `*` on `*` turns any code bug into an account breach. Grant only the actions and resources the function needs.
- **Recursive loops.** A function that writes to the same S3 bucket or queue that triggers it can loop forever and run up a bill. Use separate prefixes or buckets and set billing alarms (see [[cloud-cost-finops]]).
- **Guessing memory size.** More memory means more CPU. Measure with the AWS Lambda Power Tuning tool instead of leaving the 128 MB default.

> **Note:** Lambda is not "unlimited". The 15-minute timeout, the per-Region concurrency quota and the payload limits are hard design constraints. Check them against your workload before committing to a serverless design, and split long work into steps with Step Functions or queues.

## Revision questions

<details>
<summary>What is a cold start and how can you reduce it?</summary>

A cold start is the extra latency when Lambda must create a new execution environment, download your code, start the runtime and run init code before the handler. Reduce it with smaller packages, lazy imports, faster runtimes, SnapStart (Java, Python, .NET) or provisioned concurrency, and do heavy setup once outside the handler.

</details>

<details>
<summary>Explain the difference between synchronous, asynchronous and polling invocation, with an example of each.</summary>

Synchronous: the caller waits for the result, e.g. API Gateway. Asynchronous: Lambda queues the event and returns at once, retrying failures twice, e.g. S3 or SNS events. Polling (event source mapping): Lambda reads batches from a stream or queue, e.g. SQS or Kinesis, and the retry behaviour depends on the source.

</details>

<details>
<summary>How do reserved concurrency and provisioned concurrency differ?</summary>

Reserved concurrency carves out part of the account quota for one function, guaranteeing it capacity and capping its maximum, at no extra charge. Provisioned concurrency keeps a number of environments pre-initialised to eliminate cold starts, and costs extra.

</details>

<details>
<summary>A function that handles 50 requests per second, each taking 400 ms, how much concurrency does it need?</summary>

Concurrency is rate times duration: 50 x 0.4 s = 20 concurrent executions on average. Add headroom for bursts, and check it against the account quota and any reserved setting.

</details>

<details>
<summary>When would you not choose Lambda?</summary>

For work longer than 15 minutes, steady high-volume traffic where containers cost less, strict low-latency requirements that cold starts could break, workloads needing large memory or specialised hardware, or when portability away from AWS is a priority.

</details>

<details>
<summary>What are the roles of SAM, CDK and the Serverless Framework?</summary>

They are tools that define and deploy serverless applications as code. SAM extends CloudFormation YAML with a CLI, CDK uses general-purpose languages to generate CloudFormation, and the Serverless Framework uses `serverless.yml` with a plugin ecosystem. On AWS all of them ultimately create CloudFormation stacks.

</details>

## Related

- [[aws-core]] for the wider AWS service map
- [[aws-vpc-iam]] for execution roles, least privilege and putting a function inside a VPC
- [[infrastructure-as-code]] for the principles behind SAM and CDK
- [[ci-cd-pipelines]] for automating `sam deploy` or `cdk deploy`
- [[cloud-cost-finops]] for controlling pay-per-use bills
- [[monitoring-alerting]] for alarms on errors, throttles and duration
