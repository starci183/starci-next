# next-app

The app owns one libvirt guest on sv-hk-1. It has 4 vCPU, 8 GiB RAM, an 80 GiB qcow2 overlay in pool images and a private interface on the default network.
Reserve 192.168.122.12 for 52:54:00:c0:00:12 before the first apply. No existing domain or volume is imported.
The base image belongs to the host and must stay in place.

Use StarCi's managed VPS procedure on the host. The next-tfstate bucket at https://minio.data.starci.org
holds the terraform.tfstate object under the app prefix and its native lock. Grant state access only to this project.
The operator public key is TF_VAR_vm_ssh_public_key. Keep the private key and backend credentials on the host.
Run terraform init -lockfile=readonly, terraform validate and terraform plan -out=tfplan. Check the resource list.
Only the next-app seed, two volumes and domain can be created on first boot. Stop for any deletion, replacement or unrelated change.
Apply that exact reviewed plan. Verify cloud-init and k3s readiness before a chart deploy. Neither step changes the existing edge.
