#!/usr/bin/env bash
# Server hardening: SSH key login only, fail2ban against password guessing, automatic security updates.
#   bash /opt/glim/deploy/vps/harden.sh "ssh-ed25519 AAAA... your-key"
# Your public key comes from Termius: Keychain -> Keys -> + Generate -> copy the PUBLIC key.
# Keep this session open and test a NEW connection with the key before closing it.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run as root."; exit 1; }
KEY="${1:-}"
case "$KEY" in ssh-ed25519\ *|ssh-rsa\ *|ecdsa-sha2-*) ;; *) echo 'Pass your PUBLIC key in quotes, e.g. bash harden.sh "ssh-ed25519 AAAA..."'; exit 1;; esac

echo "==> 1/3 Add your SSH key"
install -d -m 700 /root/.ssh
touch /root/.ssh/authorized_keys && chmod 600 /root/.ssh/authorized_keys
grep -qxF "$KEY" /root/.ssh/authorized_keys || echo "$KEY" >> /root/.ssh/authorized_keys

echo "==> 2/3 fail2ban and automatic security updates"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq && apt-get install -y -qq fail2ban unattended-upgrades >/dev/null
cat > /etc/fail2ban/jail.d/sshd.local <<JAIL
[sshd]
enabled = true
maxretry = 5
findtime = 10m
bantime = 1h
JAIL
systemctl enable --now fail2ban >/dev/null && systemctl restart fail2ban
dpkg-reconfigure -f noninteractive unattended-upgrades >/dev/null

echo "==> 3/3 Turn off password login over SSH"
cat > /etc/ssh/sshd_config.d/10-glim.conf <<SSHD
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
SSHD
sshd -t && (systemctl reload ssh 2>/dev/null || systemctl reload sshd)
cat <<DONE

Done. Password login over SSH is now OFF.
BEFORE closing this window: open a NEW Termius connection to this server using the key.
If the new connection fails, undo in this window with:
  rm /etc/ssh/sshd_config.d/10-glim.conf && systemctl reload ssh
The Cherry Servers web console still works with the root password if you are ever locked out.
DONE
