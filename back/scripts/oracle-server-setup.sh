#!/usr/bin/env bash
#
# Prepares a fresh Oracle Cloud Ubuntu 24.04 server (x86 or ARM) for the Compose stack:
#   1. opens TCP 80/443 in the host firewall and saves the rules,
#   2. installs Docker Engine + the Compose plugin from Docker's apt repository
#      (docs.docker.com/engine/install/ubuntu),
#   3. adds a 2 GB swap file if the server has none.
# Safe to run again.
#
#   sudo bash scripts/oracle-server-setup.sh

set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
    echo "Run this with sudo." >&2
    exit 1
fi

export DEBIAN_FRONTEND=noninteractive
TARGET_USER="${SUDO_USER:-ubuntu}"

# Oracle's Ubuntu images end the INPUT chain with a REJECT rule, so anything not explicitly
# allowed above it is refused even after the VCN security list allows it. New rules go just
# above that REJECT.
open_port() {
    local port="$1"
    if iptables -C INPUT -p tcp --dport "$port" -m conntrack --ctstate NEW -j ACCEPT 2>/dev/null; then
        return
    fi
    local reject_line
    reject_line="$(iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" { print $1; exit }')"
    if [ -n "$reject_line" ]; then
        iptables -I INPUT "$reject_line" -p tcp --dport "$port" -m conntrack --ctstate NEW -j ACCEPT
    else
        iptables -A INPUT -p tcp --dport "$port" -m conntrack --ctstate NEW -j ACCEPT
    fi
}

echo "[setup] opening ports 80 and 443"
apt-get update -q
apt-get install -y -q iptables-persistent
open_port 80
open_port 443
# Saved before Docker is installed: saving afterwards would also persist Docker's own rules,
# which Docker recreates on every start and would then clash with on reboot.
netfilter-persistent save

if ! command -v docker >/dev/null 2>&1; then
    echo "[setup] installing Docker"
    apt-get install -y -q ca-certificates curl
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
    codename="$(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")"
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${codename} stable" \
        > /etc/apt/sources.list.d/docker.list
    apt-get update -q
    apt-get install -y -q docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
usermod -aG docker "$TARGET_USER"

if [ -z "$(swapon --show)" ]; then
    echo "[setup] adding a 2 GB swap file"
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

docker --version
docker compose version
echo "[setup] done. Log out and back in so '${TARGET_USER}' can run docker without sudo."
