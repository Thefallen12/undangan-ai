ALTER TABLE "Guest" ADD COLUMN "sender" TEXT NOT NULL DEFAULT '201';
ALTER TABLE "Wish" ADD COLUMN "sender" TEXT NOT NULL DEFAULT '201';
ALTER TABLE "WeddingSetting" ADD COLUMN "sender" TEXT NOT NULL DEFAULT '201';
ALTER TABLE "Event" ADD COLUMN "sender" TEXT NOT NULL DEFAULT '201';
ALTER TABLE "Gift" ADD COLUMN "sender" TEXT NOT NULL DEFAULT '201';
ALTER TABLE "GalleryPhoto" ADD COLUMN "sender" TEXT NOT NULL DEFAULT '201';

DROP INDEX "Guest_slug_key";
DROP INDEX "Guest_name_idx";
DROP INDEX "WeddingSetting_section_key_key";

CREATE UNIQUE INDEX "Guest_sender_slug_key" ON "Guest"("sender", "slug");
CREATE INDEX "Guest_sender_name_idx" ON "Guest"("sender", "name");
CREATE UNIQUE INDEX "WeddingSetting_sender_section_key_key" ON "WeddingSetting"("sender", "section", "key");
