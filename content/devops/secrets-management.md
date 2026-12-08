---
title: "Secrets management"
summary: "Keep passwords, tokens and keys out of Git and images: why env files fail, HashiCorp Vault, AWS Secrets Manager and SSM, SOPS, Kubernetes Secrets with External Secrets Operator, rotation and secret scanning."
parent: security-devsecops
order: 10
level: intermediate
tags: [devops, security, secrets, vault, kubernetes, sops]
updated: 2026-12-08
sources:
  - https://developer.hashicorp.com/vault/docs
  - https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html
  - https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html
  - https://getsops.io/docs/
  - https://external-secrets.io/latest/
  - https://kubernetes.io/docs/concepts/configuration/secret/
  - https://docs.github.com/en/code-security/secret-scanning
---

## TL;DR

A **secret** is any value that grants access: passwords, API keys, tokens, private keys, certificates. Never put them in Git, Docker images or plain environment files. Store them in a dedicated **secret manager** (HashiCorp Vault, AWS Secrets Manager, SSM Parameter Store), or commit them only in **encrypted** form (SOPS). Deliver them to workloads at run time with a narrow identity-based permission, prefer short-lived credentials, **rotate** them regularly, and run **secret scanning** to catch the leaks that will happen anyway.

## Core idea

### What counts as a secret and why leaks happen

Secrets include database passwords, cloud access keys, third-party API tokens, signing keys, TLS private keys, SSH keys and webhook signing secrets. Configuration like a port number or log level is not secret. Leaks usually come from mundane places: a `.env` committed by accident, a key pasted into a CI log, a credential baked into a Docker layer, a screenshot, a shared chat message. Automated bots scan public GitHub continuously, and exposed cloud keys are frequently abused within minutes, so assume that a leaked secret is compromised and must be **revoked**, not just deleted.

### Why not env files in Git (or in images)

The 12-factor style of passing config through **environment variables** is good, but it is a delivery mechanism, not storage. The common anti-patterns:

- **A `.env` file committed to Git.** Git history is permanent and cloned everywhere; deleting the file later does not remove it from old commits, forks or caches.
- **Secrets in the Dockerfile or `ENV`/`ARG`.** They are visible in `docker history` and in every copy of the image, and anyone who can pull the image can read them. See [[dockerfile-best-practices]].
- **Shared long-lived credentials.** One admin password used by ten services and five people cannot be audited or revoked selectively.
- **Plain env vars everywhere.** They are inherited by child processes, appear in `/proc/<pid>/environ`, crash dumps and `docker inspect`, and are often logged by debugging tools. Files mounted from a secret store (read at start-up) are somewhat safer for sensitive values.
- **Copying secrets into chat, tickets or wikis.**

Local development convenience (`.env` in `.gitignore`, with a committed `.env.example` listing the names but not values) is fine as long as the real file never reaches the repository.

### Principles to aim for

1. **Central storage with encryption at rest and in transit**, so there is one place to protect and audit.
2. **Least privilege**: each application can read only the secrets it needs, tied to its own **identity** (IAM role, Kubernetes service account), not to a shared human password.
3. **Audit logging**: who read which secret and when.
4. **Short-lived, dynamic credentials** where possible, so a leak expires quickly by itself.
5. **Rotation**: change secrets on a schedule and immediately after any suspected exposure.
6. **Separation by environment**: dev, staging and prod use different secrets.
7. **Detection**: scan code, history and CI logs continuously.

```mermaid
flowchart LR
    APP["Application<br/>with identity"] -->|"1. authenticate"| SM["Secret manager<br/>Vault or cloud"]
    SM -->|"2. check policy"| POL["Access policy"]
    POL -->|"3. allow"| SM
    SM -->|"4. return secret or lease"| APP
    SM --> AUD["Audit log"]
    DEV["Developer"] -.->|"no direct access to prod"| SM
```

### HashiCorp Vault

**Vault** is a self-hosted (or HCP-hosted) secrets engine. Concepts:

- **Secrets engines** are pluggable backends mounted at paths. **KV** (key-value, version 2 keeps history) stores static secrets. **Dynamic secrets** engines (database, AWS, GCP, PKI) generate credentials on demand: a request to `database/creds/readonly` makes Vault create a unique DB user with a time-to-live (**TTL**) and delete it when the **lease** expires.
- **Auth methods** prove who the caller is: **AppRole** (for machines), **Kubernetes** (service account tokens), **AWS IAM**, **OIDC/JWT** (CI systems, humans via SSO), LDAP, and more. Successful authentication returns a **token** with **policies** attached.
- **Policies** are path-based allow lists, written in HCL: `path "secret/data/myapp/*" { capabilities = ["read"] }`.
- **Seal and unseal.** Vault stores data encrypted with a master key. On start-up it is **sealed**; it must be **unsealed** using key shares (Shamir's secret sharing) or by **auto-unseal** via a cloud KMS or HSM. Operationally, production Vault runs as a highly available cluster with integrated Raft storage.
- **Audit devices** record every request. **Response wrapping** and **transit** (encryption as a service, so apps never hold the key) are further features.
- Delivery to apps: the **Vault Agent** sidecar (authenticates, renews, writes secrets into a file template), the **Vault Secrets Operator** and **CSI provider** for Kubernetes, or direct API calls. OpenBao is a community open-source fork of Vault that follows the same API, relevant if the licence matters to you (Vault moved to the Business Source License in 2023).

### AWS Secrets Manager and SSM Parameter Store

Both are managed AWS services (see [[aws-core]]), encrypted with **KMS** keys and controlled by **IAM** policies, so no extra infrastructure is needed on AWS.

| Aspect | Secrets Manager | SSM Parameter Store |
| --- | --- | --- |
| Purpose | Secrets with lifecycle features | Configuration and secrets as hierarchical parameters |
| Rotation | Built in, with Lambda rotation functions, native for RDS and others | None built in (you script it) |
| Cost | Per secret per month plus API calls | Standard parameters free; advanced tier is paid |
| Size limit | 64 KB | 4 KB standard, 8 KB advanced |
| Types | JSON or text | `String`, `StringList`, `SecureString` (KMS-encrypted) |
| Cross-account and replication | Yes, multi-Region replication | Limited |

A common rule: use **Secrets Manager** for credentials that need rotation (database passwords, API keys), and **Parameter Store** for cheap config and simple secrets such as `/prod/myapp/feature-flag`. Applications retrieve values at start-up with the SDK or CLI, using the instance, task or pod role. Never embed access keys: use an **IAM role** (instance profile, ECS task role, or EKS IRSA / Pod Identity) so the SDK gets temporary credentials automatically. Azure Key Vault and Google Secret Manager are the equivalents on other clouds.

### SOPS: encrypted secrets in Git

Sometimes you want secrets versioned with the code (**GitOps**). **SOPS** (Secrets OPerationS, maintained under the `getsops` organisation) encrypts only the *values* in a YAML, JSON, ENV or INI file and leaves the keys readable, so diffs and reviews still work:

```yaml
db_password: ENC[AES256_GCM,data:3f9a...,iv:...,tag:...,type:str]
api_token: ENC[AES256_GCM,data:...,type:str]
sops:
    age:
        - recipient: age1qyq...
```

It supports key backends: **age** (modern, simple key pairs, recommended), **AWS KMS**, GCP KMS, Azure Key Vault, HashiCorp Vault, and PGP. A `.sops.yaml` file at the repo root defines which files use which keys (`creation_rules`). Developers run `sops edit secrets.enc.yaml` (decrypts into an editor and re-encrypts on save) and `sops decrypt` for CI. With cloud KMS, decryption is gated by IAM, so access control and audit come from the cloud. Kubernetes tools integrate it: **Flux** decrypts SOPS natively, and Argo CD uses plugins (for example KSOPS or the Helm secrets plugin). A related option is **Sealed Secrets** (Bitnami), where a controller in the cluster holds the private key and you commit `SealedSecret` objects that only that cluster can decrypt. Trade-offs of encrypted-in-Git: rotation means a new commit, revoking someone's key needs re-encryption, and the encrypted values remain in history forever, so a stolen key can decrypt old versions.

### Kubernetes Secrets and External Secrets Operator

A Kubernetes **Secret** object holds small sensitive data and is consumed by pods as environment variables or mounted files. Important facts (see [[kubernetes-basics]]):

- The data is only **base64-encoded**, which is not encryption. Anyone who can `kubectl get secret -o yaml` or read etcd sees the values.
- Enable **encryption at rest** for etcd (an `EncryptionConfiguration`, ideally with a KMS provider), restrict access with **RBAC** (limit `get`, `list` and `watch` on secrets, because `list` returns every value), and avoid placing secrets in plain manifests in Git.
- Mounted files update when the Secret changes (with a short delay), but environment variables do not until the pod restarts. Prefer files for rotation friendliness.

The **External Secrets Operator** (ESO) syncs secrets from an external manager into native Kubernetes Secrets, so your source of truth stays in Vault, AWS, Google or Azure and Git contains only references. Two custom resources do the work: a `SecretStore` (namespaced) or `ClusterSecretStore` (cluster-wide) defines *how to connect and authenticate* to a provider, and an `ExternalSecret` says *which remote keys to fetch and what Secret to create*, with a `refreshInterval` so rotated values flow in automatically.

```mermaid
flowchart LR
    ASM["AWS Secrets Manager<br/>or Vault"] -->|"fetch via IAM role"| ESO["External Secrets<br/>Operator"]
    CSS["ClusterSecretStore<br/>provider and auth"] --> ESO
    ES["ExternalSecret<br/>keys to sync"] --> ESO
    ESO -->|"creates and refreshes"| KS["Kubernetes Secret"]
    KS --> POD["Pod<br/>env var or mounted file"]
```

Alternatives: the **Secrets Store CSI Driver** mounts secrets straight from the provider into the pod's filesystem without necessarily creating a Kubernetes Secret, and Vault's own operator and sidecar injector do the same for Vault.

### Rotation

**Rotation** replaces a secret with a new value on a schedule or after an incident, limiting how long any stolen copy works. A safe rotation avoids downtime:

1. Create the new credential while the old one still works (two valid versions overlap, for example Secrets Manager's `AWSCURRENT` and `AWSPENDING` staging labels, or two API keys).
2. Update consumers to read the new value (they must re-fetch rather than cache forever, or be restarted).
3. Verify, then revoke the old credential.

Dynamic secrets sidestep rotation: every client gets its own short-lived credential. For incidents, follow the order **revoke first, then clean up**: invalidate the exposed secret at the provider, issue a new one, then investigate where it leaked and how it was used (audit logs). Rewriting Git history (`git filter-repo`) is a hygiene step, not a fix.

### Secret scanning

**Secret scanning** finds credentials in code and history using pattern rules (such as AWS key formats `AKIA...`, GitHub tokens `ghp_...`) and **entropy** checks for random-looking strings.

- **Pre-commit**: run `gitleaks` or `detect-secrets` as a Git hook or through `pre-commit`, to stop leaks before they enter history.
- **CI**: run `gitleaks detect` or `trufflehog` on every pull request and periodically over full history; TruffleHog can also test whether a found credential is still **live**.
- **Platform**: **GitHub secret scanning** with **push protection** blocks pushes containing recognised tokens, and partner providers (AWS, Stripe and others) are alerted to revoke leaked keys automatically. GitLab has similar features.
- **Everywhere else**: scan container images (Trivy, Grype with secret detection), CI logs and artefacts, and Terraform state files, which often hold secrets in plain text, so store state in an encrypted backend with tight access. See [[infrastructure-as-code]] and [[ci-cd-pipelines]].

CI secrets themselves deserve care: use the CI platform's encrypted secret store and mask values in logs, prefer **OIDC federation** (the pipeline gets a short-lived cloud token for a role, with no stored key at all), and restrict secrets to protected branches so a pull request from a fork cannot exfiltrate them.

## Explained simply

Think of an office building. A bad system writes the safe's combination on a sticky note on the front door (an env file in Git). Everybody who walks past can read it, and copies of the note stay in drawers for years. A good system has a **key cabinet manager** (the secret manager) at reception. You show your staff badge (your identity), the manager checks a list of who may take which key (policy), hands you a key that expires at the end of the day (a short-lived lease), and writes your name in the logbook (audit).

If a key goes missing, the manager changes the lock and hands out new keys (rotation). **SOPS** is putting the combination into a sealed envelope that you may leave on the shelf, because only people with the right stamp can open it. **External Secrets Operator** is a courier who takes the key from the cabinet and delivers it to the right room automatically, refreshing it whenever the cabinet gets a new one. **Secret scanning** is the security guard walking the building looking for forgotten sticky notes.

## Example

### Example 1: Vault KV, policy and dynamic-style access (dev server)

```bash
# Start a throwaway dev-mode Vault (in-memory, auto-unsealed, NEVER for production)
vault server -dev -dev-root-token-id=root &
export VAULT_ADDR=http://127.0.0.1:8200
export VAULT_TOKEN=root

# Store and read a static secret in the KV v2 engine mounted at secret/
vault kv put secret/myapp/db username=app password='change-me'
vault kv get -format=json secret/myapp/db | jq -r '.data.data.password'   # -r raw output

# Least privilege: a policy that can only READ that path
vault policy write myapp-read - <<'EOF'
path "secret/data/myapp/*" {
  capabilities = ["read"]
}
EOF

# Create a token bound to the policy and try it
APP_TOKEN=$(vault token create -policy=myapp-read -ttl=1h -field=token)
VAULT_TOKEN=$APP_TOKEN vault kv get -field=username secret/myapp/db       # allowed
VAULT_TOKEN=$APP_TOKEN vault kv put secret/myapp/db password=hacked        # denied
```

Expected output (abridged):

```text
Success! Data written to: secret/data/myapp/db
change-me
Success! Uploaded policy: myapp-read
app
Error writing data to secret/data/myapp/db: Error making API request.
Code: 403. Errors:
* 1 error occurred:
	* permission denied
```

In production you would authenticate with an auth method (Kubernetes, AWS IAM or AppRole) rather than create tokens by hand, run Vault on a real cluster with auto-unseal, and use the database engine so credentials are generated per client and expire.

### Example 2: AWS Secrets Manager and SSM from the CLI, no keys in code

```bash
# Create a secret (Secrets Manager) and a config value (Parameter Store SecureString)
aws secretsmanager create-secret \
  --name prod/myapp/db \
  --secret-string '{"username":"app","password":"change-me"}'

aws ssm put-parameter --name /prod/myapp/api-url \
  --value "https://api.example.com" --type SecureString   # encrypted with the default KMS key

# Read them at start-up. On EC2, ECS or EKS the IAM role supplies credentials automatically.
DB_PASS=$(aws secretsmanager get-secret-value --secret-id prod/myapp/db \
          --query SecretString --output text | jq -r .password)
API_URL=$(aws ssm get-parameter --name /prod/myapp/api-url \
          --with-decryption --query Parameter.Value --output text)
echo "password length: ${#DB_PASS}"       # print the length, never the value
echo "api url: $API_URL"

# Turn on automatic rotation every 30 days (needs a rotation Lambda ARN)
aws secretsmanager rotate-secret --secret-id prod/myapp/db \
  --rotation-lambda-arn arn:aws:lambda:eu-west-1:111122223333:function:rotate-db \
  --rotation-rules AutomaticallyAfterDays=30
```

An IAM policy giving the application read access to exactly that secret and nothing else:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["secretsmanager:GetSecretValue"],
    "Resource": "arn:aws:secretsmanager:eu-west-1:111122223333:secret:prod/myapp/db-*"
  }]
}
```

Expected output of the reads:

```text
password length: 13
api url: https://api.example.com
```

The trailing `-*` in the ARN is needed because AWS appends a random six-character suffix to secret names.

### Example 3: SOPS with age, and External Secrets Operator in Kubernetes

First, encrypted secrets that are safe to commit:

```bash
age-keygen -o key.txt                                  # prints the public key (age1...), keep key.txt private
export SOPS_AGE_KEY_FILE=$PWD/key.txt
PUB=$(grep 'public key' key.txt | awk '{print $NF}')   # extract the recipient

cat > secrets.yaml <<'EOF'
db_password: change-me
api_token: change-me
EOF

sops encrypt --age "$PUB" secrets.yaml > secrets.enc.yaml   # older versions: sops --encrypt
cat secrets.enc.yaml | head -4                              # keys readable, values encrypted
sops decrypt secrets.enc.yaml                               # needs the private key file
echo "key.txt" >> .gitignore                                # NEVER commit the private key
```

Expected output:

```text
db_password: ENC[AES256_GCM,data:Yw3k...,iv:...,tag:...,type:str]
api_token: ENC[AES256_GCM,data:0pQz...,iv:...,tag:...,type:str]
sops:
    age:
db_password: change-me
api_token: change-me
```

Second, syncing an AWS secret into a Kubernetes Secret with External Secrets Operator (install the operator first, for example with Helm from `https://charts.external-secrets.io`, see [[helm]]):

```yaml
apiVersion: external-secrets.io/v1
kind: ClusterSecretStore
metadata:
  name: aws-sm
spec:
  provider:
    aws:
      service: SecretsManager
      region: eu-west-1
      auth:
        jwt:                                  # IRSA: uses the operator's service account role
          serviceAccountRef:
            name: external-secrets
            namespace: external-secrets
---
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata:
  name: myapp-db
  namespace: prod
spec:
  refreshInterval: 1h                         # re-sync hourly, so rotation flows in
  secretStoreRef:
    name: aws-sm
    kind: ClusterSecretStore
  target:
    name: myapp-db                            # name of the resulting Kubernetes Secret
  data:
    - secretKey: DB_PASSWORD                  # key inside the Kubernetes Secret
      remoteRef:
        key: prod/myapp/db                    # secret name in AWS
        property: password                    # JSON field to extract
```

```bash
kubectl apply -f external-secret.yaml
kubectl -n prod get externalsecret myapp-db
kubectl -n prod get secret myapp-db -o jsonpath='{.data.DB_PASSWORD}' | base64 -d; echo
```

Expected output:

```text
NAME       STORETYPE            STORE    REFRESH INTERVAL   STATUS         READY
myapp-db   ClusterSecretStore   aws-sm   1h                 SecretSynced   True
change-me
```

Git now contains only the references. Reference the Secret from a Deployment with `valueFrom.secretKeyRef` or a volume mount.

## Pitfalls

- **Deleting a leaked secret from Git and calling it done.** The value stays in history, clones and caches. Revoke and rotate immediately, then optionally rewrite history. Treat any pushed secret as burned.
- **Treating base64 as encryption.** Kubernetes Secrets are readable by anyone with API or etcd access. Enable encryption at rest, tighten RBAC (especially `list` and `get` on secrets), and prefer syncing from an external manager.
- **Putting secrets in image layers or build args.** `docker history` exposes them. Use BuildKit secret mounts (`RUN --mount=type=secret`) for build-time needs and inject runtime secrets when the container starts.
- **Over-broad access and shared credentials.** An `Action: secretsmanager:*` on `Resource: "*"` defeats the point. Scope each workload to its own secret paths, using its own role, and separate prod from non-prod accounts.
- **Rotation that breaks applications.** Changing a password out from under running pods causes outages. Support overlapping versions, make apps re-read secrets (or restart on change), and test rotation in staging; dynamic secrets avoid the problem.
- **Secrets leaking through logs and debugging.** Printing environment variables, `set -x` in shell scripts, verbose CI output and error messages that echo connection strings all leak values. Mask values in CI, avoid `set -x` around secret use, and add `no_log: true` in Ansible.
- **Losing the one key that decrypts everything.** Lose the age or KMS key and SOPS files are unrecoverable, or lose Vault's unseal keys and the data is inaccessible. Back up recovery keys offline, split them among trustees, and test restoring.
- **Scanning only the latest commit.** Old commits and other branches hold leaks too. Scan full history once, then incrementally, and enable push protection so new leaks are blocked up front.

> **Note:** The best secret is one that does not exist. Prefer workload identity (IAM roles, Kubernetes service accounts, OIDC federation from CI) over stored credentials, and short-lived tokens over long-lived keys wherever the platform allows.

## Revision questions

<details>
<summary>Why is committing a `.env` file to Git a problem even if you delete it in the next commit?</summary>

Git keeps the full history, so anyone who cloned, forked or cached the repository can still read the old commit. The correct response is to treat the secret as compromised: revoke and rotate it, then optionally scrub the history. Keep real env files in `.gitignore` and commit only an `.env.example` with names.

</details>

<details>
<summary>What is the difference between static and dynamic secrets, and why are dynamic ones safer?</summary>

Static secrets are fixed values stored and reused (a password in KV). Dynamic secrets are generated on demand with a TTL, for example Vault creating a unique database user for each client and deleting it at lease expiry. A leaked dynamic credential expires quickly and is traceable to one client, reducing blast radius and removing most manual rotation.

</details>

<details>
<summary>When would you choose AWS Secrets Manager over SSM Parameter Store?</summary>

Choose Secrets Manager when you need built-in rotation (for example RDS credentials), cross-Region replication or larger secrets, and accept the per-secret cost. Choose Parameter Store for inexpensive hierarchical configuration and simple secrets as `SecureString`, where rotation is not required or is scripted.

</details>

<details>
<summary>How does SOPS let you keep secrets in Git, and what is its main limitation?</summary>

SOPS encrypts only the values in YAML, JSON, ENV or INI files using age, PGP or a cloud KMS, so the structure stays diffable and reviewable. The limitation is that ciphertext lives in history forever: if a decryption key is ever stolen, every old version can be decrypted, and revoking someone requires re-encrypting and rotating the secrets themselves.

</details>

<details>
<summary>What do `ClusterSecretStore` and `ExternalSecret` do in External Secrets Operator?</summary>

The store resource defines how to reach and authenticate to an external provider such as AWS Secrets Manager or Vault. The `ExternalSecret` names which remote keys to fetch and which Kubernetes Secret to create, refreshing it every `refreshInterval`. Together they keep the source of truth outside the cluster and out of Git, and propagate rotated values automatically.

</details>

<details>
<summary>A key was pushed to a public repository 10 minutes ago. What is the correct sequence of actions?</summary>

First revoke or deactivate the credential at the provider and issue a new one, since it may already be scraped. Then deploy the new secret, review the provider's audit logs for misuse, and find how the leak happened. Finally remove it from the repo (and history if desired), and add pre-commit scanning and push protection to prevent a repeat.

</details>

## Related

- [[security-devsecops]] for the wider DevSecOps practice around secrets, scanning and least privilege
- [[ssh-and-tls]] for private keys and certificates, which are secrets too
- [[ansible]] for Ansible Vault and handling secrets in configuration management
- [[kubernetes-basics]] for the Secret object and RBAC fundamentals
- [[helm]] for installing the External Secrets Operator and keeping values out of charts
- [[aws-core]] for IAM roles, KMS and the services mentioned here
- [[ci-cd-pipelines]] for protecting pipeline secrets and using OIDC federation
