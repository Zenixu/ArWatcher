-- CreateEnum
CREATE TYPE "RoomVisibility" AS ENUM ('private', 'public');

-- AlterTable
ALTER TABLE "Room" ADD COLUMN     "visibility" "RoomVisibility" NOT NULL DEFAULT 'private';

-- CreateIndex
CREATE INDEX "Room_visibility_status_expiresAt_idx" ON "Room"("visibility", "status", "expiresAt");
