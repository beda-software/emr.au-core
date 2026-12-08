import base64
import http.client
import json
import os
from pathlib import Path


def upload():
    payload = Path("/bundle/seeds.json").read_bytes()
    bundle = json.loads(payload)
    if not bundle["entry"] or any(
        not entry["resource"]["id"].startswith("au-core-") for entry in bundle["entry"]
    ):
        raise ValueError("The AU seed upload must contain only AU-owned resources")
    auth = base64.b64encode(
        f"upload-seeds:{os.environ['UPLOAD_SEEDS_CLIENT_SECRET']}".encode()
    ).decode()
    connection = http.client.HTTPSConnection(os.environ["AIDBOX_HOST"], timeout=240)
    try:
        connection.request("POST", "/fhir", body=payload, headers={
            "Authorization": "Basic " + auth,
            "Content-Type": "application/fhir+json",
            "Accept": "application/fhir+json",
        })
        response = connection.getresponse()
        if response.status != 200:
            raise RuntimeError(f"Aidbox rejected the AU seed transaction (HTTP {response.status})")
    finally:
        connection.close()
    print(f"Uploaded {len(bundle['entry'])} AU Core seeds")


if __name__ == "__main__":
    upload()
