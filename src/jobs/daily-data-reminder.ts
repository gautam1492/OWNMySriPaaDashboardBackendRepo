import { disconnectDatabase } from "../config/database.js";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { sendDailyDataReminders } from "../modules/notifications/daily-data-reminder.service.js";
import { safeErrorMetadata } from "../utils/safeError.js";

async function run() {
    if (env.DAILY_DATA_REMINDER_SCHEDULER !== "cron") {
        logger.error("Set DAILY_DATA_REMINDER_SCHEDULER=cron before running the standalone job");
        process.exitCode = 1;
        return;
    }

    // Bound the run so a stuck process does not occupy the next 15-minute slot.
    const timeout = setTimeout(() => {
        process.stderr.write("Daily data reminder job exceeded its 12-minute deadline\n", () => {
            process.exit(1);
        });
    }, 12 * 60 * 1000);

    try {
        const result = await sendDailyDataReminders();
        logger.info(result, "Daily data reminder run finished");
        if (result.failed) process.exitCode = 1;
    } catch (error) {
        logger.error(safeErrorMetadata(error), "Daily data reminder job failed");
        process.exitCode = 1;
    } finally {
        try {
            await disconnectDatabase();
        } catch (error) {
            logger.error(
                safeErrorMetadata(error),
                "Daily data reminder database disconnect failed",
            );
            process.exitCode = 1;
        } finally {
            clearTimeout(timeout);
        }
    }
}

await run();
