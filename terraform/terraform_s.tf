terraform {
  backend "s3" {
    bucket       = "rahul-terraform-state-847291"
    key          = "dev/vpc/terraform.tfstate"
    region       = "ap-south-1"
    use_lockfile = true
  }
}