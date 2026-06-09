// Timezone utility for Dar es Salaam (East Africa Time - UTC+3)
// This ensures consistent timestamps across the application

/**
 * Get current timestamp in East Africa Time (UTC+3)
 * Returns ISO string format: YYYY-MM-DD HH:MM:SS
 */
function getEATTimestamp() {
    const eatTime = new Date(Date.now() + (3 * 60 * 60 * 1000));
    return eatTime.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * Get business day timestamp for recording
 * If current time is before 05:59, it belongs to previous business day
 * Returns timestamp in business day context
 */
function getBusinessDayTimestamp() {
    const businessDay = getBusinessDayRange();
    const now = getEATTimestamp();

    // Always stamp with the business day date (start boundary date) and the current EAT time.
    // This avoids relying on the server machine's local timezone.
    const businessDayDate = businessDay.start.slice(0, 10);
    return businessDayDate + ' ' + now.slice(11, 19);
}

/**
 * Get current date in EAT (YYYY-MM-DD)
 */
function getEATDate() {
    return getEATTimestamp().slice(0, 10);
}

/**
 * Get current time in EAT (HH:MM:SS)
 */
function getEATTime() {
    return getEATTimestamp().slice(11, 19);
}

/**
 * Convert any date to EAT timestamp string
 */
function toEATTimestamp(date) {
    const d = new Date(date);
    const eatTime = new Date(d.getTime() + (3 * 60 * 60 * 1000));
    return eatTime.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * Convert any timestamp to business day date
 * Returns the date that the timestamp belongs to in business day terms
 */
function toBusinessDayDate(timestamp) {
    // Parse the timestamp (assuming it's in EAT)
    const date = new Date(timestamp + 'Z'); // Add Z to treat as UTC
    const eatTime = new Date(date.getTime() + (3 * 60 * 60 * 1000));
    
    const currentHour = eatTime.getUTCHours();
    const currentMinute = eatTime.getUTCMinutes();
    
    // If before 05:59, it belongs to previous business day
    if (currentHour < 5 || (currentHour === 5 && currentMinute <= 59)) {
        eatTime.setUTCDate(eatTime.getUTCDate() - 1);
    }
    
    return eatTime.toISOString().slice(0, 10); // YYYY-MM-DD
}

/**
 * Get business day boundaries for EAT
 * Business day: 05:59:01 AM to 05:59:00 AM next day
 */
function getBusinessDayRange() {
    const eatNow = new Date(Date.now() + (3 * 60 * 60 * 1000));
    
    const currentHour = eatNow.getUTCHours();
    const currentMinute = eatNow.getUTCMinutes();
    
    let startDate = new Date(eatNow);
    
    // If before 05:59, we're still in previous day's business day
    if (currentHour < 5 || (currentHour === 5 && currentMinute <= 59)) {
        startDate.setUTCDate(startDate.getUTCDate() - 1);
    }
    
    // Set start to 05:59:01
    startDate.setUTCHours(5, 59, 1, 0);
    
    // End is next day at 05:59:00
    const endDate = new Date(startDate);
    endDate.setUTCDate(endDate.getUTCDate() + 1);
    endDate.setUTCHours(5, 59, 0, 0);
    
    return {
        start: startDate.toISOString().slice(0, 19).replace('T', ' '),
        end: endDate.toISOString().slice(0, 19).replace('T', ' ')
    };
}

/**
 * Get business day filter for SQL queries
 * Adjusts for device calendar day timestamps
 */
function getBusinessDayFilter(date = null) {
    if (!date) {
        const businessDay = getBusinessDayRange();
        return {
            start: businessDay.start,
            end: businessDay.end
        };
    }

    const start = `${date} 05:59:01`;

    const targetDate = new Date(date + 'T00:00:00Z');
    if (Number.isNaN(targetDate.getTime())) {
        return {
            start,
            end: `${date} 05:59:00`
        };
    }

    targetDate.setUTCDate(targetDate.getUTCDate() + 1);
    const pad = (n) => String(n).padStart(2, '0');
    const nextDate = `${targetDate.getUTCFullYear()}-${pad(targetDate.getUTCMonth() + 1)}-${pad(targetDate.getUTCDate())}`;
    const end = `${nextDate} 05:59:00`;

    return {
        start,
        end
    };
}

module.exports = {
    getEATTimestamp,
    getBusinessDayTimestamp,
    getEATDate,
    getEATTime,
    toEATTimestamp,
    getBusinessDayRange,
    toBusinessDayDate,
    getBusinessDayFilter
};
