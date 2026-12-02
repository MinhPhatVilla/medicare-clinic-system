const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { startDatabase, db } = require('./helpers/postgres.cjs');
const { User } = require('../dist/models/User.entity');
const { Patient } = require('../dist/models/Patient.entity');
const { Doctor } = require('../dist/models/Doctor.entity');
const { DoctorSchedule } = require('../dist/models/DoctorSchedule.entity');
const { Appointment } = require('../dist/models/Appointment.entity');
const { Examination } = require('../dist/models/Examination.entity');
const { ServiceOrder } = require('../dist/models/ServiceOrder.entity');
const { clinicDate, clinicTime } = require('../dist/utils/validation');

let database, server, url, actors, existingDoctor, existingPatient;
const save = (entity, values) => db.getRepository(entity).save(db.getRepository(entity).create(values));
const token = (actor) => jwt.sign({ sub: actor.id }, process.env.JWT_SECRET);

async function request(path, actor, method = 'GET', body) {
  const response = await fetch(`${url}/api/v1${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(actor ? { Authorization: `Bearer ${token(actor)}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  return { status: response.status, ...result };
}

async function ok(path, actor, method = 'GET', body, status = 200) {
  const result = await request(path, actor, method, body);
  assert.equal(result.status, status, JSON.stringify(result));
  return result.data;
}

before(async () => {
  database = await startDatabase({ synchronize: false });
  await db.runMigrations({ transaction: 'each' });
  const passwordHash = await bcrypt.hash('Patient@123', 10);
  actors = {};
  for (const role of [
    'ADMIN',
    'MANAGER',
    'DOCTOR',
    'RECEPTIONIST',
    'CASHIER',
    'TECHNICIAN',
    'PHARMACIST',
    'PATIENT',
  ]) {
    actors[role] = await save(User, {
      email: `${role.toLowerCase()}@catalog.test.invalid`,
      role,
      fullName: `Catalog ${role}`,
      password: passwordHash,
    });
  }
  existingDoctor = await save(Doctor, {
    userId: actors.DOCTOR.id,
    specialty: 'Đa khoa',
    consultationFee: 200000,
    roomNumber: 'P101',
    license: 'CCHN-BASE-01',
  });
  existingPatient = await save(Patient, {
    userId: actors.PATIENT.id,
    patientCode: `BN-${randomUUID().slice(0, 12)}`,
    fullName: 'Benh Nhan Catalog',
    phone: '0902223344',
  });
  const app = require('../dist/app').default;
  server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  url = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  if (database) await database.stop();
});

test('POST /doctors creates User+Doctor atomically for ADMIN & MANAGER, rolls back on 409, enforces RBAC', async () => {
  const adminPayload = {
    email: 'bs.moi.admin@medicare.vn',
    password: 'Doctor@123',
    fullName: 'BS. Mới Admin',
    phone: '0911112233',
    specialty: 'Tim mạch',
    license: 'CCHN-NEW-001',
    qualification: 'ThS.BS',
    experienceYears: 8,
    roomNumber: 'Phòng 205',
    consultationFee: 350000,
  };
  const createdByAdmin = await ok('/doctors', actors.ADMIN, 'POST', adminPayload, 201);
  assert.equal(createdByAdmin.specialty, 'Tim mạch');
  assert.equal(createdByAdmin.license, 'CCHN-NEW-001');
  assert.equal(createdByAdmin.user.role, 'DOCTOR');
  assert.equal(createdByAdmin.user.email, adminPayload.email);
  assert.doesNotMatch(JSON.stringify(createdByAdmin), /"password"|"refreshToken"|\$2[aby]\$/);

  const managerPayload = {
    email: 'bs.moi.manager@medicare.vn',
    password: 'Doctor@123',
    fullName: 'BS. Mới Manager',
    phone: '+84911112244',
    specialty: 'Nhi khoa',
    licenseNumber: 'CCHN-NEW-002',
    roomNumber: 'Phòng 206',
  };
  const createdByManager = await ok('/doctors', actors.MANAGER, 'POST', managerPayload, 201);
  assert.equal(createdByManager.license, 'CCHN-NEW-002');
  assert.equal(createdByManager.user.phone, '0911112244');
  assert.equal(createdByManager.consultationFee, 200000);

  const list = await ok('/doctors?limit=20');
  assert.ok(list.some((d) => d.id === createdByAdmin.id));
  assert.ok(list.some((d) => d.id === createdByManager.id));

  // Duplicate email -> 409
  assert.equal((await request('/doctors', actors.ADMIN, 'POST', adminPayload)).status, 409);

  // Duplicate license -> 409 & atomic rollback (orphan user must NOT exist)
  const rollbackEmail = 'orphan.check@medicare.vn';
  const dupLicenseRes = await request('/doctors', actors.ADMIN, 'POST', {
    ...adminPayload,
    email: rollbackEmail,
    phone: '0911112255',
    license: 'CCHN-NEW-001',
  });
  assert.equal(dupLicenseRes.status, 409);
  assert.equal(await db.getRepository(User).countBy({ email: rollbackEmail }), 0);

  // RBAC: non-ADMIN/non-MANAGER -> 403
  for (const role of ['PATIENT', 'DOCTOR', 'RECEPTIONIST', 'CASHIER', 'TECHNICIAN', 'PHARMACIST']) {
    const res = await request('/doctors', actors[role], 'POST', {
      ...adminPayload,
      email: `deny.${role.toLowerCase()}@medicare.vn`,
      phone: '0911112299',
      license: `CCHN-${role}`,
    });
    assert.equal(res.status, 403, `Expected 403 for ${role}`);
  }

  // Validation -> 422
  assert.equal(
    (
      await request('/doctors', actors.ADMIN, 'POST', {
        email: 'bad-doc@medicare.vn',
        password: 'weak',
        fullName: 'A',
        specialty: 'InvalidSpecialty',
      })
    ).status,
    422,
  );
});

test('PATCH & DELETE /service-orders/catalog/:id work for ADMIN & MANAGER without default overwrite or recordAccess collision', async () => {
  const created = await ok(
    '/service-orders/catalog',
    actors.MANAGER,
    'POST',
    {
      code: 'CLS_M1_TEST',
      name: 'Siêu âm Doppler Tim',
      serviceType: 'IMAGING',
      price: 300000,
      unit: 'Vị trí',
      department: 'Phòng CĐHA',
      isActive: true,
    },
    201,
  );
  assert.equal(created.unit, 'Vị trí');

  const second = await ok(
    '/service-orders/catalog',
    actors.ADMIN,
    'POST',
    {
      code: 'CLS_M1_OTHER',
      name: 'Xét nghiệm sinh hóa mở rộng',
      serviceType: 'LAB_TEST',
      price: 120000,
    },
    201,
  );

  // PATCH only price -> unit & isActive must NOT reset to defaults ('Lần' / true)
  const patched = await ok(`/service-orders/catalog/${created.id}`, actors.MANAGER, 'PATCH', {
    price: 350000,
  });
  assert.equal(patched.price, 350000);
  assert.equal(patched.unit, 'Vị trí');
  assert.equal(patched.isActive, true);

  // Conflict code -> 409
  assert.equal(
    (
      await request(`/service-orders/catalog/${created.id}`, actors.ADMIN, 'PATCH', {
        code: second.code,
      })
    ).status,
    409,
  );

  // Not found -> 404; bad UUID -> 422; empty body -> 422
  assert.equal(
    (await request(`/service-orders/catalog/${randomUUID()}`, actors.ADMIN, 'PATCH', { price: 100 }))
      .status,
    404,
  );
  assert.equal(
    (await request('/service-orders/catalog/not-uuid', actors.ADMIN, 'PATCH', { price: 100 })).status,
    422,
  );
  assert.equal((await request(`/service-orders/catalog/${created.id}`, actors.ADMIN, 'PATCH', {})).status, 422);

  // DELETE soft-disables (isActive = false), idempotent & filtered in catalog GET
  const disabled = await ok(`/service-orders/catalog/${created.id}`, actors.MANAGER, 'DELETE');
  assert.equal(disabled.isActive, false);
  const disabledAgain = await ok(`/service-orders/catalog/${created.id}`, actors.ADMIN, 'DELETE');
  assert.equal(disabledAgain.isActive, false);

  const activeCatalog = await ok('/service-orders/catalog?isActive=true', actors.DOCTOR);
  assert.equal(activeCatalog.items.some((s) => s.id === created.id), false);
  const inactiveCatalog = await ok('/service-orders/catalog?isActive=false', actors.ADMIN);
  assert.equal(inactiveCatalog.items.some((s) => s.id === created.id), true);

  // RBAC: DOCTOR, PATIENT, TECHNICIAN -> 403
  for (const role of ['DOCTOR', 'PATIENT', 'TECHNICIAN']) {
    assert.equal(
      (await request(`/service-orders/catalog/${second.id}`, actors[role], 'PATCH', { price: 111 })).status,
      403,
    );
    assert.equal((await request(`/service-orders/catalog/${second.id}`, actors[role], 'DELETE')).status, 403);
  }
});

test('POST & PATCH /prescriptions/medicines support catalog CRUD, RBAC and partial updates', async () => {
  const med1 = await ok(
    '/prescriptions/medicines',
    actors.ADMIN,
    'POST',
    {
      code: 'TH_M1_01',
      name: 'Azithromycin 500mg',
      activeIngredient: 'Azithromycin',
      unit: 'Viên',
      unitPrice: 12000,
      dosageForm: 'Viên nén bao phim',
    },
    201,
  );
  assert.equal(med1.unit, 'Viên');
  assert.equal(med1.unitPrice, 12000);

  const med2 = await ok(
    '/prescriptions/medicines',
    actors.MANAGER,
    'POST',
    {
      code: 'TH_M1_02',
      name: 'Oresol Gói',
      activeIngredient: 'Glucose + Điện giải',
      unit: 'Gói',
      unitPrice: 3000,
    },
    201,
  );

  // Duplicate code -> 409
  assert.equal(
    (
      await request('/prescriptions/medicines', actors.ADMIN, 'POST', {
        code: 'TH_M1_01',
        name: 'Duplicate',
        activeIngredient: 'Test',
        unitPrice: 1000,
      })
    ).status,
    409,
  );

  // Search finds created medicine
  const searchRes = await ok('/prescriptions/medicines?search=Azithromycin', actors.PHARMACIST);
  assert.ok(searchRes.items.some((m) => m.id === med1.id));

  // PATCH only unitPrice -> keeps unit = 'Gói' & isActive = true
  const updatedMed2 = await ok(`/prescriptions/medicines/${med2.id}`, actors.MANAGER, 'PATCH', {
    unitPrice: 3500,
  });
  assert.equal(updatedMed2.unitPrice, 3500);
  assert.equal(updatedMed2.unit, 'Gói');
  assert.equal(updatedMed2.isActive, true);

  // PATCH isActive=false
  const deactivated = await ok(`/prescriptions/medicines/${med1.id}`, actors.ADMIN, 'PATCH', {
    isActive: false,
  });
  assert.equal(deactivated.isActive, false);

  // Conflict / 404 / 422
  assert.equal(
    (await request(`/prescriptions/medicines/${med2.id}`, actors.ADMIN, 'PATCH', { code: 'TH_M1_01' })).status,
    409,
  );
  assert.equal(
    (await request(`/prescriptions/medicines/${randomUUID()}`, actors.ADMIN, 'PATCH', { unitPrice: 100 }))
      .status,
    404,
  );
  assert.equal(
    (await request('/prescriptions/medicines/not-uuid', actors.ADMIN, 'PATCH', { unitPrice: 100 })).status,
    422,
  );
  assert.equal((await request(`/prescriptions/medicines/${med2.id}`, actors.ADMIN, 'PATCH', {})).status, 422);

  // RBAC: PHARMACIST, DOCTOR, PATIENT -> 403
  for (const role of ['PHARMACIST', 'DOCTOR', 'PATIENT']) {
    assert.equal(
      (
        await request('/prescriptions/medicines', actors[role], 'POST', {
          code: `TH_${role}`,
          name: 'Blocked',
          activeIngredient: 'Blocked',
          unitPrice: 1000,
        })
      ).status,
      403,
    );
    assert.equal(
      (await request(`/prescriptions/medicines/${med2.id}`, actors[role], 'PATCH', { unitPrice: 9999 }))
        .status,
      403,
    );
  }
});

test('GET /reception/appointments/today works with optional or empty query and filters when provided', async () => {
  const vnToday = clinicDate();
  const matchingAppt = await save(Appointment, {
    patientId: existingPatient.id,
    doctorId: existingDoctor.id,
    bookingCode: `PKB-TODAY-${randomUUID().slice(0, 6).toUpperCase()}`,
    appointmentDate: vnToday,
    appointmentTime: '08:30',
    status: 'CONFIRMED',
  });

  const allToday = await ok('/reception/appointments/today', actors.RECEPTIONIST);
  assert.ok(Array.isArray(allToday));
  assert.ok(allToday.some((a) => a.id === matchingAppt.id));

  const emptyQueryToday = await ok('/reception/appointments/today?query=', actors.RECEPTIONIST);
  assert.ok(emptyQueryToday.some((a) => a.id === matchingAppt.id));

  const filtered = await ok(
    `/reception/appointments/today?query=${encodeURIComponent(matchingAppt.bookingCode)}`,
    actors.RECEPTIONIST,
  );
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, matchingAppt.id);
});

test('clinicDate/clinicTime follow Asia/Ho_Chi_Minh across UTC 17:00-23:59, Swagger title & /health + /api/v1/health match AnTâm Clinic', async () => {
  assert.equal(clinicDate(new Date('2026-11-28T17:00:00.000Z')), '2026-11-29');
  assert.equal(clinicDate(new Date('2026-11-28T23:59:59.000Z')), '2026-11-29');
  assert.equal(clinicTime(new Date('2026-11-28T17:05:00.000Z')), '00:05');

  // Verify available-slots default range includes VN today's schedule
  const vnToday = clinicDate();
  await save(DoctorSchedule, {
    doctorId: existingDoctor.id,
    workDate: vnToday,
    dayOfWeek: 'SUNDAY',
    startTime: '16:00',
    endTime: '16:30',
    slotDurationMinutes: 30,
    maxPatients: 3,
    bookedPatients: 0,
    isAvailable: true,
    roomNumber: 'P101',
  });
  const slots = await ok(`/doctors/${existingDoctor.id}/available-slots`);
  assert.ok(slots.some((s) => String(s.workDate).slice(0, 10) === vnToday));

  // Swagger title
  const docsRes = await fetch(`${url}/api-docs/`);
  assert.equal(docsRes.status, 200);
  const docsHtml = await docsRes.text();
  assert.ok(docsHtml.includes('AnTâm Clinic API Docs'));

  // Health endpoints (/health & /api/v1/health)
  for (const healthPath of ['/health', '/api/v1/health']) {
    const res = await fetch(`${url}${healthPath}`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'AnTâm Clinic API');
  }
});

test('GET /service-orders/technician/queue returns 200 with priority ordering, pagination and filters', async () => {
  const appt = await save(Appointment, {
    patientId: existingPatient.id,
    doctorId: existingDoctor.id,
    bookingCode: `PKB-TECH-${randomUUID().slice(0, 6).toUpperCase()}`,
    appointmentDate: clinicDate(),
    appointmentTime: '09:00',
    status: 'IN_PROGRESS',
  });
  const exam = await save(Examination, {
    appointmentId: appt.id,
    patientId: existingPatient.id,
    doctorId: existingDoctor.id,
    status: 'IN_PROGRESS',
  });

  const orderedOld = await save(ServiceOrder, {
    examinationId: exam.id,
    orderNumber: 'CLS-Q-ORD1',
    serviceName: 'XN Công thức máu',
    serviceCode: 'XN001',
    serviceType: 'LAB_TEST',
    status: 'ORDERED',
    fee: 100000,
    createdAt: new Date('2026-11-28T01:00:00.000Z'),
  });
  const paidLater = await save(ServiceOrder, {
    examinationId: exam.id,
    orderNumber: 'CLS-Q-PAID2',
    serviceName: 'Siêu âm bụng tổng quát',
    serviceCode: 'SA001',
    serviceType: 'IMAGING',
    status: 'PAID',
    fee: 200000,
    createdAt: new Date('2026-11-28T03:00:00.000Z'),
  });
  const paidEarlier = await save(ServiceOrder, {
    examinationId: exam.id,
    orderNumber: 'CLS-Q-PAID1',
    serviceName: 'XN Sinh hóa máu',
    serviceCode: 'XN002',
    serviceType: 'LAB_TEST',
    status: 'PAID',
    fee: 150000,
    createdAt: new Date('2026-11-28T02:00:00.000Z'),
  });
  const inProgress = await save(ServiceOrder, {
    examinationId: exam.id,
    orderNumber: 'CLS-Q-INPROG',
    serviceName: 'XN Nước tiểu',
    serviceCode: 'XN003',
    serviceType: 'LAB_TEST',
    status: 'IN_PROGRESS',
    fee: 80000,
    createdAt: new Date('2026-11-28T02:30:00.000Z'),
  });
  const completed = await save(ServiceOrder, {
    examinationId: exam.id,
    orderNumber: 'CLS-Q-DONE',
    serviceName: 'Đo điện tim',
    serviceCode: 'DT001',
    serviceType: 'ECG',
    status: 'COMPLETED',
    fee: 90000,
    conclusion: 'Bình thường',
    createdAt: new Date('2026-11-28T00:30:00.000Z'),
  });

  // Page 1 (limit=2): default statuses PAID, IN_PROGRESS & ORDERED, sorted PAID -> IN_PROGRESS -> ORDERED then createdAt ASC
  const page1 = await ok('/service-orders/technician/queue?page=1&limit=2', actors.TECHNICIAN);
  assert.deepEqual(page1.pagination, { total: 4, page: 1, limit: 2, totalPages: 2 });
  assert.deepEqual(
    page1.queue.map((o) => o.orderId),
    [paidEarlier.id, paidLater.id],
  );
  assert.equal(page1.queue[0].patient.fullName, 'Benh Nhan Catalog');
  assert.equal(page1.queue[0].doctor.roomNumber, 'P101');

  // Page 2 (limit=2): remaining IN_PROGRESS then ORDERED items
  const page2 = await ok('/service-orders/technician/queue?page=2&limit=2', actors.TECHNICIAN);
  assert.deepEqual(page2.pagination, { total: 4, page: 2, limit: 2, totalPages: 2 });
  assert.deepEqual(
    page2.queue.map((o) => o.orderId),
    [inProgress.id, orderedOld.id],
  );

  // Explicit status filters
  const inProgRes = await ok('/service-orders/technician/queue?status=IN_PROGRESS', actors.TECHNICIAN);
  assert.equal(inProgRes.pagination.total, 1);
  assert.deepEqual(
    inProgRes.queue.map((o) => o.orderId),
    [inProgress.id],
  );

  const completedRes = await ok('/service-orders/technician/queue?status=COMPLETED', actors.TECHNICIAN);
  assert.equal(completedRes.pagination.total, 1);
  assert.deepEqual(
    completedRes.queue.map((o) => o.orderId),
    [completed.id],
  );

  // Combined filter + search across joined patient table
  const imagingPaid = await ok(
    '/service-orders/technician/queue?status=PAID&serviceType=IMAGING',
    actors.TECHNICIAN,
  );
  assert.deepEqual(
    imagingPaid.queue.map((o) => o.orderId),
    [paidLater.id],
  );

  const searchPatient = await ok(
    `/service-orders/technician/queue?search=${encodeURIComponent('Benh Nhan Catalog')}`,
    actors.TECHNICIAN,
  );
  assert.equal(searchPatient.pagination.total, 4);

  // RBAC: PATIENT -> 403
  assert.equal((await request('/service-orders/technician/queue', actors.PATIENT)).status, 403);
});

test('GET /service-orders/technician/queue handles VN-timezone date filter, combined filters, and escaped LIKE wildcards', async () => {
  // Existing 2026-11-28 items should return 200 with date=2026-11-28
  const nov28 = await ok('/service-orders/technician/queue?date=2026-11-28', actors.TECHNICIAN);
  assert.equal(nov28.pagination.total, 4);

  // Invalid date -> 422 (never 500)
  assert.equal(
    (await request('/service-orders/technician/queue?date=2026-02-30', actors.TECHNICIAN)).status,
    422,
  );
  assert.equal(
    (await request('/service-orders/technician/queue?date=not-a-date', actors.TECHNICIAN)).status,
    422,
  );

  // Boundary timestamps around Asia/Ho_Chi_Minh (+07:00) midnight (17:00:00Z)
  const appt = await save(Appointment, {
    patientId: existingPatient.id,
    doctorId: existingDoctor.id,
    bookingCode: `PKB-TZ-${randomUUID().slice(0, 6).toUpperCase()}`,
    appointmentDate: '2026-12-05',
    appointmentTime: '08:00',
    status: 'IN_PROGRESS',
  });
  const exam = await save(Examination, {
    appointmentId: appt.id,
    patientId: existingPatient.id,
    doctorId: existingDoctor.id,
    status: 'IN_PROGRESS',
  });

  // 2026-12-04T16:30:00Z == 2026-12-04 23:30:00+07:00 (previous VN day)
  const prevDayLate = await save(ServiceOrder, {
    examinationId: exam.id,
    orderNumber: 'CLS-TZ-PREV',
    serviceName: 'XN Ngày trước',
    serviceCode: 'TZ001',
    serviceType: 'LAB_TEST',
    status: 'PAID',
    fee: 100000,
    createdAt: new Date('2026-12-04T16:30:00.000Z'),
  });
  // 2026-12-04T17:30:00Z == 2026-12-05 00:30:00+07:00 (VN day 2026-12-05)
  const currDayEarly = await save(ServiceOrder, {
    examinationId: exam.id,
    orderNumber: 'CLS-TZ-EARLY',
    serviceName: 'XN Đường huyết 100%',
    serviceCode: 'TZ002',
    serviceType: 'LAB_TEST',
    status: 'PAID',
    fee: 120000,
    createdAt: new Date('2026-12-04T17:30:00.000Z'),
  });
  // 2026-12-05T16:30:00Z == 2026-12-05 23:30:00+07:00 (VN day 2026-12-05)
  const currDayLate = await save(ServiceOrder, {
    examinationId: exam.id,
    orderNumber: 'CLS-TZ-LATE',
    serviceName: 'Siêu âm_bụng',
    serviceCode: 'TZ003',
    serviceType: 'IMAGING',
    status: 'ORDERED',
    fee: 180000,
    createdAt: new Date('2026-12-05T16:30:00.000Z'),
  });
  // 2026-12-05T17:30:00Z == 2026-12-06 00:30:00+07:00 (next VN day)
  const nextDayEarly = await save(ServiceOrder, {
    examinationId: exam.id,
    orderNumber: 'CLS-TZ-NEXT',
    serviceName: 'XN Ngày sau',
    serviceCode: 'TZ004',
    serviceType: 'LAB_TEST',
    status: 'PAID',
    fee: 100000,
    createdAt: new Date('2026-12-05T17:30:00.000Z'),
  });

  const dec05 = await ok('/service-orders/technician/queue?date=2026-12-05', actors.TECHNICIAN);
  assert.equal(dec05.pagination.total, 2);
  assert.deepEqual(
    dec05.queue.map((o) => o.orderId),
    [currDayEarly.id, currDayLate.id],
  );

  const dec04 = await ok('/service-orders/technician/queue?date=2026-12-04', actors.TECHNICIAN);
  assert.deepEqual(
    dec04.queue.map((o) => o.orderId),
    [prevDayLate.id],
  );

  const dec06 = await ok('/service-orders/technician/queue?date=2026-12-06', actors.TECHNICIAN);
  assert.deepEqual(
    dec06.queue.map((o) => o.orderId),
    [nextDayEarly.id],
  );

  // Combined date + serviceType + status + search
  const combined = await ok(
    `/service-orders/technician/queue?date=2026-12-05&serviceType=LAB_TEST&status=PAID&search=${encodeURIComponent('Đường huyết')}`,
    actors.TECHNICIAN,
  );
  assert.equal(combined.pagination.total, 1);
  assert.equal(combined.queue[0].orderId, currDayEarly.id);

  // LIKE wildcard escaping on technician/queue: % and _ match literals only
  const pctQueue = await ok('/service-orders/technician/queue?search=%25', actors.TECHNICIAN);
  assert.equal(pctQueue.pagination.total, 1);
  assert.equal(pctQueue.queue[0].orderId, currDayEarly.id);

  const underscoreQueue = await ok('/service-orders/technician/queue?search=_', actors.TECHNICIAN);
  assert.equal(underscoreQueue.pagination.total, 1);
  assert.equal(underscoreQueue.queue[0].orderId, currDayLate.id);

  const nov28Pct = await ok(
    '/service-orders/technician/queue?date=2026-11-28&search=%25',
    actors.TECHNICIAN,
  );
  assert.equal(nov28Pct.pagination.total, 0);

  const nov28Underscore = await ok(
    '/service-orders/technician/queue?date=2026-11-28&search=_',
    actors.TECHNICIAN,
  );
  assert.equal(nov28Underscore.pagination.total, 0);

  // LIKE wildcard escaping on catalog, medicines & reception/appointments/today
  const pctCatalog = await ok('/service-orders/catalog?search=%25', actors.DOCTOR);
  assert.equal(pctCatalog.pagination.total, 0);

  const pctMeds = await ok('/prescriptions/medicines?search=%25', actors.PHARMACIST);
  assert.equal(pctMeds.pagination.total, 0);

  const pctReception = await ok('/reception/appointments/today?query=%25', actors.RECEPTIONIST);
  assert.equal(pctReception.length, 0);

  const underscoreReception = await ok('/reception/appointments/today?query=_', actors.RECEPTIONIST);
  assert.equal(underscoreReception.length, 0);
});
