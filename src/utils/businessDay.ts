// Business Day Utility for Triple Nine Vibe Lounge
// Business day runs from 05:59:01 AM to 05:59:00 AM next day

export interface BusinessDayRange {
    start: string;
    end: string;
    startDate: Date;
    endDate: Date;
    formattedStart: string;
    formattedEnd: string;
}

/**
 * Calculate the current business day range
 * Business day starts at 05:59:01 AM and ends at 05:59:00 AM next day
 */
export const getBusinessDayRange = (): BusinessDayRange => {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    let startDate = new Date(now);

    // If current time is between midnight (00:00) and 05:59:00
    // we're still in the previous calendar day's business day
    if (currentHour < 5 || (currentHour === 5 && currentMinute <= 59)) {
        // Business day started yesterday at 05:59:01
        startDate.setDate(startDate.getDate() - 1);
    }

    // Set start to 05:59:01 AM
    startDate.setHours(5, 59, 1, 0);

    // End is next calendar day at 05:59:00 AM
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 1);
    endDate.setHours(5, 59, 0, 999);

    return {
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        startDate: startDate,
        endDate: endDate,
        formattedStart: startDate.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        }),
        formattedEnd: endDate.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        })
    };
};

/**
 * Get a formatted business day display
 */
export const getBusinessDayDisplay = (): string => {
    const { startDate, endDate } = getBusinessDayRange();

    const startDay = startDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
    });

    const endDay = endDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
    });

    return `${startDay} 05:59 AM - ${endDay} 05:59 AM`;
};

/**
 * Check if we're near a business day boundary (within 5 minutes)
 * Used to trigger auto-refresh warnings
 */
export const isNearBusinessDayBoundary = (): boolean => {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    // Between 05:54 and 06:04
    return (currentHour === 5 && currentMinute >= 54) ||
        (currentHour === 6 && currentMinute <= 4);
};
