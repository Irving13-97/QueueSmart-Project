import express from 'express';
import db from './database/db.js';
import { requireAuth, requireAdmin } from './auth.js';

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get('/summary', (req, res) => {
    const totalUsers = db.prepare(`
        SELECT COUNT(*) AS total
        FROM UserCredentials
        WHERE role = 'User'
    `).get().total;

    const totalServices = db.prepare(`
        SELECT COUNT(*) AS total
        FROM Service
    `).get().total;

    const totalQueueEntries = db.prepare(`
        SELECT COUNT(*) AS total
        FROM QueueEntry
    `).get().total;

    const totalWaiting = db.prepare(`
        SELECT COUNT(*) AS total
        FROM QueueEntry
        WHERE status = 'waiting'
    `).get().total;

    const totalServed = db.prepare(`
        SELECT COUNT(*) AS total
        FROM QueueHistory
        WHERE status = 'served'
    `).get().total;

    const totalCanceled = db.prepare(`
        SELECT COUNT(*) AS total
        FROM QueueHistory
        WHERE status IN ('left', 'canceled')
    `).get().total;

    const averageTime = db.prepare(`
        SELECT ROUND(AVG(
            (julianday(h.completed_at) -
             julianday(qe.join_time)) * 1440
        ), 2) AS averageMinutes
        FROM QueueHistory h
        JOIN QueueEntry qe
            ON h.customer_id = qe.entry_id
        WHERE h.status = 'served'
          AND julianday(h.completed_at) >=
              julianday(qe.join_time)
    `).get();

    return res.json({
        totalUsers,
        totalServices,
        totalQueueEntries,
        totalWaiting,
        totalServed,
        totalCanceled,
        averageTimeUntilServed: averageTime.averageMinutes
    });
});


router.get('/customers', (req, res) => {
    const registeredUsers = db.prepare(`
        SELECT
            uc.user_id AS userId,
            up.full_name AS name,
            uc.email
        FROM UserCredentials uc
        JOIN UserProfile up
            ON uc.user_id = up.user_id
        WHERE uc.role = 'User'
        ORDER BY up.full_name
    `).all();

    const participationHistory = db.prepare(`
        SELECT
            h.history_id AS historyId,
            h.customer_id AS customerId,
            h.user_id AS userId,
            h.customer_name AS customerName,
            s.service_name AS serviceName,
            h.status,
            qe.join_time AS joinTime,
            h.completed_at AS completedAt,
            CASE
                WHEN julianday(h.completed_at) >=
                     julianday(qe.join_time)
                THEN ROUND(
                    (julianday(h.completed_at) -
                     julianday(qe.join_time)) * 1440, 2
                )
                ELSE NULL
            END AS elapsedMinutes
        FROM QueueHistory h
        LEFT JOIN Service s
            ON h.service_id = s.service_id
        LEFT JOIN QueueEntry qe
            ON h.customer_id = qe.entry_id
        ORDER BY h.history_id DESC
    `).all();

    return res.json({
        registeredUsers,
        participationHistory
    });
});

router.get('/services', (req, res) => {
    const serviceReports = db.prepare(`
        SELECT
            s.service_id AS serviceId,
            s.service_name AS serviceName,
            s.description,
            s.expected_duration AS expectedDuration,
            s.priority_level AS priority,

            (SELECT COUNT(*)
             FROM QueueEntry qe
             JOIN Queue q ON qe.queue_id = q.queue_id
             WHERE q.service_id = s.service_id
            ) AS totalEntries,

            (SELECT COUNT(*)
             FROM QueueEntry qe
             JOIN Queue q ON qe.queue_id = q.queue_id
             WHERE q.service_id = s.service_id
               AND qe.status = 'waiting'
            ) AS waitingCustomers,

            (SELECT COUNT(*)
             FROM QueueHistory h
             WHERE h.service_id = s.service_id
               AND h.status = 'served'
            ) AS servedCustomers,

            (SELECT COUNT(*)
             FROM QueueHistory h
             WHERE h.service_id = s.service_id
               AND h.status IN ('left', 'canceled')
            ) AS canceledCustomers,

            (SELECT ROUND(AVG(
                (julianday(h.completed_at) -
                 julianday(qe.join_time)) * 1440
             ), 2)
             FROM QueueHistory h
             JOIN QueueEntry qe
                ON h.customer_id = qe.entry_id
             WHERE h.service_id = s.service_id
               AND h.status = 'served'
               AND julianday(h.completed_at) >=
                   julianday(qe.join_time)
            ) AS averageTimeUntilServed

        FROM Service s
        ORDER BY s.service_id
    `).all();

    return res.json(serviceReports);
});

function escapeCSV(value) {
    if (value === null || value === undefined) {
        return '""';
    }

    let text = String(value);

    // Prevent spreadsheet formula injection
    if (/^[\s]*[=+\-@]/.test(text) ||
        /^[\t\r\n]/.test(text)) {
        text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
}

router.get('/export', (req, res) => {
    const records = db.prepare(`
        SELECT
            h.history_id AS historyId,
            h.customer_name AS customerName,
            s.service_name AS serviceName,
            h.status,
            qe.join_time AS joinTime,
            h.completed_at AS completedAt,
            CASE
                WHEN julianday(h.completed_at) >=
                     julianday(qe.join_time)
                THEN ROUND(
                    (julianday(h.completed_at) -
                     julianday(qe.join_time)) * 1440, 2
                )
                ELSE NULL
            END AS elapsedMinutes
        FROM QueueHistory h
        LEFT JOIN Service s
            ON h.service_id = s.service_id
        LEFT JOIN QueueEntry qe
            ON h.customer_id = qe.entry_id
        ORDER BY h.history_id DESC
    `).all();

    const headers = [
        'History ID',
        'Customer Name',
        'Service Name',
        'Status',
        'Join Time',
        'Completed At',
        'Elapsed Minutes'
    ];

    const rows = records.map(record => [
        record.historyId,
        record.customerName,
        record.serviceName,
        record.status,
        record.joinTime,
        record.completedAt,
        record.elapsedMinutes
    ].map(escapeCSV).join(','));

    const csv = [
        headers.join(','),
        ...rows
    ].join('\r\n');

    const date = new Date().toISOString().split('T')[0];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');

    res.setHeader(
        'Content-Disposition',
        `attachment; filename="QueueSmart-Report-${date}.csv"`
    );

    return res.send(csv);
});

export default router;