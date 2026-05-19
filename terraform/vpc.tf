resource "alicloud_vpc" "my_vpc" {
  vpc_name   = "myweb-vpc"
  cidr_block = "172.16.0.0/16"
}

resource "alicloud_vswitch" "my_vswitch" {
  vpc_id       = alicloud_vpc.my_vpc.id
  cidr_block   = "172.16.1.0/24"
  zone_id      = "cn-shanghai-b"
  vswitch_name = "myweb-vswitch"
}
