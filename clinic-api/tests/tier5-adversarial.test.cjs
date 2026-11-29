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
const { MedicalService } = require('../dist/models/MedicalService.entity');
const { Medicine } = require('../dist/models/Medicine.entity');
const { Appointment } = require('../dist/models/Appointment.entity');
const { Examination } = require('../dist/models/Examination.entity');
const { clinicDate } = require('../dist/utils/validation');

let database, server, url, actors, doctor1, doctor2, patient1, patient2, passwordHash;
const save = (entity, values) =>
  db.getRepository(entity).save(db.getRepository(entity).create(values));
const code = (prefix) => `${prefix}-${randomUUID().slice(0, 12).toUpperCase()}`;
const token = (actor) =>
  jwt.sign({ sub: actor.id, role: actor.role, ver: actor.tokenVersion ?? 0 }, process.env.JWT_SECRET);

async function rawRequest(path, actor, method = 'GET', body) {
  const response = await fetch(`${url}/api/v1${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(actor
        ? { Authorization: `Bearer ${typeof actor === 'string' ? actor : token(actor)}` }
        : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => null);
  return { status: response.status, headers: response.headers, payload, ...(payload || {}) };
}

async function ok(path, actor, method = 'GET', body, status = 200) {
  const result = await rawRequest(path, actor, method, body);
  assert.equal(result.status, status, `${method} ${path} -> ${JSON.stringify(result)}`);
  return result.data;
}

function futureDate(daysAhead) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return clinicDate(d);
}

before(async () => {
  database = await startDatabase({ synchronize: false });
  await db.runMigrations({ transaction: 'each' });
  passwordHash = await bcrypt.hash('Patient@123', 10);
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
      email: `${role.toLowerCase()}.t5@test.invalid`,
      role,
      fullName: `T5 ${role}`,
      password: passwordHash,
    });
  }
  actors.DOCTOR2 = await save(User, {
    email: 'doctor2.t5@test.invalid',
    role: 'DOCTOR',
    fullName: 'T5 DOCTOR 2',
    password: passwordHash,
  });
  actors.PATIENT2 = await save(User, {
    email: 'patient2.t5@test.invalid',
    role: 'PATIENT',
    fullName: 'T5 PATIENT 2',
    password: passwordHash,
  });

  doctor1 = await save(Doctor, {
    userId: actors.DOCTOR.id,
    specialty: 'Đa khoa',
    consultationFee: 300000,
    roomNumber: 'P501',
    license: 'CCHN-T5-01',
  });
  doctor2 = await save(Doctor, {
    userId: actors.DOCTOR2.id,
    specialty: 'Tim mạch',
    consultationFee: 500000,
    roomNumber: 'P502',
    license: 'CCHN-T5-02',
  });
  patient1 = await save(Patient, {
    userId: actors.PATIENT.id,
    patientCode: code('BN'),
    fullName: 'Benh Nhan T5 1',
    phone: '0905111001',
  });
  patient2 = await save(Patient, {
    userId: actors.PATIENT2.id,
    patientCode: code('BN'),
    fullName: 'Benh Nhan T5 2',
    phone: '0905111002',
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

async function createInProgressVisit(doctor = doctor1, patient = patient1) {
  const appt = await save(Appointment, {
    patientId: patient.id,
    doctorId: doctor.id,
    bookingCode: code('PKB'),
    appointmentDate: clinicDate(),
    appointmentTime: '09:00',
    status: 'IN_PROGRESS',
  });
  const exam = await save(Examination, {
    appointmentId: appt.id,
    patientId: patient.id,
    doctorId: doctor.id,
    status: 'IN_PROGRESS',
  });
  return { appt, exam };
}

test('T5-API-01 (GAP-01): GET /service-orders/examination/:examId blocks PHARMACIST, TECHNICIAN, other PATIENT & other DOCTOR (403)', async () => {
  const { exam } = await createInProgressVisit(doctor1, patient1);

  for (const deniedActor of [
    actors.PHARMACIST,
    actors.TECHNICIAN,
    actors.MANAGER,
    actors.PATIENT2,
    actors.DOCTOR2,
  ]) {
    const res = await rawRequest(`/service-orders/examination/${exam.id}`, deniedActor);
    assert.equal(res.status, 403, `Expected 403 for ${deniedActor.email}, got ${res.status}`);
  }

  for (const allowedActor of [
    actors.DOCTOR,
    actors.RECEPTIONIST,
    actors.CASHIER,
    actors.ADMIN,
    actors.PATIENT,
  ]) {
    const res = await rawRequest(`/service-orders/examination/${exam.id}`, allowedActor);
    assert.equal(res.status, 200, `Expected 200 for ${allowedActor.email}, got ${res.status}`);
  }
});

test('T5-API-02 (GAP-02): PATCH /service-orders/:id/status prevents RECEPTIONIST/CASHIER forging or cancelling and prevents TECHNICIAN cancelling', async () => {
  const { exam } = await createInProgressVisit(doctor1, patient1);
  const created = await ok(
    '/service-orders',
    actors.DOCTOR,
    'POST',
    {
      examinationId: exam.id,
      services: [
        { serviceName: 'Xét nghiệm máu T5-02A', serviceType: 'LAB_TEST', fee: 150000 },
        { serviceName: 'Siêu âm T5-02B', serviceType: 'IMAGING', fee: 250000 },
      ],
    },
    201,
  );
  const [orderToCancel, orderToComplete] = created.orders;

  // Pay second order so it could be transitioned to COMPLETED if RBAC were weak
  await ok(`/service-orders/examination/${exam.id}/pay`, actors.CASHIER, 'POST', {
    examinationId: exam.id,
    orderIds: [orderToComplete.id],
    paymentMethod: 'CASH',
  });

  for (const nonClinical of [actors.RECEPTIONIST, actors.CASHIER, actors.PATIENT, actors.PHARMACIST]) {
    assert.equal(
      (
        await rawRequest(`/service-orders/${orderToComplete.id}/status`, nonClinical, 'PATCH', {
          status: 'COMPLETED',
          result: 'FORGED RESULT',
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await rawRequest(`/service-orders/${orderToCancel.id}/status`, nonClinical, 'PATCH', {
          status: 'CANCELLED',
        })
      ).status,
      403,
    );
  }

  // TECHNICIAN cannot cancel ORDERED order
  assert.equal(
    (
      await rawRequest(`/service-orders/${orderToCancel.id}/status`, actors.TECHNICIAN, 'PATCH', {
        status: 'CANCELLED',
      })
    ).status,
    403,
  );

  // DOCTOR can cancel ORDERED order; TECHNICIAN can mark PAID -> IN_PROGRESS -> COMPLETED
  const cancelled = await ok(
    `/service-orders/${orderToCancel.id}/status`,
    actors.DOCTOR,
    'PATCH',
    { status: 'CANCELLED' },
  );
  assert.equal(cancelled.status, 'CANCELLED');

  const inProgress = await ok(
    `/service-orders/${orderToComplete.id}/status`,
    actors.TECHNICIAN,
    'PATCH',
    { status: 'IN_PROGRESS' },
  );
  assert.equal(inProgress.status, 'IN_PROGRESS');
});

test('T5-API-03 (GAP-03): POST /service-orders enforces DB catalog price when serviceId provided and validates decimal/max bounds (422)', async () => {
  const activeSvc = await save(MedicalService, {
    code: code('SVC'),
    name: 'Sinh hóa máu T5',
    serviceType: 'LAB_TEST',
    price: 210000,
    isActive: true,
  });
  const inactiveSvc = await save(MedicalService, {
    code: code('SVCOFF'),
    name: 'Dịch vụ ngưng T5',
    serviceType: 'LAB_TEST',
    price: 90000,
    isActive: false,
  });
  const { exam } = await createInProgressVisit(doctor1, patient1);

  // Client attempts fee tampering (fee: 0) with valid serviceId -> DB price 210000 enforced
  const created = await ok(
    '/service-orders',
    actors.DOCTOR,
    'POST',
    {
      examinationId: exam.id,
      services: [
        {
          serviceId: activeSvc.id,
          serviceCode: activeSvc.code,
          serviceName: activeSvc.name,
          serviceType: activeSvc.serviceType,
          fee: 0,
        },
      ],
    },
    201,
  );
  assert.equal(Number(created.orders[0].fee), 210000);
  assert.equal(Number(created.totalNewFee), 210000);
  assert.equal(Number(created.estimatedInvoice.serviceFee), 210000);

  // Inactive catalog service -> 404
  assert.equal(
    (
      await rawRequest('/service-orders', actors.DOCTOR, 'POST', {
        examinationId: exam.id,
        services: [
          {
            serviceId: inactiveSvc.id,
            serviceName: inactiveSvc.name,
            serviceType: inactiveSvc.serviceType,
            fee: 90000,
          },
        ],
      })
    ).status,
    404,
  );

  // Invalid decimals & overflow -> 422
  for (const badFee of [10.123, 1.005, 1e12, -5]) {
    const badRes = await rawRequest('/service-orders', actors.DOCTOR, 'POST', {
      examinationId: exam.id,
      services: [{ serviceName: 'CLS Invalid Fee', serviceType: 'LAB_TEST', fee: badFee }],
    });
    assert.equal(badRes.status, 422, `Expected 422 for fee=${badFee}`);
  }
});

test('T5-API-04 (GAP-03): POST /prescriptions enforces catalog unitPrice, blocks 1.005/overflow (422) & never bricks payInvoice', async () => {
  const activeMed = await save(Medicine, {
    code: code('MED'),
    name: 'Amoxicillin T5',
    activeIngredient: 'Amoxicillin',
    unit: 'Viên',
    unitPrice: 3000,
    isActive: true,
  });
  const inactiveMed = await save(Medicine, {
    code: code('MEDOFF'),
    name: 'Thuốc ngưng T5',
    activeIngredient: 'Test',
    unit: 'Viên',
    unitPrice: 5000,
    isActive: false,
  });
  const { exam } = await createInProgressVisit(doctor1, patient1);

  // Tampered unitPrice: 0 with medicineId -> forced to 3000
  const rxCreated = await ok(
    '/prescriptions',
    actors.DOCTOR,
    'POST',
    {
      examinationId: exam.id,
      medicines: [
        {
          medicineId: activeMed.id,
          medicineCode: activeMed.code,
          medicineName: activeMed.name,
          quantity: 3,
          unit: 'viên',
          unitPrice: 0,
          usageInstructions: 'Uống sau ăn',
        },
      ],
    },
    201,
  );
  assert.equal(Number(rxCreated.prescription.details[0].unitPrice), 3000);
  assert.equal(Number(rxCreated.prescription.details[0].totalPrice), 9000);
  assert.equal(Number(rxCreated.totalMedicineFee), 9000);

  // Inactive medicineId -> 404
  assert.equal(
    (
      await rawRequest('/prescriptions', actors.DOCTOR, 'POST', {
        examinationId: exam.id,
        medicines: [
          {
            medicineId: inactiveMed.id,
            medicineName: inactiveMed.name,
            quantity: 1,
            unit: 'viên',
            unitPrice: 5000,
            usageInstructions: 'Uống sau ăn',
          },
        ],
      })
    ).status,
    404,
  );

  // IEEE-754 trap 1.005 & overflow -> 422
  for (const badPayload of [
    { medicineName: 'Trap', quantity: 2, unit: 'viên', unitPrice: 1.005, usageInstructions: 'Uống ngay' },
    { medicineName: 'Overflow', quantity: 1, unit: 'viên', unitPrice: 1e12, usageInstructions: 'Uống ngay' },
    { medicineName: 'QtyMax', quantity: 100001, unit: 'viên', unitPrice: 100, usageInstructions: 'Uống ngay' },
  ]) {
    assert.equal(
      (
        await rawRequest('/prescriptions', actors.DOCTOR, 'POST', {
          examinationId: exam.id,
          medicines: [badPayload],
        })
      ).status,
      422,
    );
  }

  // Fractional 2-decimal unitPrice (1.01 * 2 = 2.02) settles cleanly via payInvoice
  const { exam: examFrac } = await createInProgressVisit(doctor1, patient1);
  const locked = await ok(
    `/prescriptions/examination/${examFrac.id}/complete-and-lock`,
    actors.DOCTOR,
    'POST',
    {
      diagnosis: 'Test fractional cents',
      prescription: {
        medicines: [
          {
            medicineName: 'Thuốc lẻ 1.01',
            quantity: 2,
            unit: 'viên',
            unitPrice: 1.01,
            usageInstructions: 'Uống sáng tối',
          },
        ],
      },
    },
  );
  assert.equal(Number(locked.prescription.totalMedicineFee), 2.02);
  const paid = await ok(`/invoices/${locked.invoice.id}/pay`, actors.CASHIER, 'PATCH', {
    paymentMethod: 'CASH',
  });
  assert.equal(paid.invoice.status, 'PAID');
});

test('T5-API-05 (GAP-04): Advisory lock prevents concurrent duplicate Patients on POST /patients and POST /reception/walk-in; inactive patientId returns 404', async () => {
  const phoneA = `093${Math.floor(1000000 + Math.random() * 8999999)}`;
  const results = await Promise.all(
    Array.from({ length: 4 }, (_, idx) =>
      rawRequest('/patients', actors.RECEPTIONIST, 'POST', {
        fullName: `Concurrent Patient ${idx}`,
        phone: phoneA,
      }),
    ),
  );
  assert.deepEqual(
    results.map((r) => r.status).sort((a, b) => a - b),
    [201, 409, 409, 409],
  );
  assert.equal(await db.getRepository(Patient).countBy({ phone: phoneA }), 1);

  const phoneB = `093${Math.floor(1000000 + Math.random() * 8999999)}`;
  const walkInResults = await Promise.all(
    Array.from({ length: 3 }, (_, idx) =>
      rawRequest('/reception/walk-in', actors.RECEPTIONIST, 'POST', {
        fullName: `WalkIn Concurrent ${idx}`,
        phone: phoneB,
        doctorId: doctor2.id,
        chiefComplaint: 'Đau đầu kiểm thử đồng thời',
      }),
    ),
  );
  for (const r of walkInResults) {
    assert.equal(r.status, 201, JSON.stringify(r));
  }
  const uniquePatientIds = new Set(walkInResults.map((r) => r.data.patient.id));
  assert.equal(uniquePatientIds.size, 1);
  assert.equal(await db.getRepository(Patient).countBy({ phone: phoneB }), 1);

  // Soft-deleted patientId in walk-in -> 404
  const inactivePat = await save(Patient, {
    patientCode: code('BNDEL'),
    fullName: 'Benh Nhan Da Xoa',
    phone: `093${Math.floor(1000000 + Math.random() * 8999999)}`,
    isActive: false,
  });
  const walkInInactive = await rawRequest('/reception/walk-in', actors.RECEPTIONIST, 'POST', {
    patientId: inactivePat.id,
    doctorId: doctor2.id,
    chiefComplaint: 'Thử tiếp nhận hồ sơ đã xóa',
  });
  assert.equal(walkInInactive.status, 404);
});

test('T5-API-06 (GAP-05): tokenVersion revokes old accessTokens immediately on logout and change-password', async () => {
  const patEmail = `t5.tokver.${randomUUID().slice(0, 6)}@test.invalid`;
  const reg = await ok(
    '/auth/register',
    null,
    'POST',
    {
      email: patEmail,
      password: 'Password@123',
      fullName: 'Token Version Test',
      phone: `097${Math.floor(1000000 + Math.random() * 8999999)}`,
    },
    201,
  );
  const token1 = reg.tokens.accessToken;
  assert.equal((await rawRequest('/auth/profile', token1)).status, 200);
  assert.equal((await rawRequest('/patients/me', token1)).status, 200);

  // Logout revokes accessToken
  await ok('/auth/logout', token1, 'POST', {});
  assert.equal((await rawRequest('/auth/profile', token1)).status, 401);
  assert.equal((await rawRequest('/patients/me', token1)).status, 401);

  // Login gets new token (ver=1)
  const login2 = await ok('/auth/login', null, 'POST', {
    email: patEmail,
    password: 'Password@123',
  });
  const token2 = login2.tokens.accessToken;
  assert.equal((await rawRequest('/auth/profile', token2)).status, 200);

  // Change password revokes token2
  await ok('/auth/change-password', token2, 'POST', {
    currentPassword: 'Password@123',
    newPassword: 'Password@456',
    confirmPassword: 'Password@456',
  });
  assert.equal((await rawRequest('/auth/profile', token2)).status, 401);
  assert.equal((await rawRequest('/patients/me', token2)).status, 401);

  // Login with new password succeeds
  const login3 = await ok('/auth/login', null, 'POST', {
    email: patEmail,
    password: 'Password@456',
  });
  assert.equal((await rawRequest('/auth/profile', login3.tokens.accessToken)).status, 200);
});

test('T5-API-07 (GAP-06): Appointments block past-date booking/reschedule, cross-doctor reschedule & unavailable doctor reschedule', async () => {
  const pastDate = '2020-01-15';
  const pastSlot = await ok(
    '/doctors/schedules',
    actors.DOCTOR,
    'POST',
    {
      doctorId: doctor1.id,
      workDate: pastDate,
      startTime: '08:00',
      endTime: '08:30',
      maxPatients: 3,
      roomNumber: 'P501-PAST',
    },
    201,
  );

  // Booking past date -> 400
  const pastBook = await rawRequest('/appointments', actors.PATIENT, 'POST', {
    doctorId: doctor1.id,
    scheduleId: pastSlot.id,
    appointmentDate: pastDate,
    appointmentTime: '08:00',
    chiefComplaint: 'Đặt lịch quá khứ',
  });
  assert.equal(pastBook.status, 400);

  // Create future slots for doctor1 and doctor2
  const fDate = futureDate(30);
  const doc1SlotA = await ok(
    '/doctors/schedules',
    actors.DOCTOR,
    'POST',
    {
      doctorId: doctor1.id,
      workDate: fDate,
      startTime: '09:00',
      endTime: '09:30',
      maxPatients: 3,
      roomNumber: 'P501-FUT',
    },
    201,
  );
  const doc1SlotB = await ok(
    '/doctors/schedules',
    actors.DOCTOR,
    'POST',
    {
      doctorId: doctor1.id,
      workDate: fDate,
      startTime: '09:30',
      endTime: '10:00',
      maxPatients: 3,
      roomNumber: 'P501-FUT',
    },
    201,
  );
  const doc2Slot = await ok(
    '/doctors/schedules',
    actors.DOCTOR2,
    'POST',
    {
      doctorId: doctor2.id,
      workDate: fDate,
      startTime: '09:00',
      endTime: '09:30',
      maxPatients: 3,
      roomNumber: 'P502-FUT',
    },
    201,
  );

  const appt = await ok(
    '/appointments',
    actors.PATIENT,
    'POST',
    {
      doctorId: doctor1.id,
      scheduleId: doc1SlotA.id,
      appointmentDate: fDate,
      appointmentTime: '09:00',
      chiefComplaint: 'Khám kiểm thử dời lịch T5-07',
    },
    201,
  );

  // Cross-doctor reschedule -> 400
  const crossRes = await rawRequest(`/appointments/${appt.id}/reschedule`, actors.PATIENT, 'PATCH', {
    newScheduleId: doc2Slot.id,
  });
  assert.equal(crossRes.status, 400);

  // Reschedule to past slot -> 400
  const pastResched = await rawRequest(`/appointments/${appt.id}/reschedule`, actors.PATIENT, 'PATCH', {
    newScheduleId: pastSlot.id,
  });
  assert.equal(pastResched.status, 400);

  // Unavailable doctor reschedule -> 400
  await db.getRepository(Doctor).update(doctor1.id, { isAvailable: false });
  const unavailRes = await rawRequest(`/appointments/${appt.id}/reschedule`, actors.PATIENT, 'PATCH', {
    newScheduleId: doc1SlotB.id,
  });
  assert.equal(unavailRes.status, 400);
  await db.getRepository(Doctor).update(doctor1.id, { isAvailable: true });
});

test('T5-API-08 (GAP-07): CLS/DT/HD codes use 8-hex crypto randomBytes with zero collisions', async () => {
  const { exam } = await createInProgressVisit(doctor1, patient1);
  const orderNumbers = [];
  for (let i = 0; i < 5; i += 1) {
    const services = Array.from({ length: 10 }, (_, j) => ({
      serviceName: `XN Stress ${i}-${j}`,
      serviceType: 'LAB_TEST',
      fee: 10000,
    }));
    const res = await ok('/service-orders', actors.DOCTOR, 'POST', { examinationId: exam.id, services }, 201);
    for (const o of res.orders) {
      assert.match(o.orderNumber, /^CLS-\d{8}-[0-9A-F]{8}$/);
      orderNumbers.push(o.orderNumber);
    }
  }
  assert.equal(orderNumbers.length, 50);
  assert.equal(new Set(orderNumbers).size, 50);

  const rxRes = await ok(
    `/prescriptions/examination/${exam.id}/complete-and-lock`,
    actors.DOCTOR,
    'POST',
    {
      diagnosis: 'Code format check',
      prescription: {
        medicines: [
          {
            medicineName: 'Paracetamol',
            quantity: 2,
            unit: 'viên',
            unitPrice: 1000,
            usageInstructions: 'Uống khi sốt',
          },
        ],
      },
    },
  );
  assert.match(rxRes.prescription.prescriptionCode, /^DT-\d{8}-[0-9A-F]{8}$/);
  assert.match(rxRes.invoice.invoiceNumber, /^HD-\d{8}-[0-9A-F]{8}$/);
});

test('T5-API-09 (GAP-08): PHARMACIST GET /invoices/:id allows PAID+prescription only, rejects PENDING or no-prescription PAID (403)', async () => {
  // 1. PENDING invoice with prescription
  const { exam: examPending } = await createInProgressVisit(doctor1, patient1);
  const lockPending = await ok(
    `/prescriptions/examination/${examPending.id}/complete-and-lock`,
    actors.DOCTOR,
    'POST',
    {
      diagnosis: 'Pending rx check',
      prescription: {
        medicines: [
          {
            medicineName: 'Vitamin C',
            quantity: 5,
            unit: 'viên',
            unitPrice: 1000,
            usageInstructions: 'Uống sáng',
          },
        ],
      },
    },
  );
  assert.equal(
    (await rawRequest(`/invoices/${lockPending.invoice.id}`, actors.PHARMACIST)).status,
    403,
  );

  // 2. PAID invoice WITHOUT prescription
  const { exam: examNoRx } = await createInProgressVisit(doctor1, patient1);
  await ok(`/examinations/${examNoRx.id}/complete`, actors.DOCTOR, 'POST', {
    diagnosis: 'No prescription exam',
  });
  const invNoRx = await ok(
    `/invoices/generate-from-examination/${examNoRx.id}`,
    actors.CASHIER,
    'POST',
    {},
    201,
  );
  await ok(`/invoices/${invNoRx.id}/pay`, actors.CASHIER, 'PATCH', { paymentMethod: 'CASH' });
  assert.equal((await rawRequest(`/invoices/${invNoRx.id}`, actors.PHARMACIST)).status, 403);

  // 3. PAID invoice WITH prescription -> 200
  await ok(`/invoices/${lockPending.invoice.id}/pay`, actors.CASHIER, 'PATCH', {
    paymentMethod: 'CASH',
  });
  const allowed = await rawRequest(`/invoices/${lockPending.invoice.id}`, actors.PHARMACIST);
  assert.equal(allowed.status, 200);
});

test('T5-API-10 (GAP-09): Validation rejects invalid idCardNumber / future dateOfBirth in /auth/register & invalid phone in /patients with 422', async () => {
  const badCccd = await rawRequest('/auth/register', null, 'POST', {
    email: `bad.cccd.${randomUUID().slice(0, 6)}@test.invalid`,
    password: 'Password@123',
    fullName: 'Bad CCCD',
    idCardNumber: 'NOT-A-CCCD',
  });
  assert.equal(badCccd.status, 422);

  const futureDob = await rawRequest('/auth/register', null, 'POST', {
    email: `future.dob.${randomUUID().slice(0, 6)}@test.invalid`,
    password: 'Password@123',
    fullName: 'Future DOB',
    dateOfBirth: '2099-01-01',
  });
  assert.equal(futureDob.status, 422);

  const badPhone = await rawRequest('/patients', actors.RECEPTIONIST, 'POST', {
    fullName: 'Bad Phone Patient',
    phone: 'not-a-phone',
  });
  assert.equal(badPhone.status, 422);

  const badPatDob = await rawRequest('/patients', actors.RECEPTIONIST, 'POST', {
    fullName: 'Future Patient',
    phone: '0912345679',
    dateOfBirth: '2099-01-01',
  });
  assert.equal(badPatDob.status, 422);

  const badPatchPhone = await rawRequest(`/patients/${patient1.id}`, actors.RECEPTIONIST, 'PATCH', {
    phone: '123',
  });
  assert.equal(badPatchPhone.status, 422);
});

test('T5-API-11 (GAP-10 & GAP-11): /auth/profile/ skips rate-limit & GET /doctors/:id/schedules supports standalone from/to', async () => {
  const slashProfile = await rawRequest('/auth/profile/', actors.ADMIN);
  assert.equal(slashProfile.status, 200);
  assert.equal(slashProfile.headers.get('ratelimit'), null);
  assert.equal(slashProfile.headers.get('ratelimit-remaining'), null);

  const farFuture = await ok(`/doctors/${doctor2.id}/schedules?from=2099-01-01`);
  assert.deepEqual(farFuture, []);

  const farPast = await ok(`/doctors/${doctor2.id}/schedules?to=2000-01-01`);
  assert.deepEqual(farPast, []);

  const targetDate = futureDate(45);
  const createdSlot = await ok(
    '/doctors/schedules',
    actors.DOCTOR2,
    'POST',
    {
      doctorId: doctor2.id,
      workDate: targetDate,
      startTime: '14:00',
      endTime: '14:30',
      maxPatients: 2,
      roomNumber: 'P502-FILT',
    },
    201,
  );
  const filteredFrom = await ok(`/doctors/${doctor2.id}/schedules?from=${targetDate}`);
  assert.ok(filteredFrom.some((s) => s.id === createdSlot.id));
});

test('T5-API-12 (Concurrency Invariants): slot race, check-in STT, payInvoice & sequential pharmacy dispensing under Promise.all', async () => {
  const fDate = futureDate(50);
  const raceSlot = await ok(
    '/doctors/schedules',
    actors.DOCTOR2,
    'POST',
    {
      doctorId: doctor2.id,
      workDate: fDate,
      startTime: '15:00',
      endTime: '15:30',
      maxPatients: 2,
      roomNumber: 'P502-RACE',
    },
    201,
  );

  // 5 patients compete for maxPatients=2
  const patUsers = [];
  for (let i = 0; i < 5; i += 1) {
    const u = await save(User, {
      email: `race.${i}.${randomUUID().slice(0, 6)}@test.invalid`,
      role: 'PATIENT',
      fullName: `Race Pat ${i}`,
      password: passwordHash,
    });
    await save(Patient, {
      userId: u.id,
      patientCode: code('BNR'),
      fullName: `Race Pat ${i}`,
      phone: `094${Math.floor(1000000 + Math.random() * 8999999)}`,
    });
    patUsers.push(u);
  }

  const bookRes = await Promise.all(
    patUsers.map((u) =>
      rawRequest('/appointments', u, 'POST', {
        doctorId: doctor2.id,
        scheduleId: raceSlot.id,
        appointmentDate: fDate,
        appointmentTime: '15:00',
        chiefComplaint: 'Tranh chấp slot đồng thời',
      }),
    ),
  );
  assert.deepEqual(
    bookRes.map((r) => r.status).sort((a, b) => a - b),
    [201, 201, 400, 400, 400],
  );

  // Concurrent check-in for 4 appointments of same doctor & date -> unique STTs
  const apptDate = futureDate(51);
  const checkInAppts = [];
  for (let i = 0; i < 4; i += 1) {
    const pat = await db.getRepository(Patient).findOneByOrFail({ userId: patUsers[i].id });
    checkInAppts.push(
      await save(Appointment, {
        patientId: pat.id,
        doctorId: doctor2.id,
        bookingCode: code('CKR'),
        appointmentDate: apptDate,
        appointmentTime: '08:00',
        status: 'CONFIRMED',
      }),
    );
  }
  const checkInRes = await Promise.all(
    checkInAppts.map((a) =>
      rawRequest('/reception/check-in', actors.RECEPTIONIST, 'POST', { appointmentId: a.id }),
    ),
  );
  for (const r of checkInRes) {
    assert.equal(r.status, 200);
  }
  const stts = checkInRes.map((r) => r.data.priorityNumber).sort((a, b) => a - b);
  assert.equal(new Set(stts).size, 4);

  // Concurrent payInvoice -> exactly 1 succeeds; concurrent pharmacy transition -> 1 succeeds
  const { exam } = await createInProgressVisit(doctor2, patient2);
  const locked = await ok(
    `/prescriptions/examination/${exam.id}/complete-and-lock`,
    actors.DOCTOR2,
    'POST',
    {
      diagnosis: 'Concurrent pay & rx',
      prescription: {
        medicines: [
          {
            medicineName: 'Paracetamol',
            quantity: 4,
            unit: 'viên',
            unitPrice: 1000,
            usageInstructions: 'Uống khi cần',
          },
        ],
      },
    },
  );
  const payRes = await Promise.all(
    Array.from({ length: 4 }, () =>
      rawRequest(`/invoices/${locked.invoice.id}/pay`, actors.CASHIER, 'PATCH', {
        paymentMethod: 'CASH',
      }),
    ),
  );
  assert.deepEqual(
    payRes.map((r) => r.status).sort((a, b) => a - b),
    [200, 400, 400, 400],
  );

  // Concurrent skip attempt while READY_TO_PREPARE -> all rejected 400; concurrent PREPARING is idempotent
  const skipRes = await Promise.all(
    ['READY_TO_DISPENSE', 'DISPENSED'].map((status) =>
      rawRequest(
        `/invoices/pharmacy/prescriptions/${locked.prescription.id}/status`,
        actors.PHARMACIST,
        'PATCH',
        { status },
      ),
    ),
  );
  assert.deepEqual(
    skipRes.map((r) => r.status),
    [400, 400],
  );

  const rxRes = await Promise.all(
    Array.from({ length: 3 }, () =>
      rawRequest(
        `/invoices/pharmacy/prescriptions/${locked.prescription.id}/status`,
        actors.PHARMACIST,
        'PATCH',
        { status: 'PREPARING' },
      ),
    ),
  );
  assert.deepEqual(
    rxRes.map((r) => r.status),
    [200, 200, 200],
  );
  assert.ok(rxRes.every((r) => r.data.dispensingStatus === 'PREPARING'));
});

test('T5-API-13 (I2-01): POST /invoices/generate-from-examination blocks DOCTOR (403) while CASHIER/RECEPTIONIST/ADMIN succeed', async () => {
  const { exam } = await createInProgressVisit(doctor1, patient1);
  await ok(`/examinations/${exam.id}/complete`, actors.DOCTOR, 'POST', {
    diagnosis: 'Kiểm thử I2-01 doctor discount',
  });

  const doctorForbidden = await rawRequest(
    `/invoices/generate-from-examination/${exam.id}`,
    actors.DOCTOR,
    'POST',
    { discountAmount: 100000 },
  );
  assert.equal(doctorForbidden.status, 403);

  const cashierRes = await rawRequest(
    `/invoices/generate-from-examination/${exam.id}`,
    actors.CASHIER,
    'POST',
    { discountAmount: 50000 },
  );
  assert.ok([200, 201].includes(cashierRes.status), `Expected 200/201, got ${cashierRes.status}`);
  assert.equal(Number(cashierRes.data.discountAmount), 50000);

  const receptRes = await rawRequest(
    `/invoices/generate-from-examination/${exam.id}`,
    actors.RECEPTIONIST,
    'POST',
    { discountAmount: 20000 },
  );
  assert.ok([200, 201].includes(receptRes.status), `Expected 200/201, got ${receptRes.status}`);

  const adminRes = await rawRequest(
    `/invoices/generate-from-examination/${exam.id}`,
    actors.ADMIN,
    'POST',
    { discountAmount: 0 },
  );
  assert.ok([200, 201].includes(adminRes.status), `Expected 200/201, got ${adminRes.status}`);
});

test('T5-API-14 (I2-02): GET /invoices/:id allows owning DOCTOR (200 with breakdown) and blocks other DOCTOR (403)', async () => {
  const { exam } = await createInProgressVisit(doctor1, patient1);
  const locked = await ok(
    `/prescriptions/examination/${exam.id}/complete-and-lock`,
    actors.DOCTOR,
    'POST',
    { diagnosis: 'Kiểm thử I2-02 doctor invoice detail' },
  );

  const ownDoctorRes = await rawRequest(`/invoices/${locked.invoice.id}`, actors.DOCTOR);
  assert.equal(ownDoctorRes.status, 200, JSON.stringify(ownDoctorRes));
  assert.equal(ownDoctorRes.data.invoice.id, locked.invoice.id);
  assert.equal(ownDoctorRes.data.breakdown.consultation.doctorName, actors.DOCTOR.fullName);
  assert.equal(ownDoctorRes.data.breakdown.consultation.specialty, doctor1.specialty);
  assert.equal(ownDoctorRes.data.breakdown.consultation.roomNumber, doctor1.roomNumber);

  const otherDoctorRes = await rawRequest(`/invoices/${locked.invoice.id}`, actors.DOCTOR2);
  assert.equal(otherDoctorRes.status, 403);
});

test('T5-API-15 (I2-03): Concurrent PATCH /patients/:id and POST /patients with same phone & idCardNumber allow at most 1 active Patient', async () => {
  const patA = await ok(
    '/patients',
    actors.RECEPTIONIST,
    'POST',
    {
      fullName: 'Race Update A',
      phone: `095${Math.floor(1000000 + Math.random() * 8999999)}`,
      idCardNumber: `079090${Math.floor(100000 + Math.random() * 899999)}`,
    },
    201,
  );
  const patB = await ok(
    '/patients',
    actors.RECEPTIONIST,
    'POST',
    {
      fullName: 'Race Update B',
      phone: `095${Math.floor(1000000 + Math.random() * 8999999)}`,
      idCardNumber: `079091${Math.floor(100000 + Math.random() * 899999)}`,
    },
    201,
  );

  const targetPhone = `096${Math.floor(1000000 + Math.random() * 8999999)}`;
  const targetCccd = `079092${Math.floor(100000 + Math.random() * 899999)}`;

  const raceResults = await Promise.all([
    rawRequest(`/patients/${patA.id}`, actors.RECEPTIONIST, 'PATCH', {
      phone: targetPhone,
      idCardNumber: targetCccd,
    }),
    rawRequest(`/patients/${patB.id}`, actors.RECEPTIONIST, 'PATCH', {
      phone: targetPhone,
      idCardNumber: targetCccd,
    }),
    rawRequest('/patients', actors.RECEPTIONIST, 'POST', {
      fullName: 'Race Create C',
      phone: targetPhone,
      idCardNumber: targetCccd,
    }),
  ]);

  const statuses = raceResults.map((r) => r.status).sort((a, b) => a - b);
  assert.equal(statuses.filter((s) => s === 200 || s === 201).length, 1, JSON.stringify(statuses));
  assert.equal(statuses.filter((s) => s === 409).length, 2, JSON.stringify(statuses));
  assert.equal(await db.getRepository(Patient).countBy({ phone: targetPhone, isActive: true }), 1);
  assert.equal(
    await db.getRepository(Patient).countBy({ idCardNumber: targetCccd, isActive: true }),
    1,
  );
});

test('T5-API-16 (I2-04): Locked examination blocks DELETE & CANCELLED on service-orders (400) while TECHNICIAN can complete PAID order (200)', async () => {
  const { exam } = await createInProgressVisit(doctor1, patient1);
  const created = await ok(
    '/service-orders',
    actors.DOCTOR,
    'POST',
    {
      examinationId: exam.id,
      services: [
        { serviceName: 'CLS chưa thu tiền T5-16', serviceType: 'LAB_TEST', fee: 120000 },
        { serviceName: 'CLS đã thu tiền T5-16', serviceType: 'LAB_TEST', fee: 180000 },
      ],
    },
    201,
  );
  const [orderedOrder, paidOrder] = created.orders;

  await ok(`/service-orders/examination/${exam.id}/pay`, actors.CASHIER, 'POST', {
    examinationId: exam.id,
    orderIds: [paidOrder.id],
    paymentMethod: 'CASH',
  });

  await ok(`/prescriptions/examination/${exam.id}/complete-and-lock`, actors.DOCTOR, 'POST', {
    diagnosis: 'Kiểm thử khóa CLS T5-16',
  });

  const delAfterLock = await rawRequest(`/service-orders/${orderedOrder.id}`, actors.DOCTOR, 'DELETE');
  assert.equal(delAfterLock.status, 400);

  const patchCancelAfterLock = await rawRequest(
    `/service-orders/${orderedOrder.id}/status`,
    actors.DOCTOR,
    'PATCH',
    { status: 'CANCELLED' },
  );
  assert.equal(patchCancelAfterLock.status, 400);

  const techStart = await ok(
    `/service-orders/${paidOrder.id}/status`,
    actors.TECHNICIAN,
    'PATCH',
    { status: 'IN_PROGRESS' },
  );
  assert.equal(techStart.status, 'IN_PROGRESS');

  const techComplete = await ok(
    `/service-orders/${paidOrder.id}/status`,
    actors.TECHNICIAN,
    'PATCH',
    { status: 'COMPLETED', result: 'Kết quả sau khi khóa bệnh án bình thường' },
  );
  assert.equal(techComplete.status, 'COMPLETED');
});

test('T5-API-17 (I2-05): Soft-deleted patient (DELETE /patients/:id) cannot book via POST /appointments (404) and GET /appointments/my returns []', async () => {
  const reg = await ok(
    '/auth/register',
    null,
    'POST',
    {
      email: `t5.delpat.${randomUUID().slice(0, 6)}@test.invalid`,
      password: 'Password@123',
      fullName: 'Deleted Patient T5-17',
      phone: `098${Math.floor(1000000 + Math.random() * 8999999)}`,
    },
    201,
  );
  const patToken = reg.tokens.accessToken;
  const patProfile = await ok('/patients/me', patToken);

  const fDate = futureDate(55);
  const slot = await ok(
    '/doctors/schedules',
    actors.DOCTOR2,
    'POST',
    {
      doctorId: doctor2.id,
      workDate: fDate,
      startTime: '16:00',
      endTime: '16:30',
      maxPatients: 2,
      roomNumber: 'P502-DELPAT',
    },
    201,
  );

  await ok(`/patients/${patProfile.id}`, actors.ADMIN, 'DELETE');
  assert.equal((await rawRequest('/patients/me', patToken)).status, 404);

  const bookAfterDelete = await rawRequest('/appointments', patToken, 'POST', {
    doctorId: doctor2.id,
    scheduleId: slot.id,
    appointmentDate: fDate,
    appointmentTime: '16:00',
    chiefComplaint: 'Đặt lịch khi hồ sơ đã bị xóa',
  });
  assert.equal(bookAfterDelete.status, 404);

  const myAppts = await ok('/appointments/my', patToken);
  assert.deepEqual(myAppts, []);

  const savedSlot = await db.getRepository(DoctorSchedule).findOneByOrFail({ id: slot.id });
  assert.equal(savedSlot.bookedPatients, 0);
});

test('T5-API-18 (I2-06): Doctor consultationFee rejects 1.005/overflow (422) and check-in returns accurate status error messages', async () => {
  for (const badFee of [1.005, 1e12, 0, -5000]) {
    const patchFee = await rawRequest(`/doctors/${doctor1.id}`, actors.ADMIN, 'PATCH', {
      consultationFee: badFee,
    });
    assert.equal(patchFee.status, 422, `Expected 422 for PATCH consultationFee=${badFee}`);

    const createFee = await rawRequest('/doctors', actors.ADMIN, 'POST', {
      email: `bad.fee.${randomUUID().slice(0, 6)}@test.invalid`,
      password: 'Password@123',
      fullName: 'Bad Fee Doctor',
      specialty: 'Đa khoa',
      consultationFee: badFee,
    });
    assert.equal(createFee.status, 422, `Expected 422 for POST consultationFee=${badFee}`);
  }

  const apptDate = futureDate(56);
  const inProgressAppt = await save(Appointment, {
    patientId: patient1.id,
    doctorId: doctor1.id,
    bookingCode: code('CKIP'),
    appointmentDate: apptDate,
    appointmentTime: '10:00',
    status: 'IN_PROGRESS',
  });
  const completedAppt = await save(Appointment, {
    patientId: patient1.id,
    doctorId: doctor1.id,
    bookingCode: code('CKCP'),
    appointmentDate: apptDate,
    appointmentTime: '10:30',
    status: 'COMPLETED',
  });
  const noShowAppt = await save(Appointment, {
    patientId: patient1.id,
    doctorId: doctor1.id,
    bookingCode: code('CKNS'),
    appointmentDate: apptDate,
    appointmentTime: '11:00',
    status: 'NO_SHOW',
  });

  const ipRes = await rawRequest('/reception/check-in', actors.RECEPTIONIST, 'POST', {
    appointmentId: inProgressAppt.id,
  });
  assert.equal(ipRes.status, 400);
  assert.match(ipRes.payload?.message || '', /đang trong quá trình khám/i);

  const cpRes = await rawRequest('/reception/check-in', actors.RECEPTIONIST, 'POST', {
    appointmentId: completedAppt.id,
  });
  assert.equal(cpRes.status, 400);
  assert.match(cpRes.payload?.message || '', /đã hoàn tất/i);

  const nsRes = await rawRequest('/reception/check-in', actors.RECEPTIONIST, 'POST', {
    appointmentId: noShowAppt.id,
  });
  assert.equal(nsRes.status, 400);
  assert.match(nsRes.payload?.message || '', /vắng mặt/i);
});

test('T5-API-19 (I3-01): DOCTOR cannot alter consultationFee, specialty or roomNumber via PATCH /doctors/:id (403) while bio & ADMIN fee succeed (200)', async () => {
  for (const forbiddenBody of [
    { consultationFee: 0.01 },
    { specialty: 'Tim mạch' },
    { roomNumber: 'P999' },
  ]) {
    const res = await rawRequest(`/doctors/${doctor1.id}`, actors.DOCTOR, 'PATCH', forbiddenBody);
    assert.equal(res.status, 403, `Expected 403 for DOCTOR PATCH ${JSON.stringify(forbiddenBody)}`);
  }

  // DOCTOR cannot update another doctor's bio either
  assert.equal(
    (await rawRequest(`/doctors/${doctor2.id}`, actors.DOCTOR, 'PATCH', { bio: 'Cross-doctor bio' })).status,
    403,
  );

  // DOCTOR can update own bio
  const bioUpdated = await ok(`/doctors/${doctor1.id}`, actors.DOCTOR, 'PATCH', {
    bio: 'Bác sĩ đa khoa 10 năm kinh nghiệm',
  });
  assert.equal(bioUpdated.bio, 'Bác sĩ đa khoa 10 năm kinh nghiệm');
  assert.equal(Number(bioUpdated.consultationFee), 300000);

  // ADMIN can update consultationFee (then restore)
  const adminUpdated = await ok(`/doctors/${doctor1.id}`, actors.ADMIN, 'PATCH', {
    consultationFee: 320000,
  });
  assert.equal(Number(adminUpdated.consultationFee), 320000);
  await ok(`/doctors/${doctor1.id}`, actors.ADMIN, 'PATCH', { consultationFee: 300000 });
});

test('T5-API-20 (I3-02): Soft-deleted patient cannot reschedule old appointment (400) and cannot be checked in by receptionist (400)', async () => {
  const reg = await ok(
    '/auth/register',
    null,
    'POST',
    {
      email: `t5.i302.${randomUUID().slice(0, 6)}@test.invalid`,
      password: 'Password@123',
      fullName: 'Deleted Reschedule T5-20',
      phone: `098${Math.floor(1000000 + Math.random() * 8999999)}`,
    },
    201,
  );
  const patToken = reg.tokens.accessToken;
  const patProfile = await ok('/patients/me', patToken);

  const fDate = futureDate(57);
  const slotA = await ok(
    '/doctors/schedules',
    actors.DOCTOR2,
    'POST',
    {
      doctorId: doctor2.id,
      workDate: fDate,
      startTime: '08:00',
      endTime: '08:30',
      maxPatients: 2,
      roomNumber: 'P502-I302',
    },
    201,
  );
  const slotB = await ok(
    '/doctors/schedules',
    actors.DOCTOR2,
    'POST',
    {
      doctorId: doctor2.id,
      workDate: fDate,
      startTime: '08:30',
      endTime: '09:00',
      maxPatients: 2,
      roomNumber: 'P502-I302',
    },
    201,
  );

  const appt = await ok(
    '/appointments',
    patToken,
    'POST',
    {
      doctorId: doctor2.id,
      scheduleId: slotA.id,
      appointmentDate: fDate,
      appointmentTime: '08:00',
      chiefComplaint: 'Khám trước khi vô hiệu hóa',
    },
    201,
  );

  await ok(`/patients/${patProfile.id}`, actors.ADMIN, 'DELETE');

  // Patient reschedule -> 400 and slotB remains unbooked
  const reschedRes = await rawRequest(`/appointments/${appt.id}/reschedule`, patToken, 'PATCH', {
    newScheduleId: slotB.id,
  });
  assert.equal(reschedRes.status, 400);
  const savedSlotB = await db.getRepository(DoctorSchedule).findOneByOrFail({ id: slotB.id });
  assert.equal(savedSlotB.bookedPatients, 0);

  // Receptionist check-in -> 400 and no Examination created
  const checkInRes = await rawRequest('/reception/check-in', actors.RECEPTIONIST, 'POST', {
    appointmentId: appt.id,
  });
  assert.equal(checkInRes.status, 400);
  assert.equal(await db.getRepository(Examination).countBy({ appointmentId: appt.id }), 0);
});

test('T5-API-21 (I3-03 & I3-04): Public doctors strip tokenVersion, bulk blocks past dates, roomNumber overlap ignores case, draft blocks past followUpDate & patient phone sync checks User conflict', async () => {
  // I3-03: GET /doctors & GET /doctors/:id never expose tokenVersion, password or refreshToken
  const listDocs = await ok('/doctors?limit=20');
  assert.ok(listDocs.length >= 2);
  for (const d of listDocs) {
    assert.ok(d.user && d.user.email && d.user.fullName);
    assert.equal(Object.prototype.hasOwnProperty.call(d.user, 'tokenVersion'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(d.user, 'password'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(d.user, 'refreshToken'), false);
  }
  const singleDoc = await ok(`/doctors/${doctor1.id}`);
  assert.equal(Object.prototype.hasOwnProperty.call(singleDoc.user, 'tokenVersion'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(singleDoc.user, 'password'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(singleDoc.user, 'refreshToken'), false);

  // I3-04a: POST /doctors/schedules/bulk rejects past workDate
  const bulkPast = await rawRequest('/doctors/schedules/bulk', actors.DOCTOR, 'POST', {
    doctorId: doctor1.id,
    workDate: '2020-02-01',
    shiftStartTime: '08:00',
    shiftEndTime: '09:00',
    slotDurationMinutes: 30,
  });
  assert.equal(bulkPast.status, 400);

  // I3-04b: validateNoOverlap treats roomNumber case-insensitively and trims whitespace
  const fDate = futureDate(58);
  await ok(
    '/doctors/schedules',
    actors.DOCTOR,
    'POST',
    {
      doctorId: doctor1.id,
      workDate: fDate,
      startTime: '10:00',
      endTime: '10:30',
      maxPatients: 2,
      roomNumber: 'Phòng T5-CASE',
    },
    201,
  );
  const caseConflict = await rawRequest('/doctors/schedules', actors.DOCTOR2, 'POST', {
    doctorId: doctor2.id,
    workDate: fDate,
    startTime: '10:00',
    endTime: '10:30',
    maxPatients: 2,
    roomNumber: '  phòng t5-case ',
  });
  assert.equal(caseConflict.status, 409);

  // I3-04c: PATCH /examinations/:id/draft rejects past followUpDate (400), accepts future date (200)
  const { exam } = await createInProgressVisit(doctor1, patient1);
  const pastFollowUp = await rawRequest(`/examinations/${exam.id}/draft`, actors.DOCTOR, 'PATCH', {
    followUpDate: '2020-01-01',
  });
  assert.equal(pastFollowUp.status, 400);
  const validFollowUp = await ok(`/examinations/${exam.id}/draft`, actors.DOCTOR, 'PATCH', {
    followUpDate: futureDate(7),
  });
  assert.ok(validFollowUp.followUpDate);

  // I3-04d: PATCH /patients/:id rejects syncing user.phone to a phone belonging to another User (409)
  const docPhone = '0905777888';
  await db.getRepository(User).update(actors.DOCTOR2.id, { phone: docPhone });
  const conflictPhoneRes = await rawRequest(`/patients/${patient1.id}`, actors.RECEPTIONIST, 'PATCH', {
    phone: docPhone,
  });
  assert.equal(conflictPhoneRes.status, 409);
});

test('T5-API-22 (I4-01 & I4-02): change-password rotates session tokens while revoking old tokens, and complete-and-lock blocks past followUpDate', async () => {
  // I4-01: change-password returns fresh tokens, revokes old access/refresh tokens (401), new token works for profile & logout (200) and is revoked after logout (401)
  const reg = await ok(
    '/auth/register',
    null,
    'POST',
    {
      email: `t5.i401.${randomUUID().slice(0, 6)}@test.invalid`,
      password: 'Password@123',
      fullName: 'Change Password Session T5-22',
      phone: `097${Math.floor(1000000 + Math.random() * 8999999)}`,
    },
    201,
  );
  const oldAccessToken = reg.tokens.accessToken;
  const oldRefreshToken = reg.tokens.refreshToken;

  const cpResult = await ok('/auth/change-password', oldAccessToken, 'POST', {
    currentPassword: 'Password@123',
    newPassword: 'Password@789',
    confirmPassword: 'Password@789',
  });
  assert.ok(cpResult?.tokens?.accessToken, 'change-password phai tra ve accessToken moi');
  assert.ok(cpResult?.tokens?.refreshToken, 'change-password phai tra ve refreshToken moi');
  assert.notEqual(cpResult.tokens.accessToken, oldAccessToken);
  assert.notEqual(cpResult.tokens.refreshToken, oldRefreshToken);

  // Old tokens from all prior sessions/devices must be immediately rejected (401)
  assert.equal((await rawRequest('/auth/profile', oldAccessToken)).status, 401);
  assert.equal(
    (await rawRequest('/auth/refresh', null, 'POST', { refreshToken: oldRefreshToken })).status,
    401,
  );

  // New tokens work for profile & logout, then are revoked after logout
  assert.equal((await rawRequest('/auth/profile', cpResult.tokens.accessToken)).status, 200);
  assert.equal((await rawRequest('/auth/logout', cpResult.tokens.accessToken, 'POST', {})).status, 200);
  assert.equal((await rawRequest('/auth/profile', cpResult.tokens.accessToken)).status, 401);
  assert.equal(
    (
      await rawRequest('/auth/refresh', null, 'POST', {
        refreshToken: cpResult.tokens.refreshToken,
      })
    ).status,
    401,
  );

  // I4-02: complete-and-lock rejects past followUpDate (400) and accepts valid future followUpDate (200)
  const { exam } = await createInProgressVisit(doctor1, patient1);
  const pastLockRes = await rawRequest(
    `/prescriptions/examination/${exam.id}/complete-and-lock`,
    actors.DOCTOR,
    'POST',
    {
      diagnosis: 'Kiểm thử followUpDate quá khứ',
      followUpDate: '2020-01-01',
    },
  );
  assert.equal(pastLockRes.status, 400);

  const validLockData = await ok(
    `/prescriptions/examination/${exam.id}/complete-and-lock`,
    actors.DOCTOR,
    'POST',
    {
      diagnosis: 'Kiểm thử followUpDate hợp lệ',
      followUpDate: futureDate(7),
    },
  );
  assert.equal(validLockData.examination.isLocked, true);
  assert.ok(validLockData.examination.followUpDate);
});
