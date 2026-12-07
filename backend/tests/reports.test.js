import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../server.js';
import db from '../database/db.js';

const customer = { name: 'Lee, "Sam"', email: 'lee@example.com', password: 'testpass123' };
let userId;
let adminToken;
let customerToken;

async function login(email, password) {
  const response = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
  return response.body.token;
}

function report(name) {
  return request(app).get('/api/reports/' + name).auth(adminToken, { type: 'bearer' });
}

beforeAll(async () => {
  const registration = await request(app).post('/api/auth/register').send(customer).expect(201);
  userId = registration.body.user.id;
  customerToken = await login(customer.email, customer.password);
  adminToken = await login('admin@queuesmart.com', 'admin123');
});

describe('Administrator reporting', () => {
  it.each(['summary', 'customers', 'services', 'export'])('restricts %s to administrators', async (name) => {
    const path = '/api/reports/' + name;
    await request(app).get(path).expect(401);
    await request(app).get(path).auth(customerToken, { type: 'bearer' }).expect(403);
  });

  it('reports a served visit, a departure, and a waiting customer consistently', async () => {
    const services = await report('services').expect(200);
    const [service, unusedService] = services.body;
    const queue = '/api/queues/' + service.serviceId;
    const served = await request(app).post(queue + '/join').send({ customerName: customer.name, userId }).expect(201);
    const leaving = await request(app).post(queue + '/join').send({ customerName: 'Guest' }).expect(201);
    await request(app).post(queue + '/join').send({ customerName: 'Still Waiting' }).expect(201);
    await request(app)
      .post(queue + '/serve-next')
      .auth(adminToken, { type: 'bearer' })
      .expect(200);
    await request(app).delete(queue + '/leave/' + leaving.body.customer.id).expect(200);

    // Fix the served visit's timestamps so the expected wait is exactly 12 minutes.
    const entryId = served.body.customer.id;
    db.prepare('UPDATE QueueEntry SET join_time = ? WHERE entry_id = ?').run('2026-01-01 09:00:00', entryId);
    db.prepare('UPDATE QueueHistory SET completed_at = ? WHERE customer_id = ?').run('2026-01-01 09:12:00', entryId);

    const summary = await report('summary').expect(200);
    expect(summary.body).toMatchObject({
      totalUsers: 1, totalServices: services.body.length, totalQueueEntries: 3,
      totalWaiting: 1, totalServed: 1, totalCanceled: 1, averageTimeUntilServed: 12
    });

    const activity = await report('services').expect(200);
    expect(activity.body.find(row => row.serviceId === service.serviceId)).toMatchObject({
      totalEntries: 3, waitingCustomers: 1, servedCustomers: 1, canceledCustomers: 1, averageTimeUntilServed: 12
    });
    expect(activity.body.find(row => row.serviceId === unusedService.serviceId)).toMatchObject({
      totalEntries: 0, averageTimeUntilServed: null
    });

    const customers = await report('customers').expect(200);
    expect(customers.body.registeredUsers).toEqual([{ userId, name: customer.name, email: customer.email }]);
    const [leftVisit, servedVisit] = customers.body.participationHistory;
    expect(customers.body.participationHistory).toHaveLength(2);
    expect(leftVisit).toMatchObject({ customerName: 'Guest', status: 'left' });
    expect(servedVisit).toMatchObject({
      customerId: entryId, userId, customerName: customer.name, serviceName: service.serviceName,
      status: 'served', elapsedMinutes: 12
    });

    const csv = await report('export').expect(200).expect('Content-Type', /text\/csv/);
    expect(csv.headers['content-disposition']).toMatch(/^attachment;.*\.csv"/);
    const rows = csv.text.split('\r\n');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toBe('History ID,Customer Name,Service Name,Status,Join Time,Completed At,Elapsed Minutes');
    expect(rows[1]).toContain('"Guest","' + service.serviceName + '","left"');
    expect(rows[2]).toBe(`"${servedVisit.historyId}","Lee, ""Sam""","${service.serviceName}","served","2026-01-01 09:00:00","2026-01-01 09:12:00","12"`);
  });
});
