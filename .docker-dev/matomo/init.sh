#!/usr/bin/env bash
# Installation non interactive de Matomo (dev local)
# - pilote l'assistant d'installation web (pas de CLI d'installation dans Matomo)
# - crée le super utilisateur et le site "Explorer les cartes" (idSite=1)
# - rafraîchit les rapports du jour toutes les 10s (au lieu de 15 min)
# Idempotent : ne fait rien si Matomo est déjà installé.
set -euo pipefail

CONFIG=/var/www/html/config/config.ini.php
URL="${MATOMO_URL:-http://cartesgouvfr-matomo-dev}"
HOST="${MATOMO_HOST:-localhost:8084}"
JAR=$(mktemp)

# l'assistant doit voir l'hôte public pour l'inscrire dans trusted_hosts
req() {
  local action="$1"; shift
  curl -sS -f --noproxy "*" -o /dev/null -b "$JAR" -c "$JAR" -H "Host: ${HOST}" \
    "${URL}/index.php?action=${action}" "$@"
}

echo "[matomo-init] attente de Matomo (${URL})..."
for _ in $(seq 1 60); do
  curl -s -f --noproxy "*" -o /dev/null -H "Host: ${HOST}" "${URL}/index.php" && break
  sleep 2
done

if grep -q '^installation_in_progress' "$CONFIG" 2>/dev/null; then
  echo "[matomo-init] installation précédente interrompue : supprimer les volumes"
  echo "              (docker compose -f .docker-dev/matomo/docker-compose.yml down -v)"
  exit 1
fi

installed() { grep -q '^\[database\]' "$CONFIG" 2>/dev/null; }

if installed; then
  echo "[matomo-init] Matomo déjà installé, rien à faire."
else
  echo "[matomo-init] installation..."
  req welcome
  req systemCheck
  req databaseSetup \
    --data-urlencode "host=${MATOMO_DATABASE_HOST:-cartesgouvfr-matomo-db-dev}" \
    --data-urlencode "username=${MATOMO_DATABASE_USERNAME:-matomo}" \
    --data-urlencode "password=${MATOMO_DATABASE_PASSWORD:-matomo}" \
    --data-urlencode "dbname=${MATOMO_DATABASE_DBNAME:-matomo}" \
    --data-urlencode "tables_prefix=matomo_" \
    --data-urlencode "adapter=PDO\\MYSQL" \
    --data-urlencode "schema=Mariadb" \
    --data-urlencode "submit=Next"
  req tablesCreation
  req setupSuperUser \
    --data-urlencode "login=${MATOMO_ADMIN_LOGIN}" \
    --data-urlencode "password=${MATOMO_ADMIN_PASSWORD}" \
    --data-urlencode "password_bis=${MATOMO_ADMIN_PASSWORD}" \
    --data-urlencode "email=${MATOMO_ADMIN_EMAIL}" \
    --data-urlencode "submit=Next"
  req firstWebsiteSetup \
    --data-urlencode "siteName=${MATOMO_SITE_NAME}" \
    --data-urlencode "url=${MATOMO_SITE_URL}" \
    --data-urlencode "timezone=Europe/Paris" \
    --data-urlencode "ecommerce=0" \
    --data-urlencode "submit=Next"
  # page d'affichage du code de suivi : peut échouer (500) sans conséquence
  req trackingCode 2>/dev/null || true
  req finished \
    --data-urlencode "do_not_track=0" \
    --data-urlencode "anonymise_ip=1" \
    --data-urlencode "submit=Continue"
fi

if grep -q '^installation_in_progress' "$CONFIG" 2>/dev/null || ! installed; then
  echo "[matomo-init] ECHEC de l'installation" >&2
  exit 1
fi

# rapports du jour recalculés au plus toutes les 10s (navigation dans l'interface)
php /var/www/html/console config:set \
  --section=General --key=time_before_today_archive_considered_outdated --value=10
# interface en français par défaut
php /var/www/html/console config:set \
  --section=General --key=default_language --value=fr

echo "[matomo-init] OK : http://${HOST} (${MATOMO_ADMIN_LOGIN} / ${MATOMO_ADMIN_PASSWORD}), idSite=1"
