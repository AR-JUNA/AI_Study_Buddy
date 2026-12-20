ALTER TABLE `quizzes` ADD `topic` varchar(255);--> statement-breakpoint
ALTER TABLE `studyTasks` ADD `scheduleCronTaskUid` varchar(65);--> statement-breakpoint
ALTER TABLE `studyTasks` ADD `reminderEnabled` int DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `studyTasks_scheduleCronTaskUid_idx` ON `studyTasks` (`scheduleCronTaskUid`);