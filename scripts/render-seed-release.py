import argparse
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--image", required=True)
parser.add_argument("--output", required=True)
args = parser.parse_args()
source = Path("infra/kustomize/overlays/production/seeds")
output = Path(args.output)
output.mkdir(parents=True, exist_ok=True)
(output / "job.yaml").write_text(
    (source / "job.yaml").read_text().replace("image: au-core-seeds", f"image: {args.image}")
)
(output / "kustomization.yaml").write_text((source / "kustomization.yaml").read_text())
