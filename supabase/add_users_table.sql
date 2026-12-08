-- =============================================================================
-- Run this in Supabase SQL Editor to add the users table + 5 Traffic Authorities
-- Default Password for all 5 Vijayawada Traffic Authority accounts: traffic123
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
    user_id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'User',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

INSERT INTO users (name, email, password_hash, role)
VALUES
    (
        'Karunakar',
        'karunakar@vjdtraffic.gov',
        '9aa80b902546710dad620323c99190b6$725c26c09468844071252db628ff2e039009830cb34f095b711caddb5f871f2f',
        'Admin'
    ),
    (
        'Bulli Raju',
        'bulliraju@vjdtraffic.gov',
        '9aa80b902546710dad620323c99190b6$725c26c09468844071252db628ff2e039009830cb34f095b711caddb5f871f2f',
        'Admin'
    ),
    (
        'Yasaswi',
        'yasaswi@vjdtraffic.gov',
        '9aa80b902546710dad620323c99190b6$725c26c09468844071252db628ff2e039009830cb34f095b711caddb5f871f2f',
        'Admin'
    ),
    (
        'Vignesh',
        'vignesh@vjdtraffic.gov',
        '9aa80b902546710dad620323c99190b6$725c26c09468844071252db628ff2e039009830cb34f095b711caddb5f871f2f',
        'Admin'
    ),
    (
        'Mayank',
        'mayank@vjdtraffic.gov',
        '9aa80b902546710dad620323c99190b6$725c26c09468844071252db628ff2e039009830cb34f095b711caddb5f871f2f',
        'Admin'
    )
ON CONFLICT (email) DO NOTHING;
