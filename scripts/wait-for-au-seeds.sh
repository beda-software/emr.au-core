#!/usr/bin/env bash
set -euo pipefail

revision=$1
image=$2
seed_tree=$3
deadline=$((SECONDS + 1200))

while ((SECONDS < deadline)); do
  source=$(kubectl --request-timeout=20s -n flux-system get ocirepository au-core-seeds -o json)
  kustomization=$(kubectl --request-timeout=20s -n flux-system get kustomization au-core-emr-seeds -o json)

  if jq -e --arg revision "$revision" --arg tree "$seed_tree" '
    .status.artifact.revision == $revision and
    .status.artifact.metadata["software.beda.au-core.seed-tree"] == $tree and
    any(.status.conditions[]?; .type == "Ready" and .status == "True")
  ' <<< "$source" > /dev/null && jq -e --arg revision "$revision" '
    .status.lastAppliedRevision == $revision and
    .status.observedGeneration == .metadata.generation and
    any(.status.conditions[]?; .type == "Ready" and .status == "True")
  ' <<< "$kustomization" > /dev/null; then
    job=$(kubectl --request-timeout=20s -n beda-emrs get job au-core-emr-seeds -o json --ignore-not-found)
    if [[ -n "$job" ]] && jq -e --arg image "$image" '
      any(.spec.template.spec.initContainers[]?; .name == "export-seeds" and .image == $image) and
      any(.spec.template.spec.containers[]?; .name == "upload-seeds" and .image == $image) and
      any(.status.conditions[]?; .type == "Complete" and .status == "True")
    ' <<< "$job" > /dev/null; then
      echo "Seed release $revision completed"
      exit 0
    fi
  fi

  sleep 10
done

echo "Timed out waiting for seed release $revision" >&2
exit 1
