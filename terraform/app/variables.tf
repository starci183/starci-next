
variable "vm_ssh_public_key" {
  description = "Public key of the next-app operator. The private key stays on the managed host."
  type        = string
  validation {
    condition     = can(regex("^ssh-ed25519 [A-Za-z0-9+/=]+( [^\\r\\n]*)?$", trimspace(var.vm_ssh_public_key)))
    error_message = "An Ed25519 public key is required."
  }
}

locals {
  storage_pool        = "images"
  base_image          = "/var/lib/libvirt/images/noble-base.img"
  vm_user             = "operator"
  k3s_version         = "v1.37.3+k3s1"
  traefik_trusted_ips = ["192.168.122.1/32"]
  vms = {
    next-app = {
      vcpu        = 4
      memory_gib  = 8
      disk_gib    = 80
      network     = "default"
      mac         = "52:54:00:c0:00:12"
      ip          = "192.168.122.12"
      prefix      = 24
      gateway     = "192.168.122.1"
      role        = "k3s"
      disk_volume = "next-app.qcow2"
      seed_volume = "next-app-seed.iso"
    }
  }
}
