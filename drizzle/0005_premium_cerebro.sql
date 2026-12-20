CREATE TABLE `shareLinks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(96) NOT NULL,
	`userId` int NOT NULL,
	`resourceType` enum('quiz_attempt','study_plan') NOT NULL,
	`resourceId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`revokedAt` timestamp,
	CONSTRAINT `shareLinks_id` PRIMARY KEY(`id`),
	CONSTRAINT `shareLinks_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `shareLinks` ADD CONSTRAINT `shareLinks_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `shareLinks_resource_idx` ON `shareLinks` (`resourceType`,`resourceId`);