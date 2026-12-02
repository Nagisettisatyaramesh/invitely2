-- Guests' wishes on an invitation, shown in its wish book when the host turns it on.
CREATE TABLE invitely_wishes (
    id         TEXT PRIMARY KEY,
    event_id   TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    message    TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX idx_invitely_wishes_event ON invitely_wishes(event_id, created_at);
