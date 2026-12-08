import json
import re
import sys
from pathlib import Path

bundle = json.loads(Path(sys.argv[1]).read_text())
entries = bundle["entry"]
assert entries, "The exported AU seed bundle is empty"
resources = {f"{e['resource']['resourceType']}/{e['resource']['id']}" for e in entries}
for entry in entries:
    resource = entry["resource"]
    assert re.fullmatch(r"au-core-[A-Za-z0-9.-]{1,56}", resource["id"]), resource["id"]
    assert entry["request"]["method"] == "PUT", entry["request"]
    if resource["resourceType"] == "Library":
        for dependency in resource.get("relatedArtifact", []):
            if dependency["type"] == "depends-on":
                assert dependency["resource"] in resources, dependency
print(f"Verified {len(entries)} AU-owned seed PUTs and SQL dependencies")
