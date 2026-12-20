CREATE TABLE `pendingPasswordResets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`otpHash` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`attemptCount` int NOT NULL DEFAULT 0,
	`sendCount` int NOT NULL DEFAULT 1,
	`lastSentAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pendingPasswordResets_id` PRIMARY KEY(`id`),
	CONSTRAINT `pendingPasswordResets_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
ALTER TABLE `pendingPasswordResets` ADD CONSTRAINT `pendingPasswordResets_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;