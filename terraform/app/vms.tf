locals {
  kib_per_gib = 1024 * 1024

  vm = local.vms
}

resource "libvirt_cloudinit_disk" "seed" {
  for_each = local.vm

  name = "${each.key}-seed"

  user_data = templatefile("${path.module}/templates/user-data.yaml.tftpl", {
    hostname       = each.key
    user           = local.vm_user
    ssh_public_key = trimspace(var.vm_ssh_public_key)
    role           = each.value.role
    k3s_version    = local.k3s_version
    k3s_tag_url    = urlencode(local.k3s_version)
    trusted_ips    = jsonencode(local.traefik_trusted_ips)
  })

  meta_data = yamlencode({
    instance-id    = each.key
    local-hostname = each.key
  })

  # Static address: the VM does not depend on a DHCP reservation of its network.
  network_config = yamlencode({
    version = 2
    ethernets = {
      primary = {
        match     = { name = "en*" }
        dhcp4     = false
        addresses = ["${each.value.ip}/${each.value.prefix}"]
        routes    = [{ to = "default", via = each.value.gateway }]
        nameservers = {
          addresses = [each.value.gateway]
        }
      }
    }
  })
}

resource "libvirt_volume" "seed" {
  for_each = local.vm

  name = each.value.seed_volume
  pool = local.storage_pool

  target = {
    format = { type = "iso" }
  }

  create = {
    content = {
      url = libvirt_cloudinit_disk.seed[each.key].path
    }
  }

  lifecycle {
    prevent_destroy = true
    # Cloud-init is consumed on first boot. A new temporary path does not replace the installed seed.
    ignore_changes = [create, target, capacity, allocation, type]
  }
}

resource "libvirt_volume" "disk" {
  for_each = local.vm

  name     = each.value.disk_volume
  pool     = local.storage_pool
  capacity = each.value.disk_gib * 1024 * 1024 * 1024

  target = {
    format = { type = "qcow2" }
  }

  backing_store = {
    path   = local.base_image
    format = { type = "qcow2" }
  }

  lifecycle {
    prevent_destroy = true
    # Volumes cannot be updated by the provider: a resize is `virsh vol-resize` by hand, then this table.
    ignore_changes = [capacity, allocation, target, backing_store, type]
  }
}

resource "libvirt_domain" "vm" {
  for_each = local.vm

  name        = each.key
  type        = "kvm"
  vcpu        = each.value.vcpu
  memory      = each.value.memory_gib * local.kib_per_gib
  memory_unit = "KiB"
  running     = true
  autostart   = true

  os = {
    type         = "hvm"
    type_arch    = "x86_64"
    boot_devices = [{ dev = "hd" }]
  }

  cpu = {
    mode = "host-passthrough"
  }

  devices = {
    disks = [
      {
        device = "disk"
        driver = { name = "qemu", type = "qcow2" }
        source = {
          volume = {
            pool   = local.storage_pool
            volume = libvirt_volume.disk[each.key].name
          }
        }
        target = { dev = "vda", bus = "virtio" }
      },
      {
        device = "cdrom"
        driver = { name = "qemu", type = "raw" }
        source = {
          volume = {
            pool   = local.storage_pool
            volume = libvirt_volume.seed[each.key].name
          }
        }
        target = { dev = "sda", bus = "sata" }
      },
    ]

    interfaces = [
      {
        model = { type = "virtio" }
        mac   = each.value.mac == null ? null : { address = each.value.mac }
        source = {
          network = { network = each.value.network }
        }
      },
    ]

    consoles = [
      {
        target = { type = "serial", port = 0 }
      },
    ]
  }

  lifecycle {
    prevent_destroy = true
  }
}
