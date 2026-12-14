"""Versioned, additive SQLite migrations, executed inside one startup transaction."""

SCHEMA_VERSION = 2


def migrate_incident_schema(db):
    version = db.execute("PRAGMA user_version").fetchone()[0]
    if version not in (0, 1, SCHEMA_VERSION):
        raise ValueError("Unsupported incident schema")
    if version == 0:
        if db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").fetchone():
            raise ValueError("Unversioned incident schema")
        db.execute("CREATE TABLE reports (id TEXT PRIMARY KEY, payload TEXT NOT NULL, photo BLOB CHECK(photo IS NULL OR length(photo)<=1048576))")
        db.execute("CREATE TABLE events (incident_id TEXT NOT NULL, sequence INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('open','in_progress','resolved')), created_at TEXT NOT NULL, PRIMARY KEY(incident_id, sequence))")
    if version < 2:
        # v1 -> v2 never rewrites reports, JPEGs or existing history, including seed events.
        db.execute("""CREATE TABLE report_requests (
            request_key TEXT PRIMARY KEY CHECK(length(request_key)=36),
            request_hash TEXT NOT NULL CHECK(length(request_hash)=64),
            incident_id TEXT NOT NULL UNIQUE REFERENCES reports(id) ON DELETE RESTRICT
        )""")
        db.execute("PRAGMA user_version=2")
