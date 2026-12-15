terraform {
  required_version = ">= 1.10, < 2.0"

  # State lives on the shared MinIO (minio.data.starci.org, StarCi host config). Credentials come only from the environment:
  # use_lockfile is the S3-native lock (Terraform >= 1.10): a <key>.tflock object beside the state, no DynamoDB.
  backend "s3" {
    bucket = "next-tfstate"
    key    = "app/terraform.tfstate"
    region = "us-east-1"

    # Keep workspace discovery within the service account prefix.
    workspace_key_prefix = "app/workspaces"

    endpoints = {
      s3 = "https://minio.data.starci.org"
    }

    use_path_style              = true
    use_lockfile                = true
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
  }

  required_providers {
    libvirt = {
      source  = "dmacvicar/libvirt"
      version = "= 0.9.9"
    }
  }
}

provider "libvirt" {
  uri = "qemu:///system"
}
