FROM alpine:3.23@sha256:469c9ea410b9215eaee7976ba6c0639039b444be8e5d638f7abbada189971eb2
# The two tools that take a backup off the VM: age encrypts it, oras pushes it. The commands stand in charts/starci-next/templates/backup.yaml.
# It holds no key: the age recipients are public values of the chart and the robot's password is a mounted secret.
RUN apk add --no-cache age oras-cli
USER 65532:65532
