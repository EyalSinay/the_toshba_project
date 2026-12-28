-- Google is the only way to sign in, so passwords are no longer kept.
ALTER TABLE "User" DROP COLUMN "password";
