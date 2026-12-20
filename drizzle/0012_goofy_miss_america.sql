CREATE TABLE `pendingEmailChanges` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`email` varchar(320) NOT NULL,
	`otpHash` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`attemptCount` int NOT NULL DEFAULT 0,
	`sendCount` int NOT NULL DEFAULT 1,
	`lastSentAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pendingEmailChanges_id` PRIMARY KEY(`id`),
	CONSTRAINT `pendingEmailChanges_userId_unique` UNIQUE(`userId`),
	CONSTRAINT `pendingEmailChanges_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `pendingEmailChanges` ADD CONSTRAINT `pendingEmailChanges_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;