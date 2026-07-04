-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "entry" TEXT NOT NULL DEFAULT 'index.html',
ADD COLUMN     "type" TEXT NOT NULL DEFAULT 'pygame',
ALTER COLUMN "code" DROP NOT NULL;
