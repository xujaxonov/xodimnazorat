#!/usr/bin/env bash
# Serverga yangilash: bash deploy.sh
# Kod yangilanadi, server .env va data/ (baza) tegilmaydi.
set -euo pipefail
cd "$(dirname "$0")"
KEY=~/.ssh/ishnazorat_vps
HOST=root@185.196.215.134
DIR=/opt/usta-nazorat

npm test
tar czf /tmp/usta-nazorat.tgz package.json README.md .env.example src public
scp -i "$KEY" /tmp/usta-nazorat.tgz "$HOST:/tmp/usta-nazorat.tgz"
ssh -i "$KEY" "$HOST" "set -e; mkdir -p $DIR/data; cd $DIR; rm -rf src public; tar xzf /tmp/usta-nazorat.tgz; rm /tmp/usta-nazorat.tgz; systemctl restart usta-nazorat; sleep 2; systemctl is-active usta-nazorat"
curl -s -o /dev/null -w "panel: %{http_code}\n" https://usta.185.196.215.134.sslip.io/
