data "alicloud_images" "ubuntu" {
  name_regex = "^ubuntu_22.*64"
  owners     = "system"
}

resource "alicloud_instance" "web_server" {
  instance_name        = "myweb-ecs"
  image_id             = data.alicloud_images.ubuntu.images[0].id
  instance_type        = "ecs.e-c1m2.large"
  security_groups      = [alicloud_security_group.web_sg.id]
  vswitch_id           = alicloud_vswitch.my_vswitch.id
  system_disk_category = "cloud_efficiency"
  system_disk_size     = 40
  password             = var.ecs_password
}
