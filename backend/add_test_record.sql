-- Add a test record to verify database connection
INSERT INTO daily_sheet (
    waiter_id, 
    waiter_name, 
    table_id, 
    item_id, 
    item_name, 
    qty, 
    price, 
    total_line, 
    terminal_role, 
    action_type, 
    timestamp
) VALUES (
    1, 
    'Test Waiter', 
    1, 
    1, 
    'Test Item', 
    1, 
    1000, 
    1000, 
    'REGULAR', 
    'order', 
    '2026-01-29 10:00:00'
);

-- Verify it was added
SELECT * FROM daily_sheet WHERE waiter_name = 'Test Waiter';
