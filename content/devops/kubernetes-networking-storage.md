---
title: "Kubernetes networking and storage"
summary: "How traffic reaches Pods (Service types, cluster DNS, Ingress and Gateway API, NetworkPolicy) and how data survives Pod restarts (volumes, PersistentVolumes, PVCs, StorageClasses and StatefulSets)."
parent: kubernetes-basics
order: 10
level: advanced
tags: [kubernetes]
updated: 2026-12-06
sources:
  - https://kubernetes.io/docs/concepts/services-networking/
  - https://kubernetes.io/docs/concepts/services-networking/service/
  - https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
  - https://kubernetes.io/docs/concepts/services-networking/ingress/
  - https://gateway-api.sigs.k8s.io/
  - https://kubernetes.io/docs/concepts/services-networking/network-policies/
  - https://kubernetes.io/docs/concepts/storage/persistent-volumes/
  - https://kubernetes.io/docs/concepts/storage/storage-classes/
  - https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/
  - https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/
---

## TL;DR

Every Pod gets its own IP, but Pods come and go, so you reach them through a **Service**, which has a stable IP and a DNS name like `web.demo.svc.cluster.local`. To let the outside world in, you use a `LoadBalancer` Service or, for HTTP, an **Ingress** or the newer **Gateway API** that routes by hostname and path. For data, a Pod's filesystem is thrown away when it is replaced, so you request durable storage with a **PersistentVolumeClaim**, which a **StorageClass** fulfils by creating a **PersistentVolume** (for example a cloud disk). **StatefulSets** give databases stable names and one volume per replica.

## Core idea

This page assumes you know Pods, Deployments and Services from [[kubernetes-basics]].

### Part 1: the Kubernetes network model

Kubernetes makes three promises:

1. Every Pod gets its own IP address.
2. Any Pod can reach any other Pod by IP, on any node, without **NAT** (network address translation, rewriting addresses on the way).
3. Agents on a node (like the kubelet) can reach all Pods on that node.

Kubernetes itself does not implement this. A **CNI plugin** (Container Network Interface) does, for example **Cilium**, **Calico**, **Flannel**, or the cloud's own plugin (the AWS VPC CNI gives Pods real VPC addresses). The choice affects performance and which features, such as NetworkPolicy, are enforced.

### Services and how they route

A **Service** selects Pods by label and gets a **ClusterIP**, a virtual IP that exists only as forwarding rules. **kube-proxy** (or the CNI, e.g. Cilium's eBPF mode) programs each node so that packets sent to the ClusterIP are load-balanced to one of the ready Pod IPs. The list of current backend IPs is stored in **EndpointSlice** objects, updated as Pods become ready or disappear.

| Service type | Reachable from | How | Typical use |
| --- | --- | --- | --- |
| `ClusterIP` (default) | Inside the cluster only | Virtual IP plus DNS name | Service-to-service calls |
| `NodePort` | Outside, via any node's IP | Opens the same port (default range 30000 to 32767) on every node | Labs, bare metal, behind your own LB |
| `LoadBalancer` | Internet or VPC | Asks the cloud to create a load balancer that forwards to the nodes or Pods | Exposing one service publicly |
| `ExternalName` | Inside | DNS CNAME to an outside name | Aliasing an external database |
| Headless (`clusterIP: None`) | Inside | DNS returns the Pod IPs directly, no virtual IP | StatefulSets, client-side load balancing |

Each type builds on the previous one: a LoadBalancer Service also has a NodePort and a ClusterIP.

### Cluster DNS

Every cluster runs a DNS server, normally **CoreDNS**. Each Service gets a record:

```text
<service>.<namespace>.svc.cluster.local
```

Pods have a search path, so from the same namespace you can just use `web`, and from another namespace `web.demo`. Headless Services also give each StatefulSet Pod its own name, for example `db-0.db.demo.svc.cluster.local`.

### Ingress and Gateway API: HTTP routing

A LoadBalancer per service gets expensive and gives you no HTTP features. An **Ingress** is one object that says "requests for `shop.example.com/api` go to Service `api`, everything else to `web`", with TLS termination. An Ingress does nothing on its own: you must install an **Ingress controller** (a reverse proxy that watches Ingress objects and configures itself), such as Traefik, HAProxy, or a cloud one like the AWS Load Balancer Controller.

The Ingress API is stable but **frozen**: no new features will be added. Its successor is the **Gateway API** (`gateway.networking.k8s.io/v1`, generally available since v1.0 in 2023), which splits responsibilities across roles:

- **GatewayClass**: which implementation (set up by the platform provider).
- **Gateway**: a listener, e.g. port 443 with a certificate (owned by the cluster operator).
- **HTTPRoute** (also GRPCRoute, TLSRoute...): routing rules (owned by application teams).

It supports things Ingress needed vendor annotations for, such as header matching, traffic splitting by weight (canary releases) and cross-namespace routing. Implementations include Envoy Gateway, Istio, Cilium, NGINX Gateway Fabric, Traefik and the cloud providers' controllers.

One timely fact: the community **ingress-nginx** controller was retired; the Kubernetes project announced in November 2025 that it would only get best-effort maintenance until March 2026 and no updates after that. Existing installs keep working, but new clusters should pick another controller or move to Gateway API.

```mermaid
flowchart LR
  C["Client"] -->|"https://shop.example.com/api"| LB["Cloud load balancer"]
  LB --> GW["Gateway or Ingress controller"]
  GW -->|"path /api"| S1["Service api"]
  GW -->|"path /"| S2["Service web"]
  S1 --> P1["api Pods"]
  S2 --> P2["web Pods"]
  P1 -->|"db.demo.svc"| S3["Headless Service db"]
  S3 --> P3["db-0 with PVC"]
```

### NetworkPolicy: a firewall for Pods

By default every Pod can talk to every other Pod, which is convenient and insecure. A **NetworkPolicy** selects Pods by label and lists the allowed ingress (incoming) and egress (outgoing) traffic. Once any policy selects a Pod for a direction, everything not explicitly allowed in that direction is denied. Policies are enforced by the CNI plugin; a plugin without support (basic Flannel) silently ignores them.

### Part 2: storage

A container's filesystem is **ephemeral**: when the container restarts, writes are lost. Kubernetes offers **volumes** at three levels of durability:

| Kind | Lives as long as | Example |
| --- | --- | --- |
| `emptyDir` | The Pod | Scratch space, sharing files between containers in a Pod |
| `configMap`, `secret`, `projected` | The source object | Config files mounted read-only |
| `persistentVolumeClaim` | Independently of any Pod | Database data |

### PV, PVC and StorageClass

- A **PersistentVolume (PV)** is a piece of real storage in the cluster: an AWS EBS disk, a GCE persistent disk, an NFS share. It is a cluster-wide object.
- A **PersistentVolumeClaim (PVC)** is a request by an application: "I need 10 GiB, mounted read-write by one node". It lives in a namespace.
- A **StorageClass** describes a kind of storage (`gp3` SSD, `standard`) and which **CSI driver** (Container Storage Interface plugin, e.g. the AWS EBS CSI driver) provisions it.

With **dynamic provisioning**, when you create a PVC naming a StorageClass, the CSI driver creates the disk and the PV automatically and **binds** it to the claim. A Pod then mounts the PVC by name. This decoupling means app authors ask for "10 GiB of fast storage" without knowing the cloud details.

```mermaid
flowchart LR
  POD["Pod"] -->|mounts| PVC["PVC 10Gi RWO"]
  PVC -->|bound to| PV["PersistentVolume"]
  SC["StorageClass gp3"] -->|"CSI driver provisions"| PV
  PV --> DISK[("Cloud disk")]
```

Important settings:

- **Access modes**: `ReadWriteOnce` (RWO, mounted read-write by one node; normal block disks), `ReadOnlyMany` (ROX), `ReadWriteMany` (RWX, many nodes at once; needs a shared file system such as NFS or EFS), and `ReadWriteOncePod` (exactly one Pod).
- **Reclaim policy**: what happens to the PV and disk when the PVC is deleted. `Delete` (the default for dynamically provisioned volumes) destroys the disk; `Retain` keeps it for manual recovery.
- **volumeBindingMode: WaitForFirstConsumer**: delays creating the disk until a Pod is scheduled, so the disk ends up in the same availability zone as the Pod.

### StatefulSets

A Deployment treats its Pods as interchangeable: random names, shared or no storage, started in any order. Databases and clustered systems (PostgreSQL, Kafka, Elasticsearch) need the opposite. A **StatefulSet** gives each replica:

- A stable, ordered name: `db-0`, `db-1`, `db-2`.
- A stable DNS name through a headless Service.
- Its own PVC, created from a `volumeClaimTemplates` entry (`data-db-0`, `data-db-1`...), which stays attached to that identity even if the Pod moves to another node.
- Ordered startup and shutdown by default.

Deleting or scaling down a StatefulSet does **not** delete its PVCs by default, to protect data. Running databases on Kubernetes is possible but demanding; many teams use a managed database (e.g. RDS, see [[aws-core]]) or a Kubernetes **operator** that automates backups and failover.

## Explained simply

Think of the cluster as an office building.

- Every employee (Pod) has a desk phone extension (Pod IP), but people move desks all the time, so extensions change.
- A **Service** is a department's hunt-group number: "call 2000 for Sales" rings whichever salesperson is free. **CoreDNS** is the internal phone directory that turns "sales" into 2000.
- The building's **reception** is the Ingress or Gateway: visitors arrive at one front door and are directed by what they ask for ("I'm here for the API team, floor 3").
- A **NetworkPolicy** is the badge system: only Finance badges open the Finance floor.
- For storage, an employee's desk drawer (container filesystem) is cleared whenever they move. Important files go into a **storage locker** (PersistentVolume). You fill in a **request form** (PVC) saying how big a locker you need, and facilities (the StorageClass and its CSI driver) installs one for you.
- A **StatefulSet** is for people with assigned seats and named lockers: "seat 0" always gets locker 0, no matter who sits there after a restart.

## Example

Run these on any cluster with a default StorageClass (kind and minikube include one). Outputs are trimmed; random suffixes and IPs will differ.

### 1. Service DNS from inside the cluster

```bash
kubectl create namespace demo
kubectl -n demo create deployment web --image=nginx:1.27 --replicas=2
kubectl -n demo expose deployment web --port=80      # creates a ClusterIP Service
kubectl -n demo get svc,endpointslices

# Start a throwaway Pod and resolve and call the Service by name
kubectl -n demo run tmp --rm -it --restart=Never --image=busybox:1.37 -- \
  sh -c 'nslookup web.demo.svc.cluster.local; wget -qO- http://web | head -4'
```

Expected output:

```text
NAME          TYPE        CLUSTER-IP      PORT(S)
service/web   ClusterIP   10.96.41.200    80/TCP
NAME                                        ADDRESSTYPE   PORTS   ENDPOINTS
endpointslice.discovery.k8s.io/web-x7d2k    IPv4          80      10.244.0.7,10.244.0.8
Name:   web.demo.svc.cluster.local
Address: 10.96.41.200
<!DOCTYPE html>
<html>
<head>
<title>Welcome to nginx!</title>
pod "tmp" deleted
```

The short name `web` works because the Pod's DNS search path includes `demo.svc.cluster.local`.

### 2. HTTP routing with Ingress and a NetworkPolicy

This assumes an Ingress controller is installed (for kind, follow its ingress guide; Traefik is a common choice). The Ingress routes by path; the policy allows only the controller's namespace to reach `web`.

```yaml
# routing.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
  namespace: demo
spec:
  ingressClassName: traefik          # which controller handles this Ingress
  rules:
    - host: shop.localtest.me        # resolves to 127.0.0.1
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: web
                port: { number: 80 }
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-allow-ingress-only
  namespace: demo
spec:
  podSelector:
    matchLabels: { app: web }        # applies to the web Pods
  policyTypes: [Ingress]
  ingress:
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: traefik   # controller namespace
      ports:
        - port: 80
```

```bash
kubectl apply -f routing.yaml
curl -s http://shop.localtest.me/ | grep title     # via the controller
kubectl -n demo run tmp --rm -it --restart=Never --image=busybox:1.37 -- \
  wget -qO- -T 3 http://web                         # direct, from demo namespace
```

Expected output (with a CNI that enforces policies, such as Calico or Cilium):

```text
ingress.networking.k8s.io/shop created
networkpolicy.networking.k8s.io/web-allow-ingress-only created
<title>Welcome to nginx!</title>
wget: download timed out
pod "tmp" deleted
pod demo/tmp terminated (Error)
```

The same rule in Gateway API would be a `Gateway` plus an `HTTPRoute` with `parentRefs` pointing at the Gateway and `backendRefs: [{name: web, port: 80}]`.

### 3. Persistent storage with a StatefulSet

```yaml
# db.yaml
apiVersion: v1
kind: Service
metadata:
  name: db
  namespace: demo
spec:
  clusterIP: None              # headless: gives each Pod its own DNS name
  selector: { app: db }
  ports: [{ port: 5432 }]
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: db
  namespace: demo
spec:
  serviceName: db
  replicas: 1
  selector:
    matchLabels: { app: db }
  template:
    metadata:
      labels: { app: db }
    spec:
      containers:
        - name: postgres
          image: postgres:17
          env:
            - name: POSTGRES_PASSWORD
              value: demo-only          # use a Secret in real life
            - name: PGDATA
              value: /var/lib/postgresql/data/pgdata
          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql/data
  volumeClaimTemplates:               # one PVC per replica
    - metadata:
        name: data
      spec:
        accessModes: [ReadWriteOnce]
        resources:
          requests:
            storage: 1Gi
```

```bash
kubectl apply -f db.yaml
kubectl -n demo rollout status statefulset/db
kubectl -n demo exec db-0 -- psql -U postgres -c "CREATE TABLE notes(t text); INSERT INTO notes VALUES ('survives');"
kubectl -n demo delete pod db-0                  # simulate a crash
kubectl -n demo wait --for=condition=Ready pod/db-0 --timeout=120s
kubectl -n demo exec db-0 -- psql -U postgres -tc "SELECT t FROM notes;"
kubectl -n demo get pvc
```

Expected output:

```text
service/db created
statefulset.apps/db created
partitioned roll out complete: 1 new pods have been updated...
CREATE TABLE
INSERT 0 1
pod "db-0" deleted
pod/db-0 condition met
 survives
NAME        STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
data-db-0   Bound    pvc-3f1c...                                1Gi        RWO            standard
```

The new `db-0` reattached the same claim `data-db-0`, so the row survived. Clean up with `kubectl delete namespace demo` (this also deletes the PVCs in it and, with the `Delete` reclaim policy, the disks).

## Pitfalls

- **Expecting NetworkPolicy to work on any cluster.** If the CNI does not enforce it, policies are accepted and ignored. Check your plugin, and test with a Pod that should be blocked.
- **Creating an Ingress without a controller.** The object is accepted but nothing listens. Check `kubectl get ingressclass` and that the controller Pods are running; set `ingressClassName`.
- **One LoadBalancer Service per app.** Each creates a separate cloud load balancer and bill. Use one Gateway or Ingress for many HTTP services.
- **Wrong access mode.** Block disks (EBS, PD) are `ReadWriteOnce`. Scaling a Deployment with an RWO PVC beyond one node leaves new Pods stuck in `ContainerCreating` with a multi-attach error. Use a StatefulSet with per-replica volumes, or an RWX file system.
- **Losing data through reclaim policy.** With `Delete`, removing the PVC destroys the disk. For important data use `reclaimPolicy: Retain` or take snapshots (VolumeSnapshot) and real database backups.
- **Zone mismatch.** A disk created in zone A cannot be attached to a node in zone B. Use StorageClasses with `volumeBindingMode: WaitForFirstConsumer`.
- **Hard-coding Pod IPs or relying on NodePort in production.** IPs change and NodePorts are awkward to secure. Use Service DNS names and a proper load balancer.

> **Note:** Pods are cattle, data is not. Anything you need after a restart must live in a PersistentVolume (or outside the cluster), and anything you call must be called by Service name, never by Pod IP.

## Revision questions

<details>
<summary>What are the four main Service types and when would you use each?</summary>

ClusterIP for internal service-to-service traffic; NodePort to open a port on every node (labs, bare metal); LoadBalancer to get a cloud load balancer for external traffic; ExternalName to alias an external DNS name. A headless Service (`clusterIP: None`) returns Pod IPs directly and is used with StatefulSets.

</details>

<details>
<summary>Why is Gateway API replacing Ingress?</summary>

Ingress is minimal and frozen, so advanced features were added through incompatible vendor annotations. Gateway API is a richer, portable standard with role separation (GatewayClass, Gateway, Route), traffic splitting, header matching and multi-protocol routes.

</details>

<details>
<summary>Explain PV, PVC and StorageClass in one sentence each.</summary>

A PersistentVolume is an actual piece of storage in the cluster. A PersistentVolumeClaim is an app's request for storage of a certain size and access mode. A StorageClass defines a type of storage and the CSI driver that dynamically creates PVs to satisfy claims.

</details>

<details>
<summary>What would happen if you ran a 3-replica Deployment that mounts one ReadWriteOnce PVC?</summary>

Replicas scheduled on the same node as the attached disk can start, but replicas on other nodes cannot attach it and get stuck (multi-attach error). Even if they all landed on one node, three database processes writing the same files would corrupt data. Use a StatefulSet with a volume per replica.

</details>

<details>
<summary>Why does a StatefulSet need a headless Service?</summary>

The headless Service gives each Pod a stable DNS name (`db-0.db.namespace.svc.cluster.local`), so peers and clients can address a specific replica, for example the primary database, instead of a random load-balanced one.

</details>

<details>
<summary>Practical: write a NetworkPolicy that denies all incoming traffic to every Pod in namespace `demo`.</summary>

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: demo
spec:
  podSelector: {}          # selects all Pods in the namespace
  policyTypes: [Ingress]   # no ingress rules listed, so all ingress is denied
```

</details>

## Related

- [[kubernetes-basics]]
- [[helm]]
- [[networking-basics]]
- [[aws-core]]
- [[security-devsecops]]
