-- Invitely: designed invitations, guest lists with personal links, per-ceremony replies,
-- the event planner, and admin-made templates. An invitation is an OpenRSVP event plus
-- the design config stored here; its guests are OpenRSVP attendees.

CREATE TABLE invitely_invites (
    event_id         TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
    slug             TEXT NOT NULL UNIQUE,
    event_type       TEXT NOT NULL CHECK(event_type IN ('wedding','engagement','housewarming','birthday','corporate')),
    published        BOOLEAN NOT NULL DEFAULT FALSE,
    config           TEXT NOT NULL DEFAULT '{}',
    total_budget     REAL,
    category_budgets TEXT NOT NULL DEFAULT '{}',
    created_at       TEXT NOT NULL,
    updated_at       TEXT NOT NULL
);

-- What Invitely keeps about each attendee beyond OpenRSVP's own columns. Guests the host
-- added have invited = TRUE; people who replied through the open link have invited = FALSE.
CREATE TABLE invitely_guests (
    attendee_id     TEXT PRIMARY KEY REFERENCES attendees(id) ON DELETE CASCADE,
    event_id        TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    invited         BOOLEAN NOT NULL DEFAULT TRUE,
    phone           TEXT,
    events          TEXT NOT NULL DEFAULT '[]',
    group_name      TEXT,
    meal            TEXT,
    hotel           TEXT,
    transport       TEXT,
    sent_at         TEXT,
    responded_at    TEXT,
    email           TEXT,
    company         TEXT,
    party_size      INTEGER NOT NULL DEFAULT 0,
    attended_events TEXT NOT NULL DEFAULT '[]',
    responses       TEXT NOT NULL DEFAULT '{}',
    note            TEXT,
    ticket_code     TEXT UNIQUE,
    checked_in_at   TEXT,
    created_at      TEXT NOT NULL
);
CREATE INDEX idx_invitely_guests_event ON invitely_guests(event_id);

CREATE TABLE invitely_tasks (
    id         TEXT PRIMARY KEY,
    event_id   TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    category   TEXT NOT NULL DEFAULT 'General',
    due_date   TEXT,
    done       BOOLEAN NOT NULL DEFAULT FALSE,
    assignee   TEXT,
    priority   TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low','medium','high')),
    created_at TEXT NOT NULL
);
CREATE INDEX idx_invitely_tasks_event ON invitely_tasks(event_id);

CREATE TABLE invitely_expenses (
    id         TEXT PRIMARY KEY,
    event_id   TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    category   TEXT NOT NULL DEFAULT 'Miscellaneous',
    vendor     TEXT NOT NULL DEFAULT '',
    quoted     REAL NOT NULL DEFAULT 0,
    paid       REAL NOT NULL DEFAULT 0,
    due_date   TEXT,
    note       TEXT,
    created_at TEXT NOT NULL
);
CREATE INDEX idx_invitely_expenses_event ON invitely_expenses(event_id);

CREATE TABLE invitely_vendors (
    id            TEXT PRIMARY KEY,
    event_id      TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    category      TEXT NOT NULL DEFAULT 'Miscellaneous',
    name          TEXT NOT NULL DEFAULT '',
    contact_name  TEXT,
    contact_phone TEXT,
    contact_email TEXT,
    quoted        REAL NOT NULL DEFAULT 0,
    paid          REAL NOT NULL DEFAULT 0,
    status        TEXT NOT NULL DEFAULT 'Shortlisted' CHECK(status IN ('Shortlisted','Contacted','Negotiating','Confirmed','Completed')),
    arrived       BOOLEAN NOT NULL DEFAULT FALSE,
    due_date      TEXT,
    note          TEXT,
    created_at    TEXT NOT NULL
);
CREATE INDEX idx_invitely_vendors_event ON invitely_vendors(event_id);

CREATE TABLE invitely_timeline_items (
    id              TEXT PRIMARY KEY,
    event_id        TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    title           TEXT NOT NULL,
    starts_at       TEXT,
    note            TEXT,
    location        TEXT,
    assignee        TEXT,
    vendor          TEXT,
    show_on_website BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_at      TEXT NOT NULL
);
CREATE INDEX idx_invitely_timeline_event ON invitely_timeline_items(event_id);

CREATE TABLE invitely_accommodations (
    id             TEXT PRIMARY KEY,
    event_id       TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    hotel_name     TEXT NOT NULL DEFAULT '',
    rooms_booked   INTEGER NOT NULL DEFAULT 0,
    guests_count   INTEGER NOT NULL DEFAULT 0,
    check_in       TEXT,
    check_out      TEXT,
    payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK(payment_status IN ('Pending','Partial','Paid')),
    note           TEXT,
    created_at     TEXT NOT NULL
);
CREATE INDEX idx_invitely_accommodations_event ON invitely_accommodations(event_id);

CREATE TABLE invitely_transport_items (
    id           TEXT PRIMARY KEY,
    event_id     TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    title        TEXT NOT NULL DEFAULT '',
    mode         TEXT NOT NULL DEFAULT 'Vehicle',
    details      TEXT,
    guests_count INTEGER NOT NULL DEFAULT 0,
    time_note    TEXT,
    created_at   TEXT NOT NULL
);
CREATE INDEX idx_invitely_transport_event ON invitely_transport_items(event_id);

CREATE TABLE invitely_documents (
    id         TEXT PRIMARY KEY,
    event_id   TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    category   TEXT NOT NULL DEFAULT 'Other',
    file_url   TEXT NOT NULL,
    file_name  TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);
CREATE INDEX idx_invitely_documents_event ON invitely_documents(event_id);

CREATE TABLE invitely_notes (
    event_id   TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
    body       TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
);

-- People the owner asked to help plan. Access is by verified sign-in email, so an
-- invitation can go out before the person has an account.
CREATE TABLE invitely_team (
    id         TEXT PRIMARY KEY,
    event_id   TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    email      TEXT NOT NULL,
    role       TEXT NOT NULL DEFAULT 'planner' CHECK(role IN ('planner','family','finance','vendor')),
    invited_at TEXT NOT NULL,
    UNIQUE(event_id, email)
);
CREATE INDEX idx_invitely_team_email ON invitely_team(email);

-- Templates made by admins. The built-in set ships with the web app; these are added to it.
CREATE TABLE invitely_templates (
    key        TEXT PRIMARY KEY,
    data       TEXT NOT NULL,
    published  BOOLEAN NOT NULL DEFAULT FALSE,
    created_by TEXT REFERENCES organizers(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
