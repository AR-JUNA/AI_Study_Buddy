CREATE TABLE `materialChunks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`materialId` int NOT NULL,
	`chunkIndex` int NOT NULL,
	`content` text NOT NULL,
	`tokenEstimate` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `materialChunks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `materialChunks` ADD CONSTRAINT `materialChunks_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `materialChunks` ADD CONSTRAINT `materialChunks_materialId_studyMaterials_id_fk` FOREIGN KEY (`materialId`) REFERENCES `studyMaterials`(`id`) ON DELETE cascade ON UPDATE no action;