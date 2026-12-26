# À sourcer : démarre un PostgreSQL jetable et définit DATABASE_URL. Arrêté et effacé en sortie.
PG_BIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)"; PG_BIN="${PG_BIN:-$(dirname "$(command -v initdb)")}"
PG_DIR="$(mktemp -d /tmp/cdp-pg.XXXXXX)"; PG_PORT="${PG_PORT:-54329}"
en_pg() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$1"; else bash -c "$1"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$PG_DIR"
arreter_pg() { en_pg "$PG_BIN/pg_ctl -D $PG_DIR/d -m immediate stop" >/dev/null 2>&1; rm -rf "$PG_DIR"; }
trap arreter_pg EXIT INT TERM
en_pg "$PG_BIN/initdb -D $PG_DIR/d -U cdp -A trust -E UTF8 --locale=C" >/dev/null
en_pg "$PG_BIN/pg_ctl -D $PG_DIR/d -w -o '-p $PG_PORT -k $PG_DIR -c listen_addresses=127.0.0.1' -l $PG_DIR/log start" >/dev/null
export DATABASE_URL="postgres://cdp@127.0.0.1:$PG_PORT/postgres"
