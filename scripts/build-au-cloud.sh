#!/usr/bin/env bash
set -euo pipefail

patch_file="$PWD/scripts/au-cloud-framework.patch"
git -C contrib/fhir-emr apply --unidiff-zero "$patch_file"
trap 'git -C contrib/fhir-emr apply --unidiff-zero --reverse "$patch_file"' EXIT

cp contrib/emr-config/config.cloud.js contrib/emr-config/config.js
yarn workspace @beda.software/emr build:lib
yarn extract
yarn compile
yarn typecheck
yarn vite build --mode au-cloud
