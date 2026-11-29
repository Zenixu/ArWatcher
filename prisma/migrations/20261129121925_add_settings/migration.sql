-- AlterTable
ALTER TABLE "Room" ADD COLUMN     "allowRequests" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "title" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "preferences" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "sessionVersion" INTEGER NOT NULL DEFAULT 0;
