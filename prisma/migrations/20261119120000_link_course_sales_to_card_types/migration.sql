ALTER TABLE `CourseSale` ADD COLUMN `cardTypeId` VARCHAR(191) NULL;

CREATE INDEX `CourseSale_cardTypeId_idx` ON `CourseSale`(`cardTypeId`);

ALTER TABLE `CourseSale` ADD CONSTRAINT `CourseSale_cardTypeId_fkey`
    FOREIGN KEY (`cardTypeId`) REFERENCES `CardType`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
