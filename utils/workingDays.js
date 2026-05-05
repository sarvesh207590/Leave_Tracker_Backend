/**
 * calculateWorkingDays
 * Counts the number of working days between two dates (inclusive),
 * excluding Saturdays (day 6) and Sundays (day 0).
 *
 * @param {Date|string} startDate
 * @param {Date|string} endDate
 * @returns {number} number of working days
 */
const calculateWorkingDays = (startDate, endDate) => {
    const start = new Date(startDate);
    const end = new Date(endDate);

    // Normalise to midnight to avoid time-of-day issues
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    let count = 0;
    const current = new Date(start);

    while (current <= end) {
        const dayOfWeek = current.getDay(); // 0 = Sunday, 6 = Saturday
        if (dayOfWeek !== 0 && dayOfWeek !== 6) {
            count++;
        }
        current.setDate(current.getDate() + 1);
    }

    return count;
};

module.exports = { calculateWorkingDays };
