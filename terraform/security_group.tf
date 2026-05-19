resource "alicloud_security_group" "web_sg" {
  name        = "myweb-sg"
  description = "Security group for myweb"
  vpc_id      = alicloud_vpc.my_vpc.id
}

resource "alicloud_security_group_rule" "allow_http" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "80/80"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = "0.0.0.0/0"
  description       = "Allow HTTP"
}

resource "alicloud_security_group_rule" "allow_https" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "443/443"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = "0.0.0.0/0"
  description       = "Allow HTTPS"
}

resource "alicloud_security_group_rule" "allow_ssh" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "22/22"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = "0.0.0.0/0"
  description       = "Allow SSH"
}
