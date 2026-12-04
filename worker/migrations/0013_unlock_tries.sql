-- Wrong team unlock keys (teamUnlock in src/index.ts), kept an hour per network so the key can't be guessed.
CREATE TABLE unlock_tries (ip TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX unlock_tries_ip ON unlock_tries (ip, at);
