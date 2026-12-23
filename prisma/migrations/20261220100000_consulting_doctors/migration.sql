-- CreateTable
CREATE TABLE `ConsultingDoctor` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ConsultingDoctor_name_key`(`name`),
    INDEX `ConsultingDoctor_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `PatientVisit` ADD COLUMN `doctorId` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `PatientVisit_date_branchId_doctorId_key` ON `PatientVisit`(`date`, `branchId`, `doctorId`);

-- CreateIndex
CREATE INDEX `PatientVisit_doctorId_idx` ON `PatientVisit`(`doctorId`);

-- AddForeignKey
ALTER TABLE `PatientVisit` ADD CONSTRAINT `PatientVisit_doctorId_fkey` FOREIGN KEY (`doctorId`) REFERENCES `ConsultingDoctor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
