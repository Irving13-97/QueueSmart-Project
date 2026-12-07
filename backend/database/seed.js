import { fileURLToPath } from 'url';
import db from './db.js';

const defaultServices = [
    ['Express Oil Change', 'A quick oil change service', 15, 'medium'],
    ['Full Synthetic Service', 'Full synthetic oil change', 30, 'medium'],
    ['Tire Rotation & Inspection', 'Tire rotation and vehicle inspection', 20, 'low']
];

// Adds the default services only when the Service table is empty,
// so it is safe to run on every startup.
export function seedDefaultServices(database = db) {
    const count = database.prepare('SELECT COUNT(*) AS total FROM Service').get();

    if (count.total > 0) {
        return false;
    }

    const insertService = database.prepare(`
        INSERT INTO Service
        (service_name, description, expected_duration, priority_level)
        VALUES (?, ?, ?, ?)
    `);

    const insertAll = database.transaction(() => {
        for (const service of defaultServices) {
            insertService.run(...service);
        }
    });

    insertAll();
    return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    if (seedDefaultServices()) {
        console.log('Three QueueSmart services added successfully!');
    } else {
        console.log('Services already exist. No new services added.');
    }

    console.table(db.prepare('SELECT * FROM Service').all());

    db.close();
}
