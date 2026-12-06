export const schema = `
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  role          TEXT NOT NULL CHECK (role IN ('admin','tenant')),
  name          TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  password_hash TEXT,
  login_code    TEXT UNIQUE,
  flat_id       INTEGER,
  move_in       DATE,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- an email can be reused once the old account is closed (for example a tenant who moved out)
CREATE UNIQUE INDEX IF NOT EXISTS users_active_email ON users (email) WHERE active AND email IS NOT NULL;

CREATE SEQUENCE IF NOT EXISTS receipt_seq START 1000;

CREATE TABLE IF NOT EXISTS flats (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  number      TEXT NOT NULL,
  floor       INTEGER NOT NULL DEFAULT 1,
  area        INTEGER,
  bedrooms    INTEGER,
  status      TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available','booked','repair')),
  rent        INTEGER NOT NULL DEFAULT 0,
  maintenance INTEGER NOT NULL DEFAULT 0,
  service     INTEGER NOT NULL DEFAULT 0,
  elevator    INTEGER NOT NULL DEFAULT 0,
  security    INTEGER NOT NULL DEFAULT 0,
  society     INTEGER NOT NULL DEFAULT 0,
  tenant_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (number)
);

CREATE TABLE IF NOT EXISTS bills (
  id         SERIAL PRIMARY KEY,
  flat_id    INTEGER NOT NULL REFERENCES flats(id) ON DELETE CASCADE,
  tenant_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  month      TEXT NOT NULL,
  items      JSONB NOT NULL,
  total      INTEGER NOT NULL,
  due_date   DATE NOT NULL,
  status     TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','cash_requested','paid')),
  paid_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (flat_id, month)
);

CREATE TABLE IF NOT EXISTS payments (
  id           SERIAL PRIMARY KEY,
  receipt_no   TEXT UNIQUE NOT NULL,
  bill_id      INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  tenant_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  amount       INTEGER NOT NULL,
  method       TEXT NOT NULL CHECK (method IN ('online','cash','bank','bkash')),
  reference    TEXT,
  received_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  title      TEXT NOT NULL,
  message    TEXT NOT NULL,
  type       TEXT NOT NULL DEFAULT 'notice' CHECK (type IN ('notice','bill','maintenance','custom')),
  flat_id    INTEGER REFERENCES flats(id) ON DELETE CASCADE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_reads (
  notification_id INTEGER REFERENCES notifications(id) ON DELETE CASCADE,
  user_id         INTEGER REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (notification_id, user_id)
);

CREATE TABLE IF NOT EXISTS files (
  id         SERIAL PRIMARY KEY,
  owner_id   INTEGER REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('document','maintenance')),
  name       TEXT NOT NULL,
  mime       TEXT NOT NULL,
  size       INTEGER NOT NULL,
  data       BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS maintenance (
  id          SERIAL PRIMARY KEY,
  tenant_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  flat_id     INTEGER REFERENCES flats(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  priority    TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','urgent')),
  status      TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','in_progress','done')),
  admin_note  TEXT,
  image_id    INTEGER REFERENCES files(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
  id         SERIAL PRIMARY KEY,
  title      TEXT NOT NULL,
  category   TEXT NOT NULL DEFAULT 'other',
  amount     INTEGER NOT NULL,
  spent_on   DATE NOT NULL,
  note       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activity (
  id         SERIAL PRIMARY KEY,
  kind       TEXT NOT NULL,
  text       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;
