CREATE TABLE content (day INTEGER PRIMARY KEY CHECK(day BETWEEN 1 AND 24), payload TEXT NOT NULL CHECK(json_valid(payload)));
CREATE TABLE sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE INDEX session_expiry ON sessions(expires);
CREATE TABLE login_attempts (scope TEXT PRIMARY KEY, bucket INTEGER NOT NULL, attempts INTEGER NOT NULL);
CREATE TABLE progress (day INTEGER PRIMARY KEY CHECK(day BETWEEN 1 AND 24), opened INTEGER NOT NULL, completed INTEGER, answer TEXT CHECK(answer IS NULL OR json_valid(answer)));
CREATE TABLE theories (id INTEGER PRIMARY KEY CHECK(id BETWEEN 1 AND 3), text TEXT NOT NULL);
CREATE TABLE redemptions (day INTEGER PRIMARY KEY REFERENCES progress(day), redeemed INTEGER NOT NULL);
