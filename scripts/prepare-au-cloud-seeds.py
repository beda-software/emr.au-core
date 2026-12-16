import sys
from pathlib import Path

import yaml


FHIR_BASE_URL = "https://aidbox.emr.cloud.beda.software/fhir"


def prepare(resources: Path) -> None:
    (resources / "Questionnaire/aups-curated-questionnaire.yaml").unlink()
    (resources / "Mapping/curated-aups-extract.yaml").unlink()

    for path in (resources / "Mapping").glob("*.yaml"):
        mapping = yaml.safe_load(path.read_text())
        if mapping["id"] == "create-task-extract":
            task = mapping["body"]["entry"][0]["resource"]
            task["requester"]["reference"] = "{{ 'Organization/' + %requester.id }}"
            task["input"][0]["valueCanonical"] = "{{ '" + FHIR_BASE_URL + "/' + %chosen.reference }}"
        mapping["id"] = f"au-core-{mapping['id']}"
        path.write_text(yaml.safe_dump(mapping, allow_unicode=True, sort_keys=False))

    for path in (resources / "Questionnaire").glob("*.yaml"):
        questionnaire = yaml.safe_load(path.read_text())
        if questionnaire["id"] == "create-task":
            questionnaire["launchContext"].append(
                {"name": {"code": "requester"}, "type": ["Organization"]}
            )
            for option in questionnaire["item"][0]["answerOption"]:
                reference = option["valueReference"]
                reference["reference"] = reference["reference"].replace(
                    "Questionnaire/", "Questionnaire/au-core-", 1
                )
        questionnaire["id"] = f"au-core-{questionnaire['id']}"
        questionnaire["name"] = questionnaire["id"]
        questionnaire["url"] = f"{FHIR_BASE_URL}/Questionnaire/{questionnaire['id']}"
        for mapping in questionnaire.get("mapping", []):
            mapping["reference"] = mapping["reference"].replace(
                "urn:uuid:Mapping:", "urn:uuid:Mapping:au-core-", 1
            )
        path.write_text(yaml.safe_dump(questionnaire, allow_unicode=True, sort_keys=False))


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
