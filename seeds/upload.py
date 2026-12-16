import base64
import http.client
import json
import os
from pathlib import Path


def upload():
    payload = Path("/bundle/seeds.json").read_bytes()
    bundle = json.loads(payload)
    entries = bundle["entry"]
    if bundle.get("type") != "transaction" or not entries or any(
        entry["request"]["method"] != "PUT" for entry in entries
    ):
        raise ValueError("Expected a nonempty transaction of seed PUTs")

    password = os.environ["UPLOAD_SEEDS_CLIENT_SECRET"]
    auth = base64.b64encode(f"upload-seeds:{password}".encode()).decode()
    connection = http.client.HTTPSConnection(os.environ["AIDBOX_HOST"], timeout=240)
    try:
        connection.request("POST", "/fhir", body=payload, headers={
            "Authorization": "Basic " + auth,
            "Content-Type": "application/fhir+json",
            "Accept": "application/fhir+json",
        })
        response = connection.getresponse()
        if response.status != 200:
            raise RuntimeError(f"Aidbox rejected the seed transaction (HTTP {response.status})")
    finally:
        connection.close()
    print(f"Uploaded {len(entries)} AU Core seeds")


if __name__ == "__main__":
    upload()
