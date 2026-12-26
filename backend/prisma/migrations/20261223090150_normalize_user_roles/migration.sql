-- The next migration allows only the roles "user" and "admin". The app gives rights only to
-- "admin", so any other value already works like "user". No rights are lost here.
UPDATE "User" SET "role" = 'user' WHERE "role" NOT IN ('user', 'admin');
