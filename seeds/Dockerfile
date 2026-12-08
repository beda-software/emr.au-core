FROM bedasoftware/fhirsnake@sha256:e9dd64536b9b31501b0314c5c81caa16de354680b666fb3ce614d93767840f33
WORKDIR /app
COPY resources/ /app/resources/init-seeds/
COPY seeds/upload.py /app/upload.py
USER 65532:65532
