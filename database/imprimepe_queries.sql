-- =============================================================================
-- PROJECT:  ImprimePe - Production Management System
-- FILE:     imprimepe_queries.sql
-- PURPOSE:  Useful analytical queries with explanations
--
-- HOW TO READ THIS FILE:
--   Each query has a comment block explaining:
--   - WHAT it answers
--   - HOW it works
--   - WHAT you'll see in the results
-- =============================================================================

USE imprimepe_db;


-- =============================================================================
-- QUERY 1: GET ALL DELAYED ORDERS
-- =============================================================================
-- WHAT: Find orders that are past their delivery deadline and still not done.
-- HOW:  Compare estimated_delivery_date against today's date (CURDATE()).
--       An order is "delayed" if its deadline passed but status is still
--       'in_production' or 'quality_check' (not yet delivered or cancelled).
-- WHY IT MATTERS: The production manager can use this to prioritize jobs.
-- =============================================================================

SELECT
    o.order_number                                          AS 'Order #',
    c.company_name                                          AS 'Client',
    o.priority                                              AS 'Priority',
    o.estimated_delivery_date                               AS 'Deadline',
    DATEDIFF(CURDATE(), o.estimated_delivery_date)          AS 'Days Overdue',
    o.status                                                AS 'Current Status',
    ps.name                                                 AS 'Stuck At Stage',
    o.total_amount                                          AS 'Order Value (S/)'

FROM orders o

    -- Join to get the client name
    INNER JOIN clients c
        ON c.id = o.client_id

    -- Join to find the CURRENT active stage (the one in_progress or pending)
    -- We use a subquery to get only the latest unfinished tracking record
    LEFT JOIN order_tracking ot
        ON ot.order_id = o.id
        AND ot.status IN ('in_progress', 'pending')

    LEFT JOIN production_stages ps
        ON ps.id = ot.stage_id

WHERE
    -- Deadline has already passed
    o.estimated_delivery_date < CURDATE()
    -- But the order is not yet finished
    AND o.status NOT IN ('delivered', 'cancelled')

ORDER BY
    -- Show the most overdue orders first
    DATEDIFF(CURDATE(), o.estimated_delivery_date) DESC,
    -- Then by priority (urgent first)
    FIELD(o.priority, 'urgent', 'high', 'normal', 'low');


-- =============================================================================
-- QUERY 2: GET THE CURRENT PRODUCTION STAGE FOR EACH ACTIVE ORDER
-- =============================================================================
-- WHAT: Show a real-time dashboard of what stage every order is currently in.
-- HOW:  Find tracking records with status 'in_progress'.
--       If an order has no in_progress stage, show 'Waiting' or 'Pending'.
-- WHY IT MATTERS: Floor managers can see at a glance where every job is.
-- =============================================================================

SELECT
    o.order_number                              AS 'Order #',
    c.company_name                              AS 'Client',
    o.priority                                  AS 'Priority',
    COALESCE(ps.name, '— Not started yet —')   AS 'Current Stage',
    COALESCE(
        CONCAT(op.first_name, ' ', op.last_name),
        '— Unassigned —'
    )                                           AS 'Operator',
    COALESCE(m.name, '— No machine —')         AS 'Machine',
    ot.started_at                               AS 'Stage Started At',
    -- Calculate how many hours this stage has been running
    ROUND(
        TIMESTAMPDIFF(MINUTE, ot.started_at, NOW()) / 60.0,
        1
    )                                           AS 'Hours In Stage',
    o.estimated_delivery_date                   AS 'Deadline',
    -- Flag if overdue
    CASE
        WHEN o.estimated_delivery_date < CURDATE() THEN '⚠ OVERDUE'
        WHEN DATEDIFF(o.estimated_delivery_date, CURDATE()) <= 1 THEN '! DUE SOON'
        ELSE 'On Track'
    END                                         AS 'Deadline Status'

FROM orders o

    INNER JOIN clients c
        ON c.id = o.client_id

    -- Get the currently active tracking record (in_progress status)
    LEFT JOIN order_tracking ot
        ON ot.order_id = o.id
        AND ot.status = 'in_progress'

    LEFT JOIN production_stages ps
        ON ps.id = ot.stage_id

    LEFT JOIN operators op
        ON op.id = ot.operator_id

    LEFT JOIN machines m
        ON m.id = ot.machine_id

WHERE
    -- Only show orders that are still active
    o.status IN ('confirmed', 'in_production', 'quality_check', 'ready')

ORDER BY
    -- Show urgent and overdue first
    FIELD(o.priority, 'urgent', 'high', 'normal', 'low'),
    o.estimated_delivery_date ASC;


-- =============================================================================
-- QUERY 3: GET WORKLOAD PER MACHINE
-- =============================================================================
-- WHAT: Show how many active jobs are assigned to each machine,
--       and how many hours of work they have scheduled.
-- HOW:  Count active schedule entries per machine and sum scheduled hours.
-- WHY IT MATTERS: Helps avoid overloading one machine while another is idle.
-- =============================================================================

SELECT
    m.code                                      AS 'Machine Code',
    m.name                                      AS 'Machine Name',
    m.machine_type                              AS 'Type',
    m.status                                    AS 'Machine Status',
    -- Count how many jobs are currently scheduled or in progress
    COUNT(
        CASE WHEN ps_sched.status IN ('scheduled', 'in_progress')
             THEN 1 END
    )                                           AS 'Active Jobs',
    -- Sum of planned hours for those jobs
    ROUND(
        SUM(
            CASE WHEN ps_sched.status IN ('scheduled', 'in_progress')
                 THEN TIMESTAMPDIFF(MINUTE, ps_sched.scheduled_start, ps_sched.scheduled_end) / 60.0
                 ELSE 0 END
        ), 1
    )                                           AS 'Scheduled Hours',
    -- Current job (in_progress)
    GROUP_CONCAT(
        CASE WHEN ps_sched.status = 'in_progress'
             THEN o.order_number END
        SEPARATOR ', '
    )                                           AS 'Currently Running',
    m.capacity_per_hour                         AS 'Capacity (units/hr)'

FROM machines m

    LEFT JOIN production_schedule ps_sched
        ON ps_sched.machine_id = m.id
        AND ps_sched.status IN ('scheduled', 'in_progress')

    LEFT JOIN orders o
        ON o.id = ps_sched.order_id

WHERE
    m.status != 'inactive'  -- Exclude machines that are out of service

GROUP BY
    m.id, m.code, m.name, m.machine_type, m.status, m.capacity_per_hour

ORDER BY
    -- Show machines with most work first
    COUNT(CASE WHEN ps_sched.status IN ('scheduled', 'in_progress') THEN 1 END) DESC;


-- =============================================================================
-- QUERY 4: INVENTORY STOCK ALERT — MATERIALS BELOW MINIMUM
-- =============================================================================
-- WHAT: List all materials that are running low and need to be reordered.
-- HOW:  Compare current_stock against minimum_stock in inventory_materials.
-- WHY IT MATTERS: Prevents production stoppages due to missing materials.
-- =============================================================================

SELECT
    im.code                                                         AS 'Material Code',
    im.name                                                         AS 'Material Name',
    im.category                                                     AS 'Category',
    im.current_stock                                                AS 'In Stock',
    im.minimum_stock                                                AS 'Min. Required',
    im.unit_of_measure                                              AS 'Unit',
    -- How many units below minimum
    (im.minimum_stock - im.current_stock)                          AS 'Shortage',
    -- Estimated cost to restock to 3× the minimum
    ROUND((im.minimum_stock * 3 - im.current_stock) * im.unit_cost, 2) AS 'Restock Cost (S/)',
    im.supplier                                                     AS 'Supplier'

FROM inventory_materials im

WHERE
    -- Stock is at or below the minimum threshold
    im.current_stock <= im.minimum_stock
    AND im.is_active = 1

ORDER BY
    -- Worst shortage first (materials furthest below minimum)
    (im.current_stock / im.minimum_stock) ASC;


-- =============================================================================
-- QUERY 5: OPERATOR WORKLOAD SUMMARY
-- =============================================================================
-- WHAT: Show how many jobs each operator is currently assigned to.
-- HOW:  Count their active tracking records and scheduled tasks.
-- WHY IT MATTERS: Helps balance work fairly and spot overloaded operators.
-- =============================================================================

SELECT
    CONCAT(op.first_name, ' ', op.last_name)   AS 'Operator',
    op.specialization                           AS 'Specialization',
    op.status                                   AS 'Status',
    -- Jobs currently in_progress (what they're doing RIGHT NOW)
    COUNT(
        CASE WHEN ot.status = 'in_progress' THEN 1 END
    )                                           AS 'Jobs In Progress',
    -- Jobs scheduled for the upcoming 7 days
    COUNT(
        CASE WHEN ps_sched.status = 'scheduled'
              AND ps_sched.scheduled_start BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY)
             THEN 1 END
    )                                           AS 'Jobs Scheduled (7d)',
    -- Total jobs completed this month
    COUNT(
        CASE WHEN ot.status = 'completed'
              AND ot.completed_at >= DATE_FORMAT(NOW(), '%Y-%m-01')
             THEN 1 END
    )                                           AS 'Completed This Month'

FROM operators op

    LEFT JOIN order_tracking ot
        ON ot.operator_id = op.id

    LEFT JOIN production_schedule ps_sched
        ON ps_sched.operator_id = op.id

WHERE
    op.status = 'active'  -- Only active operators

GROUP BY
    op.id, op.first_name, op.last_name, op.specialization, op.status

ORDER BY
    COUNT(CASE WHEN ot.status = 'in_progress' THEN 1 END) DESC;


-- =============================================================================
-- QUERY 6: FULL ORDER TIMELINE — See every stage a specific order went through
-- =============================================================================
-- WHAT: Complete history of one order from start to finish.
-- HOW:  Join order_tracking with stages, operators, machines for order #3.
-- WHY IT MATTERS: Useful for post-mortem analysis and client disputes.
-- =============================================================================

SELECT
    o.order_number                                          AS 'Order',
    ps.sequence_order                                       AS 'Step #',
    ps.name                                                 AS 'Stage',
    ot.status                                               AS 'Stage Status',
    CONCAT(op.first_name, ' ', op.last_name)               AS 'Operator',
    m.name                                                  AS 'Machine',
    ot.started_at                                           AS 'Started',
    ot.completed_at                                         AS 'Completed',
    -- How long this stage took in hours
    CASE
        WHEN ot.completed_at IS NOT NULL
        THEN ROUND(TIMESTAMPDIFF(MINUTE, ot.started_at, ot.completed_at) / 60.0, 1)
        WHEN ot.started_at IS NOT NULL
        THEN ROUND(TIMESTAMPDIFF(MINUTE, ot.started_at, NOW()) / 60.0, 1)
        ELSE NULL
    END                                                     AS 'Hours Taken',
    ps.estimated_duration_hours                             AS 'Planned Hours',
    ot.notes                                                AS 'Notes'

FROM orders o

    INNER JOIN order_tracking ot
        ON ot.order_id = o.id

    INNER JOIN production_stages ps
        ON ps.id = ot.stage_id

    LEFT JOIN operators op
        ON op.id = ot.operator_id

    LEFT JOIN machines m
        ON m.id = ot.machine_id

WHERE
    -- Change this number to view a different order
    o.order_number = 'ORD-2026-001'

ORDER BY
    ps.sequence_order ASC;


-- =============================================================================
-- QUERY 7: MONTHLY PRODUCTION SUMMARY
-- =============================================================================
-- WHAT: Revenue and order count grouped by month.
-- HOW:  Group orders by year/month of creation date.
-- WHY IT MATTERS: Management KPI — track growth over time.
-- =============================================================================

SELECT
    DATE_FORMAT(o.created_at, '%Y-%m')      AS 'Month',
    COUNT(*)                                 AS 'Total Orders',
    SUM(o.total_amount)                      AS 'Total Revenue (S/)',
    ROUND(AVG(o.total_amount), 2)            AS 'Avg Order Value (S/)',
    COUNT(CASE WHEN o.status = 'delivered' THEN 1 END)  AS 'Delivered',
    COUNT(CASE WHEN o.status = 'cancelled' THEN 1 END)  AS 'Cancelled',
    COUNT(
        CASE WHEN o.actual_delivery_date > o.estimated_delivery_date THEN 1 END
    )                                        AS 'Delivered Late',
    -- On-time delivery rate
    ROUND(
        COUNT(CASE WHEN o.actual_delivery_date <= o.estimated_delivery_date THEN 1 END)
        / NULLIF(COUNT(CASE WHEN o.status = 'delivered' THEN 1 END), 0) * 100,
        1
    )                                        AS 'On-Time Rate (%)'

FROM orders o

GROUP BY
    DATE_FORMAT(o.created_at, '%Y-%m')

ORDER BY
    Month DESC;


-- =============================================================================
-- END OF QUERIES
-- =============================================================================
