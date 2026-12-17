#!/usr/bin/env bash
set -euo pipefail

output=$1
image_digest=$2
seed_tree=${3:-}
overlay=$(mktemp -d)
trap 'rm -rf "$overlay"' EXIT

cp -R infra/kustomize/seeds "$overlay/base"
cat > "$overlay/kustomization.yaml" <<EOF
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - base
images:
  - name: ghcr.io/beda-software/emr.au-core/seeds
    digest: $image_digest
EOF

# Omit the pod template annotation only when bootstrapping the already completed seed Job.
if [[ -n "$seed_tree" ]]; then
  cat >> "$overlay/kustomization.yaml" <<EOF
patches:
  - target:
      group: batch
      version: v1
      kind: Job
      name: au-core-emr-seeds
    patch: |
      apiVersion: batch/v1
      kind: Job
      metadata:
        name: au-core-emr-seeds
      spec:
        template:
          metadata:
            annotations:
              au-core.beda.software/seed-tree: "$seed_tree"
EOF
fi

mkdir -p "$output"
kubectl kustomize "$overlay" > "$output/job.yaml"
cat > "$output/kustomization.yaml" <<EOF
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - job.yaml
EOF
