-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "multiplayer" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "ownerId" TEXT;

-- AlterTable
ALTER TABLE "user" ALTER COLUMN "role" SET DEFAULT 'user';

-- Security fix: every account created before this migration was stored with
-- role='admin' (the old default), which gave every student the user-management
-- endpoints. Changing the default alone does NOT touch existing rows, so
-- demote everyone here. The account in ADMIN_EMAIL is promoted back to 'admin'
-- on boot (lib/auth/bootstrap.ts), so the platform fails closed: after this
-- migration nobody is an admin until the bootstrap runs.
UPDATE "user" SET "role" = 'user' WHERE "role" <> 'user';

-- CreateIndex
CREATE INDEX "Game_ownerId_idx" ON "Game"("ownerId");

-- AddForeignKey
ALTER TABLE "Game" ADD CONSTRAINT "Game_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
