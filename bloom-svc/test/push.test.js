const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const { migrate } = require('../dist/database/db');
const { PushService } = require('../dist/push/push.service');
const { SubscribePushDto } = require('../dist/push/dto/push.dto');
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');

const subscription = {
  endpoint: 'mock://device', keys: { p256dh: 'test', auth: 'test' },
  cycleInfo: { lastPeriodDate: '2026-10-01', cycleLength: 28, periodLength: 5 },
};

test('rejects invalid notification times and zones', async () => {
  for (const preferences of [{periodTime: '24:00'}, {fertileTime: '08:60'}, {symptomTime: '9:00'}, {timeZone: 'Missing/Zone'}]) {
    const errors = await validate(plainToInstance(SubscribePushDto, { ...subscription, preferences }));
    assert.equal(errors[0]?.property, 'preferences');
  }
});

test('scheduled delivery uses local minutes and claims each event once', { skip: !process.env.TEST_DATABASE_URL }, async (t) => {
  const schema = `push_${randomUUID().replaceAll('-', '')}`;
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema}` });
  await pool.query(`CREATE SCHEMA ${schema}`);
  t.after(async () => {
    await pool.query(`DROP SCHEMA ${schema} CASCADE`);
    await pool.end();
  });
  await migrate(pool);
  const service = new PushService(pool);
  const user = randomUUID();
  await pool.query(`INSERT INTO users (id,email,password_hash) VALUES ($1,'qa@localhost','test')`, [user]);
  await service.subscribe(subscription, user);
  const deliveries = [];
  service.sendToSubscription = async (_endpoint, _key, _auth, payload) => {
    deliveries.push(payload);
    return true;
  };
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-10-09T00:03:00+09:00') });
  const dispatch = async (iso) => {
    t.mock.timers.setTime(Date.parse(iso));
    return (await service.dispatchScheduled()).sent;
  };
  const none = { period: 0, fertile: 0, symptom: 0 };
  assert.deepEqual((await service.dispatchScheduled()).sent, none);
  assert.deepEqual(await dispatch('2026-10-09T09:00:00+09:00'), { ...none, fertile: 1 });
  assert.deepEqual(await dispatch('2026-10-09T20:00:32+09:00'), { ...none, symptom: 1 });
  assert.deepEqual(await dispatch('2026-10-27T00:03:00+09:00'), none);
  const preferences = { periodTime: '08:17', symptomTime: '08:17', timeZone: 'America/Los_Angeles', fertileBefore: false };
  await service.subscribe({ ...subscription, preferences }, user);
  await service.subscribe(subscription, user);
  const status = await service.getStatus(subscription.endpoint, user);
  assert.deepEqual(status.preferences, { ...preferences, fertileTime: '09:00', periodBefore: true, symptomReminder: true });
  assert.deepEqual(await dispatch('2026-10-27T08:16:59-07:00'), none);
  deliveries.length = 0;
  t.mock.timers.setTime(Date.parse('2026-10-27T08:17:00-07:00'));
  await Promise.all([service.dispatchScheduled(), service.dispatchScheduled(user)]);
  assert.equal(deliveries.length, 1);
  assert.match(deliveries[0].body, /생리/);
  assert.match(deliveries[0].body, /증상/);
  assert.deepEqual((await service.dispatchScheduled()).sent, none);
  await service.subscribe({ ...subscription, preferences: { symptomTime: '12:30' } }, user);
  assert.deepEqual(await dispatch('2026-10-27T12:30:00-07:00'), none);
  await pool.query(`INSERT INTO symptom_logs VALUES ('log', $1, '2026-10-28', '{pain}', now(), now())`, [user]);
  assert.deepEqual(await dispatch('2026-10-28T12:30:00-07:00'), none);
  assert.deepEqual(await dispatch('2026-10-29T12:31:00-07:00'), none);
  await service.subscribe({ ...subscription, preferences: { symptomTime: '01:30' } }, user);
  assert.deepEqual(await dispatch('2026-11-01T01:30:00-07:00'), { ...none, symptom: 1 });
  assert.deepEqual(await dispatch('2026-11-01T01:30:00-08:00'), none);
});
