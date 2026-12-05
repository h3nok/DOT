#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

PYTHON_BIN="${PYTHON_BIN:-$ROOT_DIR/.venv/bin/python3}"
ALEMBIC_BIN="${ALEMBIC_BIN:-$ROOT_DIR/.venv/bin/alembic}"
VITE_BIN="${VITE_BIN:-$ROOT_DIR/frontend/node_modules/.bin/vite}"
COMPOSE_FILE="$ROOT_DIR/docker-compose.orchestrator.yml"

# Ports given on the command line are kept exactly; defaults move aside when
# another project on this machine already holds them (see prepare_port).
EXPLICIT_PORTS=" "
for port_var in ORCHESTRATOR_POSTGRES_PORT ORCHESTRATOR_REDIS_PORT ORCHESTRATOR_MINIO_PORT ORCHESTRATOR_MINIO_CONSOLE_PORT; do
  if [ -n "${!port_var:-}" ]; then
    EXPLICIT_PORTS+="${port_var} "
  fi
done

export ORCHESTRATOR_POSTGRES_PORT="${ORCHESTRATOR_POSTGRES_PORT:-5432}"
export ORCHESTRATOR_REDIS_PORT="${ORCHESTRATOR_REDIS_PORT:-6379}"
export ORCHESTRATOR_MINIO_PORT="${ORCHESTRATOR_MINIO_PORT:-9000}"
export ORCHESTRATOR_MINIO_CONSOLE_PORT="${ORCHESTRATOR_MINIO_CONSOLE_PORT:-9001}"

export ORCHESTRATOR_LOCAL_OBJECT_STORE_ROOT="${ORCHESTRATOR_LOCAL_OBJECT_STORE_ROOT:-.data/orchestrator-objects}"

export VITE_API_BASE_URL="${VITE_API_BASE_URL:-/api}"
export VITE_ORCHESTRATOR_URL="${VITE_ORCHESTRATOR_URL:-http://127.0.0.1:8000}"
export VITE_ORCHESTRATOR_OWNER_ID="${VITE_ORCHESTRATOR_OWNER_ID:-henok}"
export VITE_PROFILE_DELIVERY_OWNER_ID="${VITE_PROFILE_DELIVERY_OWNER_ID:-henok}"
export VITE_PROFILE_DELIVERY_SLUG="${VITE_PROFILE_DELIVERY_SLUG:-henok-profile}"

PIDS=()

fail() {
  echo "dev-stack: $*" >&2
  exit 1
}

require_command() {
  command -v "$1" >/dev/null 2>&1 || fail "missing command '$1'"
}

require_file() {
  [ -e "$1" ] || fail "$2"
}

stop_tree() {
  local pid="$1"
  if command -v pgrep >/dev/null 2>&1; then
    local children
    children="$(pgrep -P "$pid" 2>/dev/null || true)"
    if [ -n "$children" ]; then
      kill $children 2>/dev/null || true
    fi
  fi
  kill "$pid" 2>/dev/null || true
}

cleanup() {
  if [ "${#PIDS[@]}" -gt 0 ]; then
    echo
    echo "Stopping dev stack..."
    for pid in "${PIDS[@]}"; do
      stop_tree "$pid"
    done
    wait "${PIDS[@]}" 2>/dev/null || true
  fi
}

trap cleanup EXIT INT TERM

wait_for_tcp() {
  local name="$1"
  local host="$2"
  local port="$3"
  local max_attempts="${4:-60}"

  echo "Waiting for ${name} on ${host}:${port}..."
  for _ in $(seq 1 "$max_attempts"); do
    if (exec 3<>"/dev/tcp/${host}/${port}") >/dev/null 2>&1; then
      exec 3<&-
      exec 3>&-
      echo "${name} is ready."
      return 0
    fi
    sleep 1
  done

  fail "${name} did not become reachable on ${host}:${port}"
}

port_is_reachable() {
  local host="$1"
  local port="$2"
  (exec 3<>"/dev/tcp/${host}/${port}") >/dev/null 2>&1
}

CHOSEN_PORTS=" "

# Publish a DOT service on its configured host port, or on the next free one.
# A running DOT container keeps the port it already has, so repeated runs do not
# recreate it; a default port held by another project (another stack's Redis on
# 6379, say) moves aside instead of stopping the whole stack. A port set
# explicitly is never moved: if it is busy, say so and stop.
prepare_port() {
  local var="$1"
  local service="$2"
  local container_port="$3"
  local label="$4"
  local configured_port="${!var}"
  local existing_port=""
  local candidate
  local attempts=0

  case "$configured_port" in
    '' | *[!0-9]*) fail "${label} port must be a number, got '${configured_port}'" ;;
  esac

  existing_port="$(docker compose -f "$COMPOSE_FILE" port "$service" "$container_port" 2>/dev/null | head -n 1 | awk -F: '{print $NF}' || true)"
  if [ "$existing_port" = "$configured_port" ]; then
    CHOSEN_PORTS+="${configured_port} "
    return 0
  fi
  if [[ "$EXPLICIT_PORTS" != *" ${var} "* ]] && [[ "$existing_port" =~ ^[0-9]+$ ]]; then
    export "${var}=${existing_port}"
    CHOSEN_PORTS+="${existing_port} "
    echo "Reusing ${label} port ${existing_port} from the running DOT container."
    return 0
  fi

  if ! port_is_reachable "127.0.0.1" "$configured_port" && [[ "$CHOSEN_PORTS" != *" ${configured_port} "* ]]; then
    CHOSEN_PORTS+="${configured_port} "
    return 0
  fi

  if [[ "$EXPLICIT_PORTS" == *" ${var} "* ]]; then
    fail "${label} port ${configured_port} is already in use; stop that service or run ${var}=<free-port> make dev"
  fi

  candidate="$configured_port"
  while [ "$attempts" -lt 50 ]; do
    candidate=$((candidate + 1))
    if [ "$candidate" -gt 65535 ]; then
      break
    fi
    if [[ "$CHOSEN_PORTS" != *" ${candidate} "* ]] && ! port_is_reachable "127.0.0.1" "$candidate"; then
      export "${var}=${candidate}"
      CHOSEN_PORTS+="${candidate} "
      echo "${label} port ${configured_port} is in use by something else; using ${candidate} for DOT."
      return 0
    fi
    attempts=$((attempts + 1))
  done

  fail "could not find a free ${label} port after ${configured_port}"
}

prepare_local_auth_secret() {
  local env_file="$ROOT_DIR/backend/orchestrator/.env"
  local configured_secret=""
  local secret_file="$ROOT_DIR/.data/orchestrator-service-auth-secret"

  if [ -n "${ORCHESTRATOR_SERVICE_AUTH_SECRET:-}" ]; then
    return 0
  fi

  if [ -f "$env_file" ]; then
    configured_secret="$(sed -n 's/^ORCHESTRATOR_SERVICE_AUTH_SECRET=//p' "$env_file" | head -n 1 | tr -d '\r')"
    case "$configured_secret" in
      '' | '""' | "''") ;;
      *) return 0 ;;
    esac
  fi

  mkdir -p "$(dirname "$secret_file")"
  if [ ! -s "$secret_file" ]; then
    (umask 077; "$PYTHON_BIN" -c 'import secrets; print(secrets.token_hex(32))' >"$secret_file")
    echo "Generated a persistent local auth secret in .data/."
  fi

  export ORCHESTRATOR_SERVICE_AUTH_SECRET="$(tr -d '\r\n' <"$secret_file")"
  [ "${#ORCHESTRATOR_SERVICE_AUTH_SECRET}" -ge 32 ] || fail "local auth secret in .data/ is invalid; remove it and rerun make start"
}

start_service() {
  local name="$1"
  local dir="$2"
  shift 2

  echo "Starting ${name}..."
  (
    cd "$dir"
    exec "$@"
  ) &
  PIDS+=("$!")
}

require_command docker
require_file "$PYTHON_BIN" "missing Python venv at .venv; run make install-backend install-orchestrator first"
require_file "$ALEMBIC_BIN" "missing Alembic in .venv; run make install-orchestrator first"
require_file "$VITE_BIN" "missing frontend Vite binary; run make install-frontend first"
require_file "$COMPOSE_FILE" "missing docker-compose.orchestrator.yml"
require_file "$ROOT_DIR/frontend/node_modules" "missing frontend dependencies; run make install-frontend first"

# Reaping this project's own stale dev processes. A previous `make dev` that was
# interrupted (or a stray `make start-*`) leaves uvicorn on :8000 and vite on
# :5173 behind; the new stack then dies on "address already in use" and the whole
# script exits 2. Kill only what is unmistakably ours — this repo's uvicorn,
# dramatiq worker, and vite dev — and leave Docker services and anything else
# (e.g. another tool's sandbox on :8001) alone.
reap_stale() {
  local pattern pids
  for pattern in \
    "uvicorn app.main:app" \
    "dramatiq app.workers.tasks" \
    "frontend/node_modules/.bin.*vite.* dev"; do
    pids="$(pgrep -f "$pattern" 2>/dev/null || true)"
    if [ -n "$pids" ]; then
      # Only kill processes whose command line references this repo, so we never
      # touch an unrelated service that happens to share a binary name.
      for pid in $pids; do
        if tr '\0' ' ' <"/proc/$pid/cmdline" 2>/dev/null | grep -q "$ROOT_DIR"; then
          kill "$pid" 2>/dev/null || true
        fi
      done
    fi
  done
  # Give the OS a moment to release the sockets before we bind them again.
  sleep 1
}

echo "Clearing any stale DOT dev processes..."
reap_stale

prepare_port ORCHESTRATOR_POSTGRES_PORT orchestrator-postgres 5432 "Postgres"
prepare_port ORCHESTRATOR_REDIS_PORT orchestrator-redis 6379 "Redis"
prepare_port ORCHESTRATOR_MINIO_PORT orchestrator-minio 9000 "MinIO"
prepare_port ORCHESTRATOR_MINIO_CONSOLE_PORT orchestrator-minio 9001 "MinIO console"

# The API and worker reach the services on whichever ports they ended up on.
export ORCHESTRATOR_DATABASE_URL="${ORCHESTRATOR_DATABASE_URL:-postgresql+asyncpg://dot:dot@127.0.0.1:${ORCHESTRATOR_POSTGRES_PORT}/dot_orchestrator}"
export ORCHESTRATOR_REDIS_URL="${ORCHESTRATOR_REDIS_URL:-redis://127.0.0.1:${ORCHESTRATOR_REDIS_PORT}/0}"

prepare_local_auth_secret

echo "Starting local infrastructure..."
docker compose -f "$COMPOSE_FILE" up -d

wait_for_tcp "Postgres" "127.0.0.1" "$ORCHESTRATOR_POSTGRES_PORT"
wait_for_tcp "Redis" "127.0.0.1" "$ORCHESTRATOR_REDIS_PORT"
wait_for_tcp "MinIO" "127.0.0.1" "$ORCHESTRATOR_MINIO_PORT"

echo "Applying orchestrator migrations..."
(
  cd "$ROOT_DIR/backend/orchestrator"
  "$ALEMBIC_BIN" upgrade head
)

echo "Seeding profile delivery release..."
(
  cd "$ROOT_DIR/backend/orchestrator"
  "$PYTHON_BIN" scripts/seed_profile_delivery.py
)

start_service "FastAPI orchestrator" "$ROOT_DIR/backend/orchestrator" "$PYTHON_BIN" -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
start_service "orchestrator worker" "$ROOT_DIR/backend/orchestrator" "$PYTHON_BIN" -m dramatiq app.workers.tasks
start_service "Vite frontend" "$ROOT_DIR/frontend" "$VITE_BIN" dev

cat <<EOF

Full dev stack is running.

Frontend:             http://localhost:5173
Frontend owner mode:  http://localhost:5173/?owner=1
Orchestrator API:     http://127.0.0.1:8000/docs
Profile release:      http://localhost:5173/read/henok/henok-profile
MinIO console:        http://127.0.0.1:${ORCHESTRATOR_MINIO_CONSOLE_PORT}

Press Ctrl-C to stop app processes. Docker services stay up; run
make orchestrator-services-down to stop Postgres, Redis, and MinIO.

EOF

while true; do
  for pid in "${PIDS[@]}"; do
    if ! kill -0 "$pid" 2>/dev/null; then
      wait "$pid"
      exit $?
    fi
  done
  sleep 2
done
