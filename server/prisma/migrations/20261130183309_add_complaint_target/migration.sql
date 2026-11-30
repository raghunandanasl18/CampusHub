-- AlterTable
ALTER TABLE "Complaint" ADD COLUMN     "targetFacultyId" TEXT,
ADD COLUMN     "targetRole" TEXT NOT NULL DEFAULT 'HOD';

-- AddForeignKey
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_targetFacultyId_fkey" FOREIGN KEY ("targetFacultyId") REFERENCES "FacultyProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
