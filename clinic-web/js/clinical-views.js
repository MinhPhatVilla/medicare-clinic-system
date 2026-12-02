/* Clinical workspace views for DOCTOR & TECHNICIAN (100% real API state). */
import { getClinicToday } from './api.js';
import {
  actionButton,
  badge,
  emptyState,
  escapeHtml,
  formatDate,
  formatDateTime,
  formatTime,
  genderLabel,
  icon,
  iconButton,
  initialsOf,
  money,
  pageHeader,
  paginationBar,
  safeHref,
  serviceTypeLabel,
  stat,
  statusBadge,
  summaryLine,
  table,
} from './ui.js';

export function computeBmiDisplay(heightCm, weightKg) {
  const h = parseFloat(heightCm);
  const w = parseFloat(weightKg);
  if (!(h > 0 && w > 0)) return { text: 'BMI: --', tone: 'neutral' };
  const bmi = w / ((h / 100) * (h / 100));
  const rounded = bmi.toFixed(1);
  if (bmi < 18.5) return { text: `BMI: ${rounded} (Nhẹ cân)`, tone: 'warning' };
  if (bmi >= 25) return { text: `BMI: ${rounded} (Thừa cân)`, tone: 'danger' };
  return { text: `BMI: ${rounded} (Bình thường)`, tone: 'success' };
}

/* ============================================================
   DOCTOR WORKSPACE
   ============================================================ */

export function renderDoctorDashboard(state) {
  const queueData = state.doctor.queueData || {};
  const queue = queueData.queue || [];
  const docInfo = queueData.doctor || state.currentUser?.doctor || {};
  const selectedDate = state.doctor.queueDate || getClinicToday();

  const waiting = queue.filter(q => q.examinationStatus === 'WAITING' || q.status === 'CHECKED_IN');
  const inProgress = queue.filter(
    q => q.examinationStatus === 'IN_PROGRESS' || q.status === 'IN_PROGRESS',
  );
  const completed = queue.filter(
    q => q.examinationStatus === 'COMPLETED' || q.status === 'COMPLETED',
  );

  const actions =
    actionButton('Lịch trực & Khung giờ', 'navigate', {
      iconName: 'calendar-clock',
      variant: 'secondary',
      data: { view: 'doctor-schedules', role: 'doctor' },
    }) +
    actionButton('Gọi bệnh nhân tiếp theo', 'doctor-call-next', {
      iconName: 'megaphone',
      disabled: waiting.length === 0 && inProgress.length === 0,
    });

  return /* HTML */ `${pageHeader(
    `${docInfo.roomNumber || 'Phòng khám'} / ${docInfo.specialty || 'Chuyên khoa'}`,
    docInfo.fullName || state.currentUser?.fullName || 'Bác sĩ khám bệnh',
    `Ngày khám: ${formatDate(selectedDate)} · Danh sách bệnh nhân chờ khám hôm nay.`,
    actions,
  )}
    <div class="stats-grid">
      ${stat('Đang chờ khám', String(waiting.length), 'users', 'blue')}
      ${stat('Đang khám', String(inProgress.length), 'stethoscope', 'amber')}
      ${stat('Đã hoàn tất', String(completed.length), 'clipboard-check', 'green')}
      ${stat('Tổng ca trong ngày', String(queue.length), 'calendar-days', 'rose')}
    </div>

    <div class="filter-bar">
      <div class="field filter-field-compact">
        <label for="doctorQueueDate">Ngày khám</label>
        <input
          type="date"
          id="doctorQueueDate"
          class="form-input"
          value="${escapeHtml(selectedDate)}"
          data-change-action="doctor-queue-date"
        />
      </div>
      <div class="filter-actions">
        ${actionButton('Làm mới hàng đợi', 'refresh-doctor-queue', {
          iconName: 'refresh-cw',
          variant: 'secondary',
        })}
      </div>
    </div>

    ${
      queueData.currentInProgress
        ? `<div class="alert alert-info">
            ${icon('stethoscope')}
            <div>
              <strong>Ca đang khám dở:</strong> ${escapeHtml(queueData.currentInProgress.patient?.fullName || 'Bệnh nhân')}
              (Mã ${escapeHtml(queueData.currentInProgress.bookingCode || '')})
            </div>
            ${actionButton('Tiếp tục khám', 'open-examination', {
              iconName: 'arrow-right',
              variant: 'primary small',
              data: { id: queueData.currentInProgress.id, kind: 'appointment' },
            })}
          </div>`
        : ''
    }

    <section class="surface" aria-labelledby="clinicalQueueHeading">
      <div class="section-heading">
        <div>
          <h2 id="clinicalQueueHeading">Hàng đợi khám bệnh</h2>
          <p class="muted">Chọn bệnh nhân để mở phiếu khám, chỉ định xét nghiệm và kê đơn thuốc.</p>
        </div>
        ${badge(`${queue.length} ca khám`, 'info')}
      </div>
      ${
        state.loading.doctorQueue && queue.length === 0
          ? `<p class="muted">Đang tải hàng đợi khám...</p>`
          : queue.length
            ? table(
                ['Số thứ tự', 'Bệnh nhân', 'Giờ hẹn & Mã phiếu', 'Lý do khám', 'Trạng thái', 'Thao tác'],
                queue
                  .map((item, idx) => {
                    const p = item.patient || {};
                    const examId = item.examinationId || item.appointmentId;
                    const kind = item.examinationId ? 'exam' : 'appointment';
                    const isDone = item.examinationStatus === 'COMPLETED' || item.status === 'COMPLETED';
                    return `<tr>
                      <td><strong>#${escapeHtml(String(item.priorityNumber || idx + 1).padStart(2, '0'))}</strong></td>
                      <td>
                        <strong>${escapeHtml(p.fullName || 'Bệnh nhân')}</strong>
                        <small>${escapeHtml(p.patientCode || '')}${p.phone ? ` · ${escapeHtml(p.phone)}` : ''}</small>
                      </td>
                      <td>
                        <strong>${escapeHtml(formatTime(item.appointmentTime))}</strong>
                        <small>${escapeHtml(item.bookingCode || '')}</small>
                      </td>
                      <td>${escapeHtml(item.chiefComplaint || 'Khám chuyên khoa')}</td>
                      <td>${statusBadge(item.examinationStatus || item.status)}</td>
                      <td>
                        <div class="actions">
                          ${actionButton(isDone ? 'Xem bệnh án' : 'Mở phiếu khám', 'open-examination', {
                            iconName: 'clipboard-list',
                            variant: isDone ? 'ghost small' : 'primary small',
                            data: { id: examId, kind },
                          })}
                        </div>
                      </td>
                    </tr>`;
                  })
                  .join(''),
              )
            : emptyState('users', 'Chưa có bệnh nhân trong hàng đợi', 'Chưa có bệnh nhân được tiếp nhận vào ngày đã chọn.')
      }
    </section>`;
}

export function renderDoctorSchedules(state) {
  const schedules = state.doctor.schedules || [];
  const docInfo = state.doctor.profile || state.currentUser?.doctor || {};
  const today = getClinicToday();
  const filterDate = state.doctor.scheduleDate || today;
  const filtered = filterDate ? schedules.filter(s => String(s.workDate).slice(0, 10) === filterDate) : schedules;

  return /* HTML */ `${pageHeader(
    'LỊCH TRỰC BÁC SĨ',
    'Quản lý ca trực & khung giờ khám',
    `${docInfo.fullName || state.currentUser?.fullName || 'Bác sĩ'} · ${docInfo.specialty || ''}`,
    actionButton('Quay lại hàng đợi', 'navigate', {
      iconName: 'arrow-left',
      variant: 'secondary',
      data: { view: 'doctor-dashboard', role: 'doctor' },
    }),
  )}
    <section class="card-surface">
      <div class="section-heading">
        <div>
          <h2>Mở ca làm việc mới</h2>
          <p class="muted">Hệ thống tự chia các khung giờ liên tiếp để bệnh nhân chọn đặt lịch ngay.</p>
        </div>
      </div>
      <form class="stack" data-submit-action="doctor-bulk-schedule">
        <div class="form-grid">
          <div class="field">
            <label for="docSchedDate">Ngày làm việc</label>
            <input id="docSchedDate" name="workDate" type="date" class="form-input" min="${today}" value="${escapeHtml(filterDate)}" required />
          </div>
          <div class="field">
            <label for="docSchedRoom">Phòng khám</label>
            <input id="docSchedRoom" name="roomNumber" class="form-input" maxlength="50" value="${escapeHtml(docInfo.roomNumber || 'Phòng 201')}" placeholder="VD: Phòng 201" />
          </div>
          <div class="field">
            <label for="docSchedStart">Giờ bắt đầu ca</label>
            <input id="docSchedStart" name="shiftStartTime" type="time" class="form-input" value="07:30" required />
          </div>
          <div class="field">
            <label for="docSchedEnd">Giờ kết thúc ca</label>
            <input id="docSchedEnd" name="shiftEndTime" type="time" class="form-input" value="11:30" required />
          </div>
          <div class="field">
            <label for="docSchedDuration">Thời lượng mỗi khung giờ</label>
            <select id="docSchedDuration" name="slotDurationMinutes" class="form-input">
              ${[15, 20, 30, 45, 60]
                .map(m => `<option value="${m}" ${m === 30 ? 'selected' : ''}>${m} phút / lượt</option>`)
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="docSchedMax">Số bệnh nhân tối đa mỗi khung giờ</label>
            <input id="docSchedMax" name="maxPatientsPerSlot" type="number" min="1" max="30" class="form-input" value="3" required />
          </div>
        </div>
        <div class="actions">
          <button type="submit" class="btn btn-primary">${icon('calendar-plus')}<span>Tạo ca trực &amp; chia khung giờ</span></button>
        </div>
      </form>
    </section>

    <section class="surface">
      <div class="section-heading wrap">
        <div>
          <h2>Danh sách khung giờ đã mở</h2>
          <p class="muted">Chỉ xóa được các khung giờ chưa có bệnh nhân đặt.</p>
        </div>
        <div class="row wrap">
          <input
            type="date"
            aria-label="Lọc lịch trực theo ngày"
            class="form-input"
            style="width:auto;"
            value="${escapeHtml(filterDate)}"
            data-change-action="doctor-schedule-filter-date"
          />
          ${actionButton('Làm mới', 'refresh-doctor-schedules', { iconName: 'refresh-cw', variant: 'secondary' })}
        </div>
      </div>
      ${
        state.loading.doctorSchedules && schedules.length === 0
          ? `<p class="muted">Đang tải lịch trực...</p>`
          : filtered.length
            ? `<div class="schedule-slot-grid">
                ${filtered
                  .map(slot => {
                    const booked = Number(slot.bookedPatients || 0);
                    const max = Number(slot.maxPatients || 1);
                    const canDelete = booked === 0;
                    return `<article class="slot-chip">
                      <div class="slot-chip-header">
                        <strong>${escapeHtml(formatTime(slot.startTime))} – ${escapeHtml(formatTime(slot.endTime))}</strong>
                        ${badge(`${booked}/${max} chỗ`, booked >= max ? 'warning' : 'success')}
                      </div>
                      <p class="muted small">${escapeHtml(formatDate(slot.workDate))} · ${escapeHtml(slot.roomNumber || 'Phòng khám')}</p>
                      ${
                        canDelete
                          ? actionButton('Xóa khung giờ', 'delete-doctor-schedule', {
                              iconName: 'trash-2',
                              variant: 'danger-ghost small',
                              data: { id: slot.id },
                            })
                          : `<span class="small muted">Đã có lịch đặt</span>`
                      }
                    </article>`;
                  })
                  .join('')}
              </div>`
            : emptyState('calendar-x', 'Chưa có ca trực trong ngày này', 'Dùng biểu mẫu phía trên để mở ca làm việc mới.')
      }
    </section>`;
}

export function renderDoctorExamination(state) {
  const exam = state.doctor.activeExam;
  if (state.loading.doctorExam && !exam) {
    return `${pageHeader('KHÁM BỆNH', 'Phiếu khám bệnh', 'Đang tải hồ sơ ca khám...')}
      <p class="muted">Đang kết nối dữ liệu bệnh án từ máy chủ...</p>`;
  }

  if (!exam) {
    return /* HTML */ `${pageHeader(
      'KHÁM BỆNH',
      'Phiếu khám bệnh',
      'Chọn một bệnh nhân từ hàng đợi để bắt đầu thăm khám.',
      actionButton('Về hàng đợi khám', 'navigate', {
        iconName: 'arrow-left',
        variant: 'secondary',
        data: { view: 'doctor-dashboard', role: 'doctor' },
      }),
    )}
      ${emptyState(
        'clipboard-list',
        'Chưa chọn bệnh nhân',
        'Bấm nút bên dưới để chọn bệnh nhân đang chờ khám.',
        actionButton('Mở hàng đợi khám', 'navigate', {
          iconName: 'users-round',
          variant: 'primary',
          data: { view: 'doctor-dashboard', role: 'doctor' },
        }),
      )}`;
  }

  const patient = exam.patient || exam.appointment?.patient || {};
  const appointment = exam.appointment || {};
  const clsOrders = state.doctor.clsOrders || exam.serviceOrders || [];
  const clsResults = state.doctor.clsResults || [];
  const prescription = state.doctor.prescription || exam.prescription || null;
  const icdCatalog = state.doctor.icd10 || [];

  const isLocked = Boolean(exam.isLocked || exam.status === 'COMPLETED');
  const doctorFee = Number(exam.doctor?.consultationFee || 200000);
  const totalCls = clsOrders
    .filter(o => o.status !== 'CANCELLED')
    .reduce((sum, item) => sum + Number(item.fee || 0), 0);
  const presDetails = prescription?.details || [];
  const totalMeds = presDetails.reduce(
    (sum, item) => sum + Number(item.totalPrice || Number(item.unitPrice || 0) * Number(item.quantity || 0)),
    0,
  );

  const bmiInfo = computeBmiDisplay(exam.height, exam.weight);

  const actions =
    actionButton('Hàng đợi', 'navigate', {
      iconName: 'arrow-left',
      variant: 'ghost',
      data: { view: 'doctor-dashboard', role: 'doctor' },
    }) +
    (exam.status === 'WAITING' && !isLocked
      ? actionButton('Bắt đầu khám', 'start-examination', {
          iconName: 'play',
          variant: 'primary',
          id: 'btnStartExam',
          data: { id: exam.id },
        })
      : !isLocked
        ? actionButton('Lưu nháp ngay', 'manual-save-draft', {
            iconName: 'save',
            variant: 'secondary',
            data: { id: exam.id },
          })
        : '');

  return /* HTML */ `<div data-exam-patient="${escapeHtml(exam.id)}">
    ${pageHeader(
      'KHÁM BỆNH / HỒ SƠ ĐIỆN TỬ',
      `Phiếu khám: ${patient.fullName || 'Bệnh nhân'}`,
      `${appointment.bookingCode || ''} · ${exam.doctor?.specialty || ''} · ${exam.doctor?.roomNumber || appointment.schedule?.roomNumber || ''}`,
      actions,
    )}

    ${
      isLocked
        ? `<div class="clinical-readonly-banner" role="status">
            ${icon('lock-keyhole')}
            <div>
              <strong>Hồ sơ bệnh án đã hoàn tất và khóa chỉnh sửa.</strong>
              <div class="small">Dữ liệu lâm sàng, chỉ định CLS và đơn thuốc đã chuyển sang Thu ngân &amp; Nhà thuốc.</div>
            </div>
          </div>`
        : ''
    }

    <div class="section-heading wrap">
      <div class="row wrap">
        <strong>Mã hồ sơ: ${escapeHtml(exam.id.slice(0, 8).toUpperCase())}</strong>
        ${statusBadge(isLocked ? 'LOCKED' : exam.status)}
      </div>
      <span id="autoSaveIndicator" class="row muted small" role="status" aria-live="polite">
        ${icon('save')}<span id="autoSaveText">${escapeHtml(state.doctor.autoSaveText || 'Tự động lưu nháp: Sẵn sàng')}</span>
      </span>
    </div>

    <section class="surface" aria-labelledby="clinicalPatientHeading">
      <div class="section-heading wrap">
        <div class="row wrap">
          <span class="avatar" aria-hidden="true">${escapeHtml(initialsOf(patient.fullName))}</span>
          <div>
            <h2 id="clinicalPatientHeading">${escapeHtml(patient.fullName || 'Bệnh nhân')}</h2>
            <p class="muted small">
              Mã BN: ${escapeHtml(patient.patientCode || 'N/A')} ·
              NS: ${escapeHtml(formatDate(patient.dateOfBirth))} ·
              ${escapeHtml(genderLabel(patient.gender))} ·
              SĐT: ${escapeHtml(patient.phone || 'N/A')}
            </p>
          </div>
        </div>
        ${appointment.priorityNumber ? badge(`STT #${String(appointment.priorityNumber).padStart(2, '0')}`, 'info') : ''}
      </div>
      <div class="row wrap">
        <span class="badge badge-${patient.allergies ? 'danger' : 'success'}">
          Dị ứng: ${escapeHtml(patient.allergies || 'Không ghi nhận')}
        </span>
        <span class="badge badge-info">
          Bệnh mãn tính: ${escapeHtml(patient.chronicDiseases || 'Không ghi nhận')}
        </span>
        <span class="badge badge-neutral">
          Tiền sử: ${escapeHtml(patient.medicalHistory || 'Chưa có')}
        </span>
      </div>
    </section>

    <div class="clinical-layout">
      <div class="stack">
        <section class="clinical-section" aria-labelledby="clinicalVitalsHeading">
          <div class="section-heading wrap">
            <h2 id="clinicalVitalsHeading">Sinh hiệu &amp; thể trạng</h2>
            <span class="badge badge-${bmiInfo.tone}" id="bmiBadge" role="status">${escapeHtml(bmiInfo.text)}</span>
          </div>
          <div class="vitals-grid">
            ${renderExamInput({ id: 'vitalPulse', label: 'Mạch', type: 'number', unit: 'lần/phút', value: exam.heartRate ?? '', placeholder: '80', examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'vitalBP', label: 'Huyết áp', type: 'text', unit: 'mmHg', value: exam.bloodPressure ?? '', placeholder: '120/80', examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'vitalTemp', label: 'Thân nhiệt', type: 'number', step: '0.1', unit: '°C', value: exam.temperature ?? '', placeholder: '36.8', examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'vitalHeight', label: 'Chiều cao', type: 'number', step: '0.1', unit: 'cm', value: exam.height ?? '', placeholder: '170', examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'vitalWeight', label: 'Cân nặng', type: 'number', step: '0.1', unit: 'kg', value: exam.weight ?? '', placeholder: '65', examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'vitalSpo2', label: 'SpO2', type: 'number', unit: '%', value: exam.spo2 ?? '', placeholder: '98', examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'vitalRespRate', label: 'Nhịp thở', type: 'number', unit: 'lần/phút', value: exam.respiratoryRate ?? '', placeholder: '18', examId: exam.id, locked: isLocked })}
          </div>
        </section>

        <section class="clinical-section" aria-labelledby="clinicalFindingsHeading">
          <div class="section-heading">
            <h2 id="clinicalFindingsHeading">Khám lâm sàng &amp; chẩn đoán</h2>
          </div>
          <div class="stack">
            ${renderExamInput({ id: 'examReason', label: 'Lý do đến khám', type: 'textarea', value: exam.chiefComplaintDetail || appointment.chiefComplaint || '', examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'examHistory', label: 'Bệnh sử hiện tại & diễn tiến', type: 'textarea', value: exam.medicalHistory || '', placeholder: 'Nhập diễn tiến bệnh sử...', examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'examSymptoms', label: 'Ghi chú thăm khám lâm sàng', type: 'textarea', value: exam.clinicalNotes || '', placeholder: 'Khám tim phổi, bụng, triệu chứng cơ năng/thực thể...', examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'examPrelimDiagnosis', label: 'Chẩn đoán sơ bộ', type: 'textarea', value: exam.preliminaryDiagnosis || '', placeholder: 'Chẩn đoán sơ bộ ban đầu...', examId: exam.id, locked: isLocked })}
            <div class="form-grid">
              ${renderExamInput({ id: 'examDiagnosis', label: 'Chẩn đoán xác định (bắt buộc khi chốt ca)', type: 'textarea', value: exam.diagnosis || '', placeholder: 'Nhập chẩn đoán xác định (ít nhất 3 ký tự)...', examId: exam.id, locked: isLocked })}
              <div class="stack" style="gap:10px;">
                <div class="field" style="margin-bottom:0;">
                  <label for="examIcd10">Mã ICD-10</label>
                  <input
                    id="examIcd10"
                    list="icd10Datalist"
                    class="form-input"
                    value="${escapeHtml(exam.icd10Code || '')}"
                    placeholder="VD: K29, J00, I10..."
                    data-input-action="exam-auto-save"
                    data-id="${escapeHtml(exam.id)}"
                    ${isLocked ? 'disabled' : ''}
                  />
                  <datalist id="icd10Datalist">
                    ${icdCatalog
                      .map(item => `<option value="${escapeHtml(item.code)}">${escapeHtml(item.code)} - ${escapeHtml(item.name)}</option>`)
                      .join('')}
                  </datalist>
                </div>
                <div class="field" style="margin-bottom:0;">
                  <label for="examIcd10Desc">Mô tả ICD-10</label>
                  <input
                    id="examIcd10Desc"
                    class="form-input"
                    value="${escapeHtml(exam.icd10Description || '')}"
                    placeholder="Tên bệnh theo ICD-10"
                    data-input-action="exam-auto-save"
                    data-id="${escapeHtml(exam.id)}"
                    ${isLocked ? 'disabled' : ''}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="clinical-section" aria-labelledby="clinicalFollowUpHeading">
          <div class="section-heading">
            <h2 id="clinicalFollowUpHeading">Phác đồ điều trị &amp; hẹn tái khám</h2>
          </div>
          <div class="stack">
            ${renderExamInput({ id: 'examTreatmentPlan', label: 'Hướng xử trí / Điều trị', type: 'textarea', value: exam.treatmentPlan || '', placeholder: 'Hướng dẫn dùng thuốc, nghỉ ngơi, theo dõi...', examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'examFollowUp', label: 'Hẹn ngày tái khám', type: 'date', value: (exam.followUpDate || '').slice(0, 10), examId: exam.id, locked: isLocked })}
            ${renderExamInput({ id: 'examFollowUpNotes', label: 'Lời dặn tái khám', type: 'textarea', value: exam.followUpNotes || '', placeholder: 'Dấu hiệu cần tái khám sớm, chế độ ăn uống...', examId: exam.id, locked: isLocked })}
          </div>
        </section>
      </div>

      <div class="stack">
        <section class="clinical-section" aria-labelledby="clinicalOrdersHeading">
          <div class="section-heading wrap">
            <h2 id="clinicalOrdersHeading">Cận lâm sàng &amp; kết quả</h2>
            <div class="actions">
              ${actionButton('Làm mới KQ', 'refresh-exam-cls', {
                iconName: 'refresh-cw',
                variant: 'ghost small',
                data: { id: exam.id },
              })}
              ${actionButton('Thêm chỉ định', 'open-add-cls', {
                iconName: 'plus',
                variant: 'secondary small',
                disabled: isLocked,
                data: { id: exam.id },
              })}
            </div>
          </div>

          ${
            clsOrders.length
              ? `<div class="stack">
                  ${clsOrders
                    .map(order => {
                      const detailed = clsResults.find(r => r.id === order.id) || order;
                      const indicators = detailed.indicators || order.indicators || [];
                      const hasAbnormal = Boolean(detailed.hasAbnormal) || indicators.some(i => i.isAbnormal);
                      return `<article class="order-item stack">
                        <div class="section-heading wrap">
                          <div>
                            <h3>${escapeHtml(order.serviceName || order.service?.name || 'Dịch vụ CLS')}</h3>
                            <p class="muted small">
                              ${escapeHtml(serviceTypeLabel(order.serviceType))} · ${escapeHtml(order.serviceCode || '')}
                              ${order.orderNumber ? ` · ${escapeHtml(order.orderNumber)}` : ''}
                            </p>
                          </div>
                          <div class="row wrap">
                            ${statusBadge(order.status)}
                            ${
                              order.status === 'ORDERED' && !isLocked
                                ? actionButton('Hủy', 'cancel-cls-order', {
                                    iconName: 'trash-2',
                                    variant: 'danger-ghost small',
                                    data: { id: order.id, examId: exam.id },
                                  })
                                : ''
                            }
                          </div>
                        </div>
                        <div class="summary-line">
                          <span>Chi phí</span>
                          <strong>${escapeHtml(money(order.fee || 0))}</strong>
                        </div>
                        ${
                          order.status === 'COMPLETED'
                            ? `<div class="stack">
                                ${
                                  hasAbnormal
                                    ? `<div class="alert alert-danger" role="note">${icon('triangle-alert')}<span>Cảnh báo: Có chỉ số bất thường cần lưu ý!</span></div>`
                                    : ''
                                }
                                ${detailed.conclusion ? `<p><strong>Kết luận:</strong> ${escapeHtml(detailed.conclusion)}</p>` : ''}
                                ${(detailed.resultSummary || order.result) ? `<p class="small"><strong>Mô tả:</strong> ${escapeHtml(detailed.resultSummary || order.result)}</p>` : ''}
                                ${
                                  indicators.length
                                    ? table(
                                        ['Chỉ số', 'Kết quả', 'Đơn vị', 'Tham chiếu', 'Đánh giá'],
                                        indicators
                                          .map(
                                            ind => `<tr class="${ind.isAbnormal ? 'abnormal-row' : ''}">
                                              <th scope="row">${escapeHtml(ind.name)}</th>
                                              <td><strong>${escapeHtml(ind.value)}</strong></td>
                                              <td>${escapeHtml(ind.unit || '-')}</td>
                                              <td>${escapeHtml(ind.normalRange || '-')}</td>
                                              <td>${badge(ind.isAbnormal ? 'Bất thường' : 'Bình thường', ind.isAbnormal ? 'danger' : 'success')}</td>
                                            </tr>`,
                                          )
                                          .join(''),
                                      )
                                    : ''
                                }
                                ${
                                  detailed.resultFileUrl && safeHref(detailed.resultFileUrl) !== '#'
                                    ? `<a class="btn btn-ghost small" href="${safeHref(detailed.resultFileUrl)}" target="_blank" rel="noopener noreferrer">${icon('external-link')}<span>Xem tệp kết quả</span></a>`
                                    : ''
                                }
                              </div>`
                            : ''
                        }
                      </article>`;
                    })
                    .join('')}
                </div>`
              : emptyState('microscope', 'Chưa có chỉ định CLS', 'Bấm Thêm chỉ định nếu cần xét nghiệm hoặc chẩn đoán hình ảnh.')
          }
          <div class="summary-line" style="margin-top:12px;">
            <span>Tổng chi phí cận lâm sàng</span>
            <strong>${escapeHtml(money(totalCls))}</strong>
          </div>
        </section>

        <section class="clinical-section" aria-labelledby="clinicalPrescriptionHeading">
          <div class="section-heading wrap">
            <div>
              <h2 id="clinicalPrescriptionHeading">Đơn thuốc điện tử</h2>
              ${prescription?.prescriptionCode ? `<p class="muted small">Mã đơn: ${escapeHtml(prescription.prescriptionCode)}</p>` : ''}
            </div>
            ${
              isLocked
                ? badge('Hồ sơ đã khóa', 'neutral')
                : actionButton('Thêm thuốc vào đơn', 'open-add-medicine', {
                    iconName: 'plus',
                    variant: 'secondary small',
                    data: { id: exam.id },
                  })
            }
          </div>
          ${
            presDetails.length
              ? `<div class="stack">
                  ${presDetails
                    .map(
                      (item, idx) => `<article class="order-item stack">
                        <div class="section-heading wrap">
                          <div>
                            <h3>${idx + 1}. ${escapeHtml(item.medicineName)}</h3>
                            ${item.activeIngredient ? `<p class="muted small">Hoạt chất: ${escapeHtml(item.activeIngredient)}</p>` : ''}
                          </div>
                          <div class="row wrap">
                            ${badge(`${item.quantity} ${item.unit || 'viên'}`, 'info')}
                            ${
                              !isLocked && presDetails.length > 1
                                ? actionButton('Xóa', 'doctor-remove-medicine', {
                                    iconName: 'trash-2',
                                    variant: 'danger-ghost small',
                                    data: { id: item.id || String(idx), index: String(idx), examId: exam.id },
                                  })
                                : ''
                            }
                          </div>
                        </div>
                        <div class="summary-line">
                          <span>Liều: Sáng ${item.morningDose ?? 0} · Trưa ${item.noonDose ?? 0} · Chiều ${item.afternoonDose ?? 0} · Tối ${item.eveningDose ?? 0}</span>
                          <strong>${escapeHtml(money(item.totalPrice || Number(item.unitPrice || 0) * Number(item.quantity || 0)))}</strong>
                        </div>
                        <p class="small"><strong>Cách dùng (${escapeHtml(item.routeOfAdministration || 'Uống')}):</strong> ${escapeHtml(item.usageInstructions || '')}</p>
                      </article>`,
                    )
                    .join('')}
                  ${
                    !isLocked && presDetails.length === 1
                      ? `<p class="muted small">Đơn thuốc cần giữ tối thiểu 1 loại thuốc (có thể thêm thuốc khác trước khi xóa thuốc cũ).</p>`
                      : ''
                  }
                </div>`
              : emptyState('pill', 'Chưa kê đơn thuốc', 'Bấm Thêm thuốc vào đơn để kê đơn 4 buổi cho bệnh nhân.')
          }
          <div class="summary-line" style="margin-top:12px;">
            <span>Tổng tiền thuốc</span>
            <strong>${escapeHtml(money(totalMeds))}</strong>
          </div>
        </section>
      </div>
    </div>

    <section class="surface" aria-labelledby="clinicalCompletionHeading">
      <div class="section-heading"><h2 id="clinicalCompletionHeading">Chi phí dự kiến &amp; Hoàn tất ca khám</h2></div>
      <dl class="summary-list">
        ${summaryLine('Phí khám chuyên khoa', money(doctorFee))}
        ${summaryLine('Cận lâm sàng', money(totalCls))}
        ${summaryLine('Thuốc theo đơn', money(totalMeds))}
        <div class="summary-line total">
          <dt><strong>Tổng viện phí tạm tính</strong></dt>
          <dd><strong>${escapeHtml(money(doctorFee + totalCls + totalMeds))}</strong></dd>
        </div>
      </dl>
      ${
        !isLocked
          ? `<div class="actions" style="margin-top:16px;">
              ${actionButton('Hoàn tất khám & Khóa bệnh án', 'complete-and-lock-exam', {
                iconName: 'clipboard-check',
                variant: 'primary large',
                data: { id: exam.id },
              })}
            </div>`
          : ''
      }
    </section>
  </div>`;
}

function renderExamInput({ id, label, type = 'text', value = '', placeholder = '', unit = '', step = '', examId, locked }) {
  const attrs = [
    `id="${escapeHtml(id)}"`,
    'class="form-input"',
    `data-input-action="exam-auto-save"`,
    `data-id="${escapeHtml(examId)}"`,
    step ? `step="${escapeHtml(step)}"` : '',
    placeholder ? `placeholder="${escapeHtml(placeholder)}"` : '',
    locked ? 'disabled' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return /* HTML */ `<div class="field">
    <label for="${escapeHtml(id)}">${escapeHtml(label)}</label>
    ${
      type === 'textarea'
        ? `<textarea ${attrs} rows="2">${escapeHtml(value)}</textarea>`
        : `<input ${attrs} type="${escapeHtml(type)}" value="${escapeHtml(value)}" />`
    }
    ${unit ? `<span class="muted small">${escapeHtml(unit)}</span>` : ''}
  </div>`;
}

/* ============================================================
   TECHNICIAN WORKSPACE (CLS)
   ============================================================ */

export function renderTechnicianDashboard(state) {
  const tech = state.technician;
  const items = tech.items || [];
  const pagination = tech.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 };
  const filters = tech.filters;

  return /* HTML */ `${pageHeader(
    'CẬN LÂM SÀNG',
    'Hàng đợi xét nghiệm & cận lâm sàng',
    'Tiếp nhận phiếu đã thu tiền và nhập kết quả chi tiết kèm chỉ số tham chiếu.',
    actionButton('Làm mới hàng đợi', 'refresh-tech-queue', {
      iconName: 'refresh-cw',
      variant: 'secondary',
    }),
  )}
    <div class="stats-grid">
      ${stat('Tổng phiếu', String(items.length), 'microscope')}
      ${stat('Chờ thực hiện', String(items.filter(i => i.status === 'PAID').length), 'clock-3', 'amber')}
      ${stat('Đang thực hiện', String(items.filter(i => i.status === 'IN_PROGRESS').length), 'activity', 'blue')}
      ${stat('Đã hoàn tất', String(items.filter(i => i.status === 'COMPLETED').length), 'clipboard-check', 'green')}
    </div>

    <div class="filter-bar">
      <div class="field">
        <label for="techSearch">Tìm bệnh nhân hoặc mã phiếu</label>
        <input
          id="techSearch"
          class="form-input"
          placeholder="Tên, mã BN hoặc mã phiếu..."
          value="${escapeHtml(filters.search)}"
          data-change-action="tech-filter-change"
          data-filter="search"
        />
      </div>
      <div class="field">
        <label for="techServiceType">Loại dịch vụ</label>
        <select
          id="techServiceType"
          class="form-input"
          data-change-action="tech-filter-change"
          data-filter="serviceType"
        >
          <option value="">Tất cả loại dịch vụ</option>
          ${['LAB_TEST', 'IMAGING', 'ECG', 'ENDOSCOPY', 'OTHER']
            .map(
              t =>
                `<option value="${t}" ${filters.serviceType === t ? 'selected' : ''}>${escapeHtml(serviceTypeLabel(t))}</option>`,
            )
            .join('')}
        </select>
      </div>
      <div class="field">
        <label for="techStatus">Trạng thái</label>
        <select
          id="techStatus"
          class="form-input"
          data-change-action="tech-filter-change"
          data-filter="status"
        >
          <option value="" ${filters.status === '' ? 'selected' : ''}>Mặc định (Đang xử lý)</option>
          <option value="PAID" ${filters.status === 'PAID' ? 'selected' : ''}>Đã thu tiền</option>
          <option value="IN_PROGRESS" ${filters.status === 'IN_PROGRESS' ? 'selected' : ''}>Đang thực hiện</option>
          <option value="COMPLETED" ${filters.status === 'COMPLETED' ? 'selected' : ''}>Đã có kết quả</option>
          <option value="ORDERED" ${filters.status === 'ORDERED' ? 'selected' : ''}>Chờ thu tiền</option>
        </select>
      </div>
      <div class="field">
        <label for="techDate">Ngày chỉ định</label>
        <input
          id="techDate"
          type="date"
          class="form-input"
          value="${escapeHtml(filters.date)}"
          data-change-action="tech-filter-change"
          data-filter="date"
        />
      </div>
    </div>

    <section class="surface">
      ${
        state.loading.techQueue && items.length === 0
          ? `<p class="muted">Đang tải hàng đợi CLS...</p>`
          : items.length
            ? table(
                ['Mã phiếu / Dịch vụ', 'Bệnh nhân', 'Bác sĩ chỉ định', 'Trạng thái', 'Thao tác'],
                items
                  .map(o => {
                    const id = o.orderId || o.id;
                    const canStart = o.status === 'PAID';
                    const canEnterResult = o.status === 'PAID' || o.status === 'IN_PROGRESS';
                    return `<tr>
                      <td>
                        <strong>${escapeHtml(o.serviceName)}</strong>
                        <small>${escapeHtml(o.orderNumber || '')} · ${escapeHtml(serviceTypeLabel(o.serviceType))} · ${escapeHtml(o.department || '')}</small>
                      </td>
                      <td>
                        <strong>${escapeHtml(o.patient?.fullName || 'Bệnh nhân')}</strong>
                        <small>${escapeHtml(o.patient?.patientCode || '')}${o.patient?.age ? ` · ${o.patient.age} tuổi` : ''}</small>
                      </td>
                      <td>
                        ${escapeHtml(o.doctor?.fullName || 'Bác sĩ')}
                        <small>${escapeHtml(o.doctor?.roomNumber || '')}</small>
                      </td>
                      <td>${statusBadge(o.status)}</td>
                      <td>
                        <div class="actions">
                          ${
                            canStart
                              ? actionButton('Nhận thực hiện', 'tech-start-order', {
                                  iconName: 'play',
                                  variant: 'secondary small',
                                  data: { id },
                                })
                              : ''
                          }
                          ${
                            canEnterResult
                              ? actionButton('Nhập kết quả', 'tech-enter-result', {
                                  iconName: 'file-pen-line',
                                  variant: 'primary small',
                                  data: { id },
                                })
                              : o.status === 'ORDERED'
                                ? badge('Chờ Thu ngân thu tiền', 'warning')
                                : o.status === 'COMPLETED'
                                  ? actionButton('Xem kết quả', 'tech-view-result', {
                                      iconName: 'eye',
                                      variant: 'ghost small',
                                      data: { id },
                                    })
                                  : ''
                          }
                        </div>
                      </td>
                    </tr>`;
                  })
                  .join(''),
              )
            : emptyState('microscope', 'Chưa có phiếu cận lâm sàng', 'Các chỉ định xét nghiệm hoặc chẩn đoán hình ảnh chờ thực hiện sẽ hiển thị tại đây.')
      }
      ${paginationBar(pagination, 'page-tech-queue')}
    </section>`;
}
