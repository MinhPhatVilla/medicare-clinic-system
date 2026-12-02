/* Operational workspace views for RECEPTIONIST, CASHIER, PHARMACIST & ADMIN/MANAGER (100% real API state). */
import { getClinicToday } from './api.js';
import {
  actionButton,
  badge,
  doctorAvatar,
  emptyState,
  escapeHtml,
  formatDate,
  formatDateTime,
  formatTime,
  genderLabel,
  icon,
  iconButton,
  money,
  pageHeader,
  paginationBar,
  paymentMethodLabel,
  serviceTypeLabel,
  stat,
  statusBadge,
  summaryLine,
  table,
} from './ui.js';

/* ============================================================
   1. RECEPTIONIST WORKSPACE
   ============================================================ */

export function renderReceptionistDashboard(state) {
  const rec = state.receptionist;
  const items = rec.appointments || [];
  const pagination = rec.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 };
  const filters = rec.filters;

  const checkedInCount = items.filter(a => ['CHECKED_IN', 'IN_PROGRESS'].includes(a.status)).length;
  const waitingCheckIn = items.filter(a => ['PENDING', 'CONFIRMED'].includes(a.status)).length;
  const completedCount = items.filter(a => a.status === 'COMPLETED').length;

  const statusOptions = [
    ['PENDING', 'Chờ xác nhận'],
    ['CONFIRMED', 'Đã xác nhận'],
    ['CHECKED_IN', 'Đã tiếp nhận'],
    ['IN_PROGRESS', 'Đang khám'],
    ['COMPLETED', 'Đã hoàn tất'],
    ['CANCELLED', 'Đã hủy'],
    ['NO_SHOW', 'Vắng mặt'],
  ];

  return /* HTML */ `${pageHeader(
    'QUẦY TIẾP NHẬN',
    'Tiếp nhận bệnh nhân',
    `Ngày ${formatDate(filters.date || getClinicToday())} · Tra cứu lịch hẹn, cấp số thứ tự và tiếp nhận khách đến trực tiếp.`,
    actionButton('Tiếp nhận vãng lai', 'open-walk-in-modal', { iconName: 'user-round-plus' }),
  )}
    <div class="stats-grid">
      ${stat('Tổng lịch hẹn', String(pagination.total || items.length), 'calendar-days')}
      ${stat('Chờ tiếp nhận', String(waitingCheckIn), 'clock-3', 'amber')}
      ${stat('Đã tiếp nhận', String(checkedInCount), 'user-round-check', 'blue')}
      ${stat('Đã hoàn tất', String(completedCount), 'clipboard-check', 'green')}
    </div>

    <section class="surface check-in-section">
      <div>
        <h2>Tiếp nhận nhanh bằng mã hẹn</h2>
        <p class="muted">Nhập mã trên phiếu hẹn hoặc quét mã QR để cấp số thứ tự ngay.</p>
      </div>
      <form class="check-in-form" data-submit-action="quick-checkin">
        <label class="sr-only" for="quickCheckInInput">Mã lịch hẹn</label>
        <div class="input-icon">
          ${icon('qr-code')}
          <input
            id="quickCheckInInput"
            name="bookingCode"
            class="form-input"
            placeholder="Nhập mã phiếu hẹn (VD: PKB-...)"
            autocomplete="off"
            required
          />
        </div>
        <button class="btn btn-primary" type="submit">${icon('check')}<span>Tiếp nhận</span></button>
      </form>
    </section>

    <section class="surface">
      <div class="section-heading wrap">
        <h2>Danh sách lịch hẹn</h2>
        ${actionButton('Làm mới', 'refresh-receptionist-apts', {
          iconName: 'refresh-cw',
          variant: 'secondary small',
        })}
      </div>

      <div class="filter-bar">
        <div class="field">
          <label for="recSearchQuery">Tìm theo mã hẹn hoặc số điện thoại</label>
          <input
            id="recSearchQuery"
            class="form-input"
            placeholder="Nhập số điện thoại hoặc mã PKB..."
            value="${escapeHtml(filters.query)}"
            data-change-action="rec-filter-change"
            data-filter="query"
          />
        </div>
        <div class="field">
          <label for="recFilterDate">Ngày khám</label>
          <input
            id="recFilterDate"
            type="date"
            class="form-input"
            value="${escapeHtml(filters.date)}"
            data-change-action="rec-filter-change"
            data-filter="date"
          />
        </div>
        <div class="field">
          <label for="recFilterStatus">Trạng thái</label>
          <select
            id="recFilterStatus"
            class="form-input"
            data-change-action="rec-filter-change"
            data-filter="status"
          >
            <option value="">Tất cả trạng thái</option>
            ${statusOptions
              .map(
                ([code, label]) =>
                  `<option value="${code}" ${filters.status === code ? 'selected' : ''}>${escapeHtml(label)}</option>`,
              )
              .join('')}
          </select>
        </div>
      </div>

      ${
        state.loading.receptionistApts && items.length === 0
          ? `<p class="muted">Đang tải danh sách lịch hẹn...</p>`
          : items.length
            ? table(
                ['Bệnh nhân / Mã lịch hẹn', 'Lịch khám', 'Bác sĩ / Chuyên khoa', 'Trạng thái', 'Thao tác'],
                items
                  .map(a => {
                    const patientName = a.patient?.fullName || 'Bệnh nhân';
                    const phone = a.patient?.phone || '';
                    const doctorName = a.doctor?.fullName || a.doctor?.user?.fullName || 'Bác sĩ';
                    const specialty = a.doctor?.specialty || '';
                    const canCheckIn = ['PENDING', 'CONFIRMED'].includes(a.status);
                    return `<tr>
                      <td>
                        <strong>${escapeHtml(patientName)}</strong>
                        <small>${escapeHtml(a.bookingCode || '')}${phone ? ` · ${escapeHtml(phone)}` : ''}</small>
                      </td>
                      <td>
                        <strong>${escapeHtml(formatTime(a.appointmentTime))}</strong>
                        <small>${escapeHtml(formatDate(a.appointmentDate))}</small>
                      </td>
                      <td>
                        ${escapeHtml(doctorName)}
                        <small>${escapeHtml(specialty)}${a.schedule?.roomNumber ? ` · ${escapeHtml(a.schedule.roomNumber)}` : ''}</small>
                      </td>
                      <td>
                        ${statusBadge(a.status)}
                        ${a.priorityNumber ? `<small>STT #${String(a.priorityNumber).padStart(2, '0')}</small>` : ''}
                      </td>
                      <td>
                        <div class="actions">
                          ${
                            canCheckIn
                              ? actionButton('Tiếp nhận', 'checkin-appointment', {
                                  iconName: 'check',
                                  variant: 'primary small',
                                  data: { id: a.id },
                                })
                              : a.priorityNumber
                                ? badge(`STT #${String(a.priorityNumber).padStart(2, '0')}`, 'info')
                                : ''
                          }
                        </div>
                      </td>
                    </tr>`;
                  })
                  .join(''),
              )
            : emptyState('calendar-days', 'Chưa có lịch hẹn nào', 'Thử thay đổi bộ lọc ngày hoặc tiếp nhận bệnh nhân vãng lai.')
      }
      ${paginationBar(pagination, 'page-receptionist-apts')}
    </section>`;
}

export function renderReceptionistPatients(state) {
  const rec = state.receptionist;
  const items = rec.patients || [];
  const pagination = rec.patientsPagination || { page: 1, limit: 10, total: 0, totalPages: 1 };

  return /* HTML */ `${pageHeader(
    'QUẢN LÝ BỆNH NHÂN',
    'Hồ sơ bệnh nhân',
    'Tra cứu theo họ tên, số điện thoại, mã bệnh nhân, CCCD hoặc tạo hồ sơ mới.',
    actionButton('Thêm bệnh nhân mới', 'open-create-patient-modal', { iconName: 'user-plus' }),
  )}
    <div class="filter-bar">
      <div class="field">
        <label for="recPatientSearch">Tìm kiếm bệnh nhân</label>
        <input
          id="recPatientSearch"
          class="form-input"
          placeholder="Nhập họ tên, số điện thoại, mã BN- hoặc số CCCD..."
          value="${escapeHtml(rec.patientSearch)}"
          data-change-action="rec-patient-search"
        />
      </div>
      <div class="filter-actions">
        ${actionButton('Làm mới', 'refresh-receptionist-patients', {
          iconName: 'refresh-cw',
          variant: 'secondary',
        })}
      </div>
    </div>

    <section class="surface">
      ${
        state.loading.receptionistPatients && items.length === 0
          ? `<p class="muted">Đang tải hồ sơ bệnh nhân...</p>`
          : items.length
            ? table(
                ['Họ tên & Mã bệnh nhân', 'Điện thoại & Địa chỉ', 'Ngày sinh & Giới tính', 'CCCD & Bảo hiểm y tế', 'Thao tác'],
                items
                  .map(
                    p => `<tr>
                      <td>
                        <strong>${escapeHtml(p.fullName)}</strong>
                        <small>${escapeHtml(p.patientCode || '')}</small>
                      </td>
                      <td>
                        ${escapeHtml(p.phone || '')}
                        <small>${escapeHtml(p.address || 'Chưa cập nhật địa chỉ')}</small>
                      </td>
                      <td>
                        ${escapeHtml(formatDate(p.dateOfBirth))}
                        <small>${escapeHtml(genderLabel(p.gender))}${p.bloodType ? ` · Nhóm máu ${escapeHtml(p.bloodType)}` : ''}</small>
                      </td>
                      <td>
                        ${escapeHtml(p.idCardNumber || 'Chưa có CCCD')}
                        <small>${escapeHtml(p.insuranceNumber || 'Không có BHYT')}</small>
                      </td>
                      <td>
                        <div class="actions">
                          ${actionButton('Sửa hồ sơ', 'open-edit-patient-modal', {
                            iconName: 'pencil',
                            variant: 'secondary small',
                            data: { id: p.id },
                          })}
                        </div>
                      </td>
                    </tr>`,
                  )
                  .join(''),
              )
            : emptyState('users', 'Không tìm thấy hồ sơ bệnh nhân', 'Vui lòng thử từ khóa khác hoặc tạo bệnh nhân mới.')
      }
      ${paginationBar(pagination, 'page-receptionist-patients')}
    </section>`;
}

/* ============================================================
   2. CASHIER WORKSPACE
   ============================================================ */

const INVOICE_STATUS_OPTIONS = [
  ['PENDING', 'Chờ thanh toán'],
  ['PAID', 'Đã thanh toán'],
  ['PARTIALLY_PAID', 'Thanh toán một phần'],
  ['CANCELLED', 'Đã hủy'],
  ['REFUNDED', 'Đã hoàn tiền'],
];

function serviceOrderStatusLabel(status) {
  const map = {
    ORDERED: 'Chờ thu tiền',
    PAID: 'Đã thu tiền',
    IN_PROGRESS: 'Đang thực hiện',
    COMPLETED: 'Đã có kết quả',
    CANCELLED: 'Đã hủy',
  };
  return map[String(status || '').toUpperCase()] || String(status || '');
}

export function renderCashierDashboard(state) {
  const cash = state.cashier;
  const items = cash.invoices || [];
  const pagination = cash.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 };
  const filters = cash.filters;

  const pendingCount = items.filter(i => ['PENDING', 'PARTIALLY_PAID'].includes(i.status)).length;
  const paidCount = items.filter(i => i.status === 'PAID').length;
  const totalPageAmount = items
    .filter(i => i.status === 'PAID')
    .reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);

  return /* HTML */ `${pageHeader(
    'QUẦY THU NGÂN',
    'Quản lý hóa đơn & thanh toán',
    'Thu trước cận lâm sàng, áp bảo hiểm hoặc giảm trừ, thanh toán Tiền mặt · VietQR · Thẻ và in hóa đơn.',
    actionButton('Làm mới danh sách', 'refresh-cashier-invoices', {
      iconName: 'refresh-cw',
      variant: 'secondary',
    }),
  )}
    <div class="stats-grid">
      ${stat('Tổng hóa đơn', String(pagination.total || items.length), 'receipt-text')}
      ${stat('Chờ thanh toán', String(pendingCount), 'clock-3', 'amber')}
      ${stat('Đã thanh toán', String(paidCount), 'check-circle-2', 'green')}
      ${stat('Tổng tiền đã thu', money(totalPageAmount), 'wallet', 'blue')}
    </div>

    <div class="filter-bar">
      <div class="field">
        <label for="cashierKeyword">Tìm kiếm hóa đơn</label>
        <input
          id="cashierKeyword"
          class="form-input"
          placeholder="Nhập mã hóa đơn, tên bệnh nhân, số điện thoại..."
          value="${escapeHtml(filters.keyword)}"
          data-change-action="cashier-filter-change"
          data-filter="keyword"
        />
      </div>
      <div class="field">
        <label for="cashierStatus">Trạng thái hóa đơn</label>
        <select
          id="cashierStatus"
          class="form-input"
          data-change-action="cashier-filter-change"
          data-filter="status"
        >
          <option value="">Tất cả trạng thái</option>
          ${INVOICE_STATUS_OPTIONS.map(
            ([code, label]) =>
              `<option value="${code}" ${filters.status === code ? 'selected' : ''}>${escapeHtml(label)}</option>`,
          ).join('')}
        </select>
      </div>
    </div>

    <section class="surface">
      ${
        state.loading.cashierList && items.length === 0
          ? `<p class="muted">Đang tải danh sách hóa đơn...</p>`
          : items.length
            ? table(
                ['Số hóa đơn', 'Bệnh nhân', 'Bác sĩ & Mã hẹn', 'Tổng tiền & Thu trước', 'Trạng thái', 'Thao tác'],
                items
                  .map(inv => {
                    const patient = inv.patient || {};
                    const doc = inv.examination?.doctor || {};
                    const isPaid = inv.status === 'PAID';
                    return `<tr>
                      <td>
                        <strong>${escapeHtml(inv.invoiceNumber)}</strong>
                        <small>${escapeHtml(formatDateTime(inv.createdAt))}</small>
                      </td>
                      <td>
                        <strong>${escapeHtml(patient.fullName || 'Bệnh nhân')}</strong>
                        <small>${escapeHtml(patient.patientCode || '')}${patient.phone ? ` · ${escapeHtml(patient.phone)}` : ''}</small>
                      </td>
                      <td>
                        ${escapeHtml(doc.fullName || 'Khám chuyên khoa')}
                        <small>${escapeHtml(inv.appointment?.bookingCode || '')}</small>
                      </td>
                      <td class="numeric">
                        <strong>${escapeHtml(money(inv.totalAmount))}</strong>
                        <small>Đã thu trước: ${escapeHtml(money(inv.prepaidAmount || 0))}</small>
                      </td>
                      <td>
                        ${statusBadge(inv.status)}
                        ${inv.dischargedAt ? `<small>Đã xuất viện</small>` : ''}
                      </td>
                      <td>
                        <div class="actions">
                          ${actionButton(isPaid ? 'Chi tiết' : 'Thu tiền', 'open-cashier-invoice', {
                            iconName: isPaid ? 'eye' : 'wallet',
                            variant: isPaid ? 'secondary small' : 'primary small',
                            data: { id: inv.id },
                          })}
                          ${
                            isPaid
                              ? `${actionButton('PDF', 'download-invoice-pdf', {
                                  iconName: 'file-down',
                                  variant: 'secondary small',
                                  data: { id: inv.id, code: inv.invoiceNumber },
                                })}
                                ${actionButton('In nhiệt', 'open-thermal-preview', {
                                  iconName: 'printer',
                                  variant: 'ghost small',
                                  data: { id: inv.id, code: inv.invoiceNumber },
                                })}`
                              : ''
                          }
                        </div>
                      </td>
                    </tr>`;
                  })
                  .join(''),
              )
            : emptyState('receipt-text', 'Chưa có hóa đơn phù hợp', 'Các hóa đơn từ ca khám hoặc thu trước cận lâm sàng sẽ hiển thị tại đây.')
      }
      ${paginationBar(pagination, 'page-cashier-invoices')}
    </section>`;
}

export function renderCashierInvoice(state) {
  const detail = state.cashier.activeInvoiceDetail;
  if (state.loading.cashierDetail && !detail) {
    return `${pageHeader('THU NGÂN', 'Chi tiết hóa đơn', 'Đang tải bảng kê chi phí...')}<p class="muted">Đang tải dữ liệu...</p>`;
  }
  if (!detail?.invoice) {
    return `${pageHeader(
      'THU NGÂN',
      'Chi tiết hóa đơn',
      'Chọn một hóa đơn từ danh sách để thu tiền hoặc in chứng từ.',
      actionButton('Danh sách hóa đơn', 'navigate', {
        iconName: 'arrow-left',
        variant: 'secondary',
        data: { view: 'cashier-dashboard', role: 'cashier' },
      }),
    )}${emptyState(
      'receipt-text',
      'Chưa chọn hóa đơn',
      'Bấm nút bên dưới để chọn một hóa đơn cần xử lý.',
      actionButton('Mở danh sách hóa đơn', 'navigate', {
        iconName: 'receipt-text',
        variant: 'primary',
        data: { view: 'cashier-dashboard', role: 'cashier' },
      }),
    )}`;
  }

  const inv = detail.invoice;
  const breakdown = detail.breakdown || {};
  const summary = breakdown.summary || {};
  const serviceOrders = breakdown.serviceOrders || [];
  const prescription = breakdown.prescription || null;
  const consultation = breakdown.consultation || {};
  const patient = inv.patient || {};
  const examId = inv.examinationId || inv.examination?.id;

  const isPaid = inv.status === 'PAID';
  const totalAmount = Number(summary.totalAmount ?? inv.totalAmount ?? 0);
  const prepaidAmount = Number(summary.prepaidAmount ?? inv.prepaidAmount ?? 0);
  const remainingAmount = Math.max(0, Number(summary.collectedAmount ?? totalAmount - prepaidAmount));
  const unpaidOrders = serviceOrders.filter(o => o.status === 'ORDERED');
  const unpaidClsSum = unpaidOrders.reduce((s, o) => s + Number(o.fee || 0), 0);

  const method = state.cashier.paymentMethod || 'CASH';
  const cashReceived = Number(state.cashier.cashReceived ?? remainingAmount);
  const changeAmount = cashReceived - remainingAmount;

  const headerActions =
    actionButton('Danh sách hóa đơn', 'navigate', {
      iconName: 'arrow-left',
      variant: 'secondary',
      data: { view: 'cashier-dashboard', role: 'cashier' },
    }) +
    (isPaid
      ? `${actionButton('Tải hóa đơn PDF', 'download-invoice-pdf', {
          iconName: 'file-down',
          variant: 'primary',
          data: { id: inv.id, code: inv.invoiceNumber },
        })}
        ${actionButton('In nhiệt 42 cột', 'open-thermal-preview', {
          iconName: 'printer',
          variant: 'secondary',
          data: { id: inv.id, code: inv.invoiceNumber },
        })}
        ${
          !inv.dischargedAt
            ? actionButton('Xác nhận xuất viện', 'discharge-invoice', {
                iconName: 'door-open',
                variant: 'success',
                data: { id: inv.id },
              })
            : badge('Đã xác nhận xuất viện', 'success')
        }`
      : '');

  const rows = [
    {
      name: 'Công khám chuyên khoa',
      detail: `${consultation.doctorName || inv.examination?.doctor?.fullName || 'Bác sĩ'} · ${consultation.specialty || ''}`,
      qty: 1,
      unitPrice: Number(summary.consultationFee ?? consultation.fee ?? inv.consultationFee ?? 0),
      total: Number(summary.consultationFee ?? consultation.fee ?? inv.consultationFee ?? 0),
    },
    ...serviceOrders
      .filter(o => o.status !== 'CANCELLED')
      .map(o => ({
        name: o.serviceName,
        detail: `${serviceTypeLabel(o.serviceType)} · ${serviceOrderStatusLabel(o.status)}`,
        qty: 1,
        unitPrice: Number(o.fee || 0),
        total: Number(o.fee || 0),
      })),
    ...(prescription?.items || []).map(m => ({
      name: m.medicineName,
      detail: m.usageInstructions || `${m.dosage || ''}`,
      qty: Number(m.quantity || 1),
      unitPrice: Number(m.unitPrice || 0),
      total: Number(m.totalPrice ?? Number(m.unitPrice || 0) * Number(m.quantity || 1)),
    })),
  ];

  const qrContent = `ANTAM|${inv.invoiceNumber}|${remainingAmount}|${patient.patientCode || ''}`;

  return /* HTML */ `${pageHeader(
    'QUYẾT TOÁN HÓA ĐƠN',
    `Hóa đơn ${inv.invoiceNumber}`,
    `${patient.fullName || 'Bệnh nhân'} (${patient.patientCode || ''}) · Mã hẹn ${inv.appointment?.bookingCode || 'N/A'}`,
    headerActions,
  )}
    <div class="billing-layout">
      <div>
        <section class="surface">
          <div class="section-heading wrap">
            <h2>Thông tin bệnh nhân &amp; giao dịch</h2>
            ${statusBadge(inv.status)}
          </div>
          <dl class="summary-list">
            ${summaryLine('Bệnh nhân', `${patient.fullName || 'N/A'} (${patient.patientCode || ''})`)}
            ${summaryLine('Số điện thoại', patient.phone || 'N/A')}
            ${summaryLine('Bác sĩ khám', consultation.doctorName || inv.examination?.doctor?.fullName || 'N/A')}
            ${summaryLine('Trạng thái ca khám', inv.examination?.isLocked ? 'Đã hoàn tất & khóa' : inv.examination?.status || 'N/A')}
            ${inv.transactionCode ? summaryLine('Mã giao dịch', inv.transactionCode) : ''}
            ${inv.paymentMethod ? summaryLine('Phương thức', paymentMethodLabel(inv.paymentMethod)) : ''}
            ${inv.paidAt ? summaryLine('Thời điểm thanh toán', formatDateTime(inv.paidAt)) : ''}
            ${inv.dischargedAt ? summaryLine('Thời điểm xuất viện', formatDateTime(inv.dischargedAt)) : ''}
          </dl>
        </section>

        ${
          unpaidOrders.length > 0 && examId
            ? `<div class="alert alert-warning" style="justify-content:space-between;align-items:center;flex-wrap:wrap;">
                <div class="row">
                  ${icon('flask-conical')}
                  <span>Có <strong>${unpaidOrders.length}</strong> chỉ định CLS chờ thu trước (${escapeHtml(money(unpaidClsSum))}) để KTV thực hiện.</span>
                </div>
                ${actionButton(`Thu trước CLS (${money(unpaidClsSum)})`, 'cashier-pay-cls', {
                  iconName: 'credit-card',
                  variant: 'primary small',
                  data: { examId, invoiceId: inv.id },
                })}
              </div>`
            : ''
        }

        <section class="surface">
          <div class="section-heading">
            <h2>Bảng kê chi phí chi tiết</h2>
          </div>
          ${table(
            ['Khoản mục', 'SL', 'Đơn giá', 'Thành tiền'],
            rows
              .map(
                r => `<tr>
                  <td><strong>${escapeHtml(r.name)}</strong><small>${escapeHtml(r.detail)}</small></td>
                  <td>${escapeHtml(r.qty)}</td>
                  <td class="numeric">${escapeHtml(money(r.unitPrice))}</td>
                  <td class="numeric"><strong>${escapeHtml(money(r.total))}</strong></td>
                </tr>`,
              )
              .join(''),
          )}
          <dl class="summary-list billing-totals">
            ${summaryLine('Tiền khám chuyên khoa', money(summary.consultationFee ?? inv.consultationFee ?? 0))}
            ${summaryLine('Cận lâm sàng', money(summary.serviceFee ?? inv.serviceFee ?? 0))}
            ${summaryLine('Thuốc theo đơn', money(summary.medicineFee ?? inv.medicineFee ?? 0))}
            ${summaryLine('Bảo hiểm y tế chi trả', `-${money(summary.insuranceCovered ?? inv.insuranceCovered ?? 0)}`)}
            ${summaryLine('Giảm trừ / Ưu đãi', `-${money(summary.discountAmount ?? inv.discountAmount ?? 0)}`)}
            ${summaryLine('Đã thu trước cận lâm sàng', `-${money(prepaidAmount)}`)}
            <div class="summary-line total">
              <dt>${isPaid ? 'Tổng hóa đơn đã quyết toán' : 'Còn phải thu'}</dt>
              <dd>${escapeHtml(money(isPaid ? totalAmount : remainingAmount))}</dd>
            </div>
          </dl>
        </section>
      </div>

      <aside class="payment-panel no-print">
        ${
          !isPaid && examId
            ? `<form class="stack" style="margin-bottom:22px;padding-bottom:18px;border-bottom:1px solid var(--line);" data-submit-action="cashier-apply-discount" data-exam-id="${escapeHtml(examId)}" data-invoice-id="${escapeHtml(inv.id)}">
                <h3>Áp BHYT / Giảm giá</h3>
                <div class="field" style="margin-bottom:0;">
                  <label for="invInsuranceCovered">BHYT chi trả (VNĐ)</label>
                  <input id="invInsuranceCovered" name="insuranceCovered" type="number" min="0" step="1000" class="form-input" value="${Number(inv.insuranceCovered || 0)}" />
                </div>
                <div class="field" style="margin-bottom:0;">
                  <label for="invDiscountAmount">Giảm giá khác (VNĐ)</label>
                  <input id="invDiscountAmount" name="discountAmount" type="number" min="0" step="1000" class="form-input" value="${Number(inv.discountAmount || 0)}" />
                </div>
                <button type="submit" class="btn btn-secondary full-width">${icon('calculator')}<span>Cập nhật khấu trừ</span></button>
              </form>`
            : ''
        }

        <h2>${isPaid ? 'Đã quyết toán' : 'Quyết toán hóa đơn'}</h2>
        ${
          isPaid
            ? `<div class="alert alert-success" style="margin-top:14px;">
                ${icon('circle-check')}
                <div>
                  <strong>Thanh toán thành công</strong>
                  <p class="small">Phương thức: ${escapeHtml(paymentMethodLabel(inv.paymentMethod))}</p>
                  <p class="small">Mã GD: ${escapeHtml(inv.transactionCode || '')}</p>
                </div>
              </div>
              <div class="stack">
                ${actionButton('Tải hóa đơn PDF', 'download-invoice-pdf', {
                  iconName: 'file-down',
                  variant: 'primary full-width',
                  data: { id: inv.id, code: inv.invoiceNumber },
                })}
                ${actionButton('Xem & In nhiệt 42 cột', 'open-thermal-preview', {
                  iconName: 'printer',
                  variant: 'secondary full-width',
                  data: { id: inv.id, code: inv.invoiceNumber },
                })}
              </div>`
            : `<div class="payment-methods" role="group" aria-label="Phương thức thanh toán">
                ${[
                  ['CASH', 'Tiền mặt', 'banknote'],
                  ['VIET_QR', 'VietQR', 'qr-code'],
                  ['POS_CARD', 'Thẻ POS', 'credit-card'],
                ]
                  .map(
                    ([key, label, i]) => `<button
                      type="button"
                      class="payment-method ${method === key ? 'selected' : ''}"
                      aria-pressed="${method === key}"
                      data-action="select-cashier-method"
                      data-method="${key}"
                    >
                      ${icon(i)}<span>${label}</span>
                    </button>`,
                  )
                  .join('')}
              </div>

              ${
                method === 'CASH'
                  ? `<div class="payment-details">
                      <div class="field">
                        <label for="cashReceived">Tiền khách đưa (VNĐ)</label>
                        <input
                          id="cashReceived"
                          type="number"
                          min="0"
                          step="1000"
                          class="form-input"
                          value="${escapeHtml(cashReceived)}"
                          data-input-action="cashier-cash-input"
                          data-due="${remainingAmount}"
                        />
                      </div>
                      <p class="muted small">Tiền trả lại</p>
                      <strong class="change-amount" id="changeAmount" style="color:${changeAmount >= 0 ? 'var(--success)' : 'var(--danger)'};">
                        ${changeAmount >= 0 ? `${changeAmount.toLocaleString('vi-VN')} VNĐ` : `Còn thiếu: ${Math.abs(changeAmount).toLocaleString('vi-VN')} VNĐ`}
                      </strong>
                    </div>`
                  : method === 'VIET_QR'
                    ? `<div class="payment-details qr-payment">
                        <div
                          class="qr-box"
                          data-qr-code="${escapeHtml(qrContent)}"
                          role="img"
                          aria-label="Mã QR thanh toán ${escapeHtml(inv.invoiceNumber)}"
                        ></div>
                        <strong>${escapeHtml(money(remainingAmount))}</strong>
                        <p class="small muted">Nội dung: TT ${escapeHtml(inv.invoiceNumber)} · AnTâm Clinic</p>
                      </div>`
                    : `<div class="payment-details pos-payment">
                        ${icon('credit-card')}
                        <h3>Thanh toán qua máy POS</h3>
                        <p class="muted small">Visa, Mastercard, JCB, Napas</p>
                        <div class="field full-width" style="text-align:left;margin-bottom:0;">
                          <label for="posReferenceInput">Mã tham chiếu giao dịch POS</label>
                          <input
                            id="posReferenceInput"
                            class="form-input"
                            placeholder="VD: POS-984321"
                            value="${escapeHtml(state.cashier.paymentReference || '')}"
                            data-input-action="cashier-pos-ref"
                          />
                        </div>
                      </div>`
              }

              ${actionButton('Xác nhận thu tiền', 'cashier-confirm-pay', {
                iconName: 'check',
                variant: 'primary full-width large',
                disabled: !inv.examination?.isLocked && Boolean(inv.examination),
                data: { id: inv.id },
              })}
              ${
                inv.examination && !inv.examination.isLocked
                  ? `<p class="small muted" style="margin-top:10px;">Lưu ý: Bác sĩ cần hoàn tất &amp; khóa bệnh án trước khi quyết toán hóa đơn tổng.</p>`
                  : ''
              }`
        }
      </aside>
    </div>`;
}

/* ============================================================
   3. PHARMACIST WORKSPACE (SSE REALTIME)
   ============================================================ */

export function renderPharmacistDashboard(state) {
  const ph = state.pharmacist;
  const items = ph.items || [];
  const pagination = ph.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 };
  const filters = ph.filters;
  const sseStatus = ph.sseStatus || 'connecting';

  const sseLabel =
    sseStatus === 'connected'
      ? 'Đang kết nối trực tuyến'
      : sseStatus === 'reconnecting'
        ? 'Đang tự kết nối lại...'
        : sseStatus === 'error'
          ? 'Tạm ngắt kết nối'
          : 'Đang kết nối...';

  return /* HTML */ `${pageHeader(
    'NHÀ THUỐC ANTÂM CLINIC',
    'Hàng đợi phát thuốc',
    'Đơn thuốc đã thanh toán tự động hiển thị theo thời gian thực.',
    `<span class="live-indicator ${escapeHtml(sseStatus)}" role="status">
      <span class="live-dot"></span><span>${escapeHtml(sseLabel)}</span>
    </span>
    ${actionButton('Làm mới', 'refresh-pharmacy-queue', {
      iconName: 'refresh-cw',
      variant: 'secondary',
    })}`,
  )}
    <div class="stats-grid">
      ${stat('Tổng đơn thuốc', String(pagination.total || items.length), 'pill')}
      ${stat('Chờ soạn thuốc', String(items.filter(i => i.dispensingStatus === 'READY_TO_PREPARE').length), 'package', 'amber')}
      ${stat('Đang chuẩn bị', String(items.filter(i => ['PREPARING', 'READY_TO_DISPENSE'].includes(i.dispensingStatus)).length), 'clock-3', 'blue')}
      ${stat('Đã phát thuốc', String(items.filter(i => i.dispensingStatus === 'DISPENSED').length), 'check-circle-2', 'green')}
    </div>

    <div class="filter-bar">
      <div class="field">
        <label for="pharmKeyword">Tìm kiếm đơn thuốc</label>
        <input
          id="pharmKeyword"
          class="form-input"
          placeholder="Nhập tên bệnh nhân, mã đơn hoặc số điện thoại..."
          value="${escapeHtml(filters.keyword)}"
          data-change-action="pharmacy-filter-change"
          data-filter="keyword"
        />
      </div>
      <div class="field">
        <label for="pharmStatus">Trạng thái cấp phát</label>
        <select
          id="pharmStatus"
          class="form-input"
          data-change-action="pharmacy-filter-change"
          data-filter="status"
        >
          <option value="">Đang xử lý (Chờ soạn &amp; Chờ phát)</option>
          <option value="READY_TO_PREPARE" ${filters.status === 'READY_TO_PREPARE' ? 'selected' : ''}>Chờ soạn thuốc</option>
          <option value="PREPARING" ${filters.status === 'PREPARING' ? 'selected' : ''}>Đang chuẩn bị</option>
          <option value="READY_TO_DISPENSE" ${filters.status === 'READY_TO_DISPENSE' ? 'selected' : ''}>Sẵn sàng phát</option>
          <option value="DISPENSED" ${filters.status === 'DISPENSED' ? 'selected' : ''}>Đã phát thuốc</option>
        </select>
      </div>
    </div>

    <section class="surface">
      ${
        state.loading.pharmacyQueue && items.length === 0
          ? `<p class="muted">Đang tải hàng đợi nhà thuốc...</p>`
          : items.length
            ? `<div class="stack">
                ${items
                  .map(item => {
                    const nextStepMap = {
                      READY_TO_PREPARE: ['PREPARING', 'Bắt đầu chuẩn bị', 'package'],
                      PREPARING: ['READY_TO_DISPENSE', 'Hoàn tất soạn thuốc', 'check'],
                      READY_TO_DISPENSE: ['DISPENSED', 'Xác nhận đã phát thuốc', 'pill'],
                    };
                    const nextStep = nextStepMap[item.dispensingStatus];
                    return `<article class="card-surface" style="margin-bottom:0;">
                      <div class="section-heading wrap" style="margin-bottom:14px;">
                        <div>
                          <h3>${escapeHtml(item.prescriptionCode)} · ${escapeHtml(item.patient?.fullName || 'Bệnh nhân')}</h3>
                          <p class="muted small">
                            Mã BN: ${escapeHtml(item.patient?.patientCode || '')} · SĐT: ${escapeHtml(item.patient?.phone || '')}
                            ${item.invoice?.invoiceNumber ? ` · HĐ ${escapeHtml(item.invoice.invoiceNumber)}` : ''}
                            ${item.paymentConfirmedAt ? ` · Thanh toán lúc ${escapeHtml(formatDateTime(item.paymentConfirmedAt))}` : ''}
                          </p>
                        </div>
                        <div class="row wrap">
                          ${statusBadge(item.dispensingStatus)}
                          ${
                            nextStep
                              ? actionButton(nextStep[1], 'pharmacy-advance-status', {
                                  iconName: nextStep[2],
                                  variant: 'primary small',
                                  data: { id: item.prescriptionId, status: nextStep[0] },
                                })
                              : ''
                          }
                          ${
                            item.dispensingStatus === 'DISPENSED' && item.invoice?.id
                              ? actionButton('Xác nhận xuất viện', 'discharge-invoice', {
                                  iconName: 'door-open',
                                  variant: 'success small',
                                  data: { id: item.invoice.id },
                                })
                              : ''
                          }
                        </div>
                      </div>
                      ${table(
                        ['Mã thuốc', 'Tên thuốc / Hàm lượng', 'Số lượng', 'Cách dùng'],
                        (item.medicines || [])
                          .map(
                            m => `<tr>
                              <td>${escapeHtml(m.medicineCode || '')}</td>
                              <td><strong>${escapeHtml(m.medicineName)}</strong>${m.dosage ? `<small>${escapeHtml(m.dosage)}</small>` : ''}</td>
                              <td><strong>${escapeHtml(m.quantity)} ${escapeHtml(m.unit || '')}</strong></td>
                              <td>${escapeHtml(m.usageInstructions || '')}</td>
                            </tr>`,
                          )
                          .join(''),
                      )}
                    </article>`;
                  })
                  .join('')}
              </div>`
            : emptyState('pill', 'Hàng đợi nhà thuốc đang trống', 'Đơn thuốc đã thanh toán sẽ tự động xuất hiện ngay khi Thu ngân quyết toán.')
      }
      ${paginationBar(pagination, 'page-pharmacy-queue')}
    </section>`;
}

/* ============================================================
   4. ADMIN / MANAGER WORKSPACE
   ============================================================ */

export function syncRevenueChartScroll() {
  document.querySelectorAll('.chart-scroll').forEach(chartScroll => {
    if (chartScroll.scrollWidth > chartScroll.clientWidth) {
      chartScroll.scrollLeft = chartScroll.scrollWidth;
    }
  });
}

export function renderAdminDashboard(state) {
  const isAdmin = state.currentUser?.role === 'ADMIN';
  const requestedTab = state.admin.tab || 'overview';
  const tab = isAdmin ? requestedTab : 'overview';

  const tabs = isAdmin
    ? [
        ['overview', 'Tổng quan', 'chart-no-axes-combined'],
        ['doctors', 'Bác sĩ', 'stethoscope'],
        ['schedules', 'Lịch trực', 'calendar-clock'],
        ['services', 'Dịch vụ CLS', 'microscope'],
        ['medicines', 'Kho thuốc', 'pill'],
      ]
    : [['overview', 'Tổng quan thống kê', 'chart-no-axes-combined']];

  return /* HTML */ `${pageHeader(
    isAdmin ? 'QUẢN TRỊ HỆ THỐNG' : 'BÁO CÁO QUẢN LÝ',
    isAdmin ? 'Quản lý phòng khám AnTâm Clinic' : 'Thống kê vận hành phòng khám',
    isAdmin
      ? 'Dữ liệu thống kê thực tế, danh mục bác sĩ, ca trực, dịch vụ CLS và kho thuốc.'
      : 'Bảng điều khiển số liệu tổng quan theo thời gian thực (Vai trò Quản lý).',
  )}
    <nav class="admin-tabs" aria-label="Danh mục quản trị">
      ${tabs
        .map(
          ([key, label, i]) => `<button
            type="button"
            class="${tab === key ? 'active' : ''}"
            ${tab === key ? 'aria-current="page"' : ''}
            data-focus-key="admin-${key}"
            data-action="switch-admin-tab"
            data-tab="${key}"
          >
            ${icon(i)}<span>${escapeHtml(label)}</span>
          </button>`,
        )
        .join('')}
    </nav>
    ${
      tab === 'overview'
        ? renderAdminOverviewTab(state)
        : tab === 'doctors'
          ? renderAdminDoctorsTab(state)
          : tab === 'schedules'
            ? renderAdminSchedulesTab(state)
            : tab === 'services'
              ? renderAdminServicesTab(state)
              : renderAdminMedicinesTab(state)
    }`;
}

function renderAdminOverviewTab(state) {
  const filters = state.admin.overviewFilters;
  const ov = state.admin.overview;
  const revTotals = ov?.revenue?.totals || {};
  const visTotals = ov?.visits?.totals || {};

  const labels = ov?.revenue?.labels || [];
  const netSeries = ov?.revenue?.series?.find(s => s.key === 'net')?.data || [];
  const maxRev = Math.max(1, ...netSeries);

  const doctorItems = ov?.doctors?.items || [];
  const diagItems = ov?.diagnoses?.items || [];
  const medItems = ov?.medicines?.items || [];

  return /* HTML */ `<div class="filter-bar">
      <div class="field">
        <label for="ovPeriod">Chu kỳ tổng hợp</label>
        <select
          id="ovPeriod"
          class="form-input"
          data-change-action="admin-overview-filter"
          data-filter="period"
        >
          <option value="day" ${filters.period === 'day' ? 'selected' : ''}>Theo ngày</option>
          <option value="week" ${filters.period === 'week' ? 'selected' : ''}>Theo tuần</option>
          <option value="month" ${filters.period === 'month' ? 'selected' : ''}>Theo tháng</option>
        </select>
      </div>
      <div class="field">
        <label for="ovFrom">Từ ngày</label>
        <input
          id="ovFrom"
          type="date"
          class="form-input"
          value="${escapeHtml(filters.from)}"
          data-change-action="admin-overview-filter"
          data-filter="from"
        />
      </div>
      <div class="field">
        <label for="ovTo">Đến ngày</label>
        <input
          id="ovTo"
          type="date"
          class="form-input"
          value="${escapeHtml(filters.to)}"
          data-change-action="admin-overview-filter"
          data-filter="to"
        />
      </div>
      <div class="filter-actions">
        ${actionButton('Làm mới', 'refresh-admin-overview', {
          iconName: 'refresh-cw',
          variant: 'secondary',
        })}
      </div>
    </div>

    ${
      state.loading.adminOverview && !ov
        ? `<p class="muted">Đang tổng hợp số liệu từ Supabase...</p>`
        : `<div class="stats-grid">
            ${stat('Doanh thu thực thu', money(revTotals.net || 0), 'wallet', 'green')}
            ${stat('Tổng lượt lịch hẹn', String(visTotals.total || 0), 'users-round', 'blue')}
            ${stat('Ca đã hoàn tất', String(visTotals.completed || 0), 'clipboard-check', 'amber')}
            ${stat('Hóa đơn đã thu', String(revTotals.invoices || 0), 'receipt-text', 'rose')}
          </div>

          <div class="report-grid">
            <section class="surface">
              <div class="section-heading wrap">
                <h2>Biểu đồ doanh thu thực thu</h2>
                <span class="small muted">${escapeHtml(formatDate(ov?.meta?.from || filters.from))} – ${escapeHtml(formatDate(ov?.meta?.to || filters.to))}</span>
              </div>
              ${
                labels.length
                  ? `<div class="chart-scroll">
                      <div class="revenue-chart" id="revenueChart" role="img" aria-label="Biểu đồ doanh thu theo chu kỳ đã chọn">
                        ${labels
                          .map((lbl, idx) => {
                            const val = Number(netSeries[idx] || 0);
                            const pct = val > 0 ? Math.max(8, Math.round((val / maxRev) * 100)) : 4;
                            const shortVal =
                              val >= 1_000_000
                                ? `${(val / 1_000_000).toFixed(1)}tr`
                                : val >= 1000
                                  ? `${Math.round(val / 1000)}k`
                                  : String(val);
                            return `<div class="chart-column">
                              <span class="chart-value">${escapeHtml(shortVal)}</span>
                              <div class="chart-track">
                                <div class="chart-bar" style="height:${pct}%" title="${escapeHtml(lbl)}: ${escapeHtml(money(val))}"></div>
                              </div>
                              <span class="chart-label">${escapeHtml(String(lbl).slice(5))}</span>
                            </div>`;
                          })
                          .join('')}
                      </div>
                    </div>`
                  : emptyState('bar-chart-3', 'Chưa có phát sinh doanh thu trong khoảng ngày này', 'Dữ liệu doanh thu sẽ hiển thị khi có hóa đơn đã thanh toán.')
              }
            </section>

            <section class="surface">
              <div class="section-heading"><h2>Cơ cấu doanh thu &amp; Chẩn đoán</h2></div>
              <dl class="summary-list" style="margin-bottom:16px;">
                ${summaryLine('Khám chuyên khoa', money(revTotals.consultation || 0))}
                ${summaryLine('Cận lâm sàng', money(revTotals.services || 0))}
                ${summaryLine('Thuốc theo đơn', money(revTotals.medicine || 0))}
                ${summaryLine('Bảo hiểm & Giảm trừ', money(Number(revTotals.insurance || 0) + Number(revTotals.discount || 0)))}
              </dl>
              ${
                diagItems.length
                  ? `<div class="specialty-breakdown">
                      ${diagItems
                        .map((d, i) => {
                          const totalD = Number(ov?.diagnoses?.totalDiagnosed || d.count || 1);
                          const pct = Math.min(100, Math.round((Number(d.count || 0) / totalD) * 100));
                          return `<div>
                            <div class="summary-line">
                              <span>${escapeHtml(d.code ? `${d.code} · ` : '')}${escapeHtml(d.label)}</span>
                              <strong>${escapeHtml(d.count)} ca</strong>
                            </div>
                            <div class="progress-track">
                              <div class="progress-fill ${i % 2 ? 'tone-green' : ''}" style="width:${pct}%"></div>
                            </div>
                          </div>`;
                        })
                        .join('')}
                    </div>`
                  : `<p class="muted small">Chưa có ca chẩn đoán hoàn tất trong kỳ.</p>`
              }
            </section>
          </div>

          <section class="surface">
            <div class="section-heading"><h2>Hiệu suất bác sĩ</h2></div>
            ${
              doctorItems.length
                ? table(
                    ['Bác sĩ', 'Chuyên khoa', 'Ca hoàn tất', 'Bệnh nhân', 'Hóa đơn đã thu', 'Doanh thu thực'],
                    doctorItems
                      .map(
                        d => `<tr>
                          <td><strong>${escapeHtml(d.fullName)}</strong></td>
                          <td>${escapeHtml(d.specialty)}</td>
                          <td>${escapeHtml(d.completedVisits)}</td>
                          <td>${escapeHtml(d.uniquePatients)}</td>
                          <td>${escapeHtml(d.paidInvoices)}</td>
                          <td class="numeric"><strong>${escapeHtml(money(d.netRevenue))}</strong></td>
                        </tr>`,
                      )
                      .join(''),
                  )
                : emptyState('stethoscope', 'Chưa có dữ liệu bác sĩ', 'Dữ liệu hiệu suất bác sĩ sẽ xuất hiện khi có ca khám.')
            }
          </section>

          <section class="surface">
            <div class="section-heading"><h2>Top thuốc xuất kho</h2></div>
            ${
              medItems.length
                ? table(
                    ['Mã thuốc', 'Tên thuốc', 'Số lượng xuất', 'Số đơn', 'Doanh thu thuốc'],
                    medItems
                      .map(
                        m => `<tr>
                          <td>${escapeHtml(m.code || 'N/A')}</td>
                          <td><strong>${escapeHtml(m.label)}</strong></td>
                          <td>${escapeHtml(m.quantity)} ${escapeHtml(m.unit || '')}</td>
                          <td>${escapeHtml(m.prescriptions)}</td>
                          <td class="numeric"><strong>${escapeHtml(money(m.grossAmount))}</strong></td>
                        </tr>`,
                      )
                      .join(''),
                  )
                : `<p class="muted small">Chưa có đơn thuốc đã phát trong kỳ.</p>`
            }
          </section>`
    }`;
}

function renderAdminDoctorsTab(state) {
  const docs = state.admin.doctors || [];
  const pagination = state.admin.doctorsPagination || { page: 1, limit: 20, total: 0, totalPages: 1 };

  return /* HTML */ `<section class="surface">
    <div class="section-heading wrap">
      <div>
        <h2>Danh mục Bác sĩ</h2>
        <p class="muted small">Quản lý tài khoản bác sĩ, chuyên khoa, phòng khám và phí khám.</p>
      </div>
      <div class="actions">
        ${actionButton('Làm mới', 'refresh-admin-doctors', { iconName: 'refresh-cw', variant: 'secondary' })}
        ${actionButton('Thêm bác sĩ', 'open-add-doctor-modal', { iconName: 'plus' })}
      </div>
    </div>
    ${
      state.loading.adminDoctors && docs.length === 0
        ? `<p class="muted">Đang tải danh sách bác sĩ...</p>`
        : docs.length
          ? table(
              ['Bác sĩ', 'Chuyên khoa', 'Kinh nghiệm', 'Phòng khám', 'Giá khám', 'Trạng thái', 'Thao tác'],
              docs
                .map(
                  d => `<tr>
                    <td>
                      <div class="row">
                        ${doctorAvatar(d)}
                        <div>
                          <strong>${escapeHtml(d.fullName || d.user?.fullName || 'Bác sĩ')}</strong>
                          <small>${escapeHtml(d.qualification || '')}${d.user?.email ? ` · ${escapeHtml(d.user.email)}` : ''}</small>
                        </div>
                      </div>
                    </td>
                    <td>${escapeHtml(d.specialty)}</td>
                    <td>${Number(d.experienceYears || 0)} năm</td>
                    <td>${escapeHtml(d.roomNumber || 'Chưa phân phòng')}</td>
                    <td class="numeric"><strong>${escapeHtml(money(d.consultationFee || 0))}</strong></td>
                    <td>${badge(d.isAvailable !== false ? 'Đang hoạt động' : 'Tạm ngưng', d.isAvailable !== false ? 'success' : 'neutral')}</td>
                    <td>
                      ${actionButton('Sửa', 'open-edit-doctor-modal', {
                        iconName: 'pencil',
                        variant: 'secondary small',
                        data: { id: d.id },
                      })}
                    </td>
                  </tr>`,
                )
                .join(''),
            )
          : emptyState('stethoscope', 'Chưa có bác sĩ nào', 'Bấm Thêm bác sĩ để tạo mới.')
    }
    ${paginationBar(pagination, 'page-admin-doctors')}
  </section>`;
}

function renderAdminSchedulesTab(state) {
  const doctors = state.admin.allDoctors || state.admin.doctors || [];
  const selectedDoctorId = state.admin.scheduleDoctorId || doctors[0]?.id || '';
  const filterDate = state.admin.scheduleDate || getClinicToday();
  const schedules = state.admin.schedules || [];
  const filtered = filterDate
    ? schedules.filter(s => String(s.workDate).slice(0, 10) === filterDate)
    : schedules;
  const selectedDoc = doctors.find(d => d.id === selectedDoctorId);

  return /* HTML */ `<section class="card-surface">
      <div class="section-heading wrap">
        <div>
          <h2>Mở ca trực &amp; chia khung giờ cho bác sĩ</h2>
          <p class="muted">Chọn bác sĩ và khung giờ làm việc để tạo lịch khám.</p>
        </div>
      </div>
      <div class="filter-bar">
        <div class="field">
          <label for="adminSchedDoctor">Bác sĩ</label>
          <select id="adminSchedDoctor" class="form-input" data-change-action="admin-sched-doctor">
            ${doctors
              .map(
                d =>
                  `<option value="${escapeHtml(d.id)}" ${d.id === selectedDoctorId ? 'selected' : ''}>${escapeHtml(d.fullName || d.user?.fullName || '')} (${escapeHtml(d.specialty || '')})</option>`,
              )
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="adminSchedFilterDate">Ngày trực</label>
          <input
            id="adminSchedFilterDate"
            type="date"
            class="form-input"
            value="${escapeHtml(filterDate)}"
            data-change-action="admin-sched-date"
          />
        </div>
        <div class="filter-actions">
          ${actionButton('Tải lịch', 'refresh-admin-schedules', { iconName: 'refresh-cw', variant: 'secondary' })}
        </div>
      </div>

      ${
        selectedDoctorId
          ? `<form class="stack" data-submit-action="admin-bulk-schedule" data-doctor-id="${escapeHtml(selectedDoctorId)}">
              <div class="form-grid">
                <div class="field">
                  <label for="admWorkDate">Ngày làm việc</label>
                  <input id="admWorkDate" name="workDate" type="date" class="form-input" min="${getClinicToday()}" value="${escapeHtml(filterDate)}" required />
                </div>
                <div class="field">
                  <label for="admRoom">Phòng khám</label>
                  <input id="admRoom" name="roomNumber" class="form-input" value="${escapeHtml(selectedDoc?.roomNumber || 'Phòng 201')}" />
                </div>
                <div class="field">
                  <label for="admStart">Bắt đầu ca</label>
                  <input id="admStart" name="shiftStartTime" type="time" class="form-input" value="07:30" required />
                </div>
                <div class="field">
                  <label for="admEnd">Kết thúc ca</label>
                  <input id="admEnd" name="shiftEndTime" type="time" class="form-input" value="11:30" required />
                </div>
                <div class="field">
                  <label for="admDur">Thời lượng mỗi khung giờ</label>
                  <select id="admDur" name="slotDurationMinutes" class="form-input">
                    ${[15, 20, 30, 45, 60]
                      .map(m => `<option value="${m}" ${m === 30 ? 'selected' : ''}>${m} phút / lượt</option>`)
                      .join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="admMax">Số bệnh nhân tối đa mỗi khung giờ</label>
                  <input id="admMax" name="maxPatientsPerSlot" type="number" min="1" max="30" class="form-input" value="3" required />
                </div>
              </div>
              <div class="actions">
                <button type="submit" class="btn btn-primary">${icon('calendar-plus')}<span>Tạo ca &amp; chia khung giờ</span></button>
              </div>
            </form>`
          : ''
      }
    </section>

    <section class="surface">
      <div class="section-heading"><h2>Khung giờ đã mở ngày ${escapeHtml(formatDate(filterDate))}</h2></div>
      ${
        filtered.length
          ? `<div class="schedule-slot-grid">
              ${filtered
                .map(slot => {
                  const booked = Number(slot.bookedPatients || 0);
                  const max = Number(slot.maxPatients || 1);
                  return `<article class="slot-chip">
                    <div class="slot-chip-header">
                      <strong>${escapeHtml(formatTime(slot.startTime))} – ${escapeHtml(formatTime(slot.endTime))}</strong>
                      ${badge(`${booked}/${max} chỗ`, booked >= max ? 'warning' : 'success')}
                    </div>
                    <p class="muted small">${escapeHtml(slot.roomNumber || 'Phòng khám')}</p>
                    ${
                      booked === 0
                        ? actionButton('Xóa khung giờ', 'admin-delete-schedule', {
                            iconName: 'trash-2',
                            variant: 'danger-ghost small',
                            data: { id: slot.id },
                          })
                        : `<span class="small muted">Đã có người đặt</span>`
                    }
                  </article>`;
                })
                .join('')}
            </div>`
          : emptyState('calendar-x', 'Chưa có lịch trực trong ngày này', 'Chọn ngày khác hoặc tạo ca làm việc mới ở trên.')
      }
    </section>`;
}

function renderAdminServicesTab(state) {
  const items = state.admin.services || [];
  const pagination = state.admin.servicesPagination || { page: 1, limit: 20, total: 0, totalPages: 1 };

  return /* HTML */ `<section class="surface">
    <div class="section-heading wrap">
      <div>
        <h2>Danh mục Dịch vụ Cận Lâm Sàng</h2>
        <p class="muted">Thêm mới, cập nhật đơn giá hoặc ngừng áp dụng dịch vụ kỹ thuật.</p>
      </div>
      <div class="actions">
        ${actionButton('Làm mới', 'refresh-admin-services', { iconName: 'refresh-cw', variant: 'secondary' })}
        ${actionButton('Thêm dịch vụ', 'open-add-service-modal', { iconName: 'plus' })}
      </div>
    </div>
    ${
      state.loading.adminServices && items.length === 0
        ? `<p class="muted">Đang tải danh mục dịch vụ...</p>`
        : items.length
          ? table(
              ['Mã dịch vụ', 'Tên dịch vụ', 'Nhóm', 'Đơn giá', 'Trạng thái', 'Thao tác'],
              items
                .map(
                  s => `<tr>
                    <td class="code-cell"><strong>${escapeHtml(s.code)}</strong></td>
                    <td><strong>${escapeHtml(s.name)}</strong><small>${escapeHtml(s.department || 'Phòng cận lâm sàng')}</small></td>
                    <td>${escapeHtml(serviceTypeLabel(s.serviceType))}</td>
                    <td class="numeric"><strong>${escapeHtml(money(s.price))}</strong><small>/${escapeHtml(s.unit || 'Lần')}</small></td>
                    <td>${statusBadge(String(s.isActive !== false).toUpperCase())}</td>
                    <td>
                      <div class="actions">
                        ${actionButton('Sửa', 'open-edit-service-modal', {
                          iconName: 'pencil',
                          variant: 'secondary small',
                          data: { id: s.id },
                        })}
                        ${
                          s.isActive !== false
                            ? actionButton('Ngừng', 'delete-admin-service', {
                                iconName: 'trash-2',
                                variant: 'danger-ghost small',
                                data: { id: s.id },
                              })
                            : ''
                        }
                      </div>
                    </td>
                  </tr>`,
                )
                .join(''),
            )
          : emptyState('microscope', 'Chưa có dịch vụ cận lâm sàng', 'Bấm Thêm dịch vụ để tạo mới.')
    }
    ${paginationBar(pagination, 'page-admin-services')}
  </section>`;
}

function renderAdminMedicinesTab(state) {
  const items = state.admin.medicines || [];
  const pagination = state.admin.medicinesPagination || { page: 1, limit: 20, total: 0, totalPages: 1 };

  return /* HTML */ `<section class="surface">
    <div class="section-heading wrap">
      <div>
        <h2>Danh mục Kho thuốc</h2>
        <p class="muted">Quản lý danh mục thuốc, hoạt chất, đơn giá bán lẻ và trạng thái cấp phát.</p>
      </div>
      <div class="actions">
        ${actionButton('Làm mới', 'refresh-admin-medicines', { iconName: 'refresh-cw', variant: 'secondary' })}
        ${actionButton('Thêm thuốc mới', 'open-add-medicine-catalog-modal', { iconName: 'package-plus' })}
      </div>
    </div>
    ${
      state.loading.adminMedicines && items.length === 0
        ? `<p class="muted">Đang tải danh mục thuốc...</p>`
        : items.length
          ? table(
              ['Mã thuốc', 'Tên thuốc & Hoạt chất', 'Đơn vị & Quy cách', 'Đơn giá', 'Trạng thái', 'Thao tác'],
              items
                .map(
                  m => `<tr>
                    <td class="code-cell"><strong>${escapeHtml(m.code)}</strong></td>
                    <td><strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.activeIngredient || '')}</small></td>
                    <td>${escapeHtml(m.unit)}<small>${escapeHtml(m.packaging || m.dosageForm || '')}</small></td>
                    <td class="numeric"><strong>${escapeHtml(money(m.unitPrice))}</strong></td>
                    <td>${statusBadge(String(m.isActive !== false).toUpperCase())}</td>
                    <td>
                      ${actionButton('Sửa', 'open-edit-medicine-catalog-modal', {
                        iconName: 'pencil',
                        variant: 'secondary small',
                        data: { id: m.id },
                      })}
                    </td>
                  </tr>`,
                )
                .join(''),
            )
          : emptyState('pill', 'Chưa có thuốc trong danh mục', 'Bấm Thêm thuốc mới để bổ sung vào kho.')
    }
    ${paginationBar(pagination, 'page-admin-medicines')}
  </section>`;
}
