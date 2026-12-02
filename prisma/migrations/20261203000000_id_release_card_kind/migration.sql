-- Who the ID card on a release is for. Empty on older records, which count as student cards.
ALTER TABLE "IdReleaseEntry" ADD COLUMN "cardKind" "IdSlingKind";
