/**
 * @file src/modules/service-orders/service-orders.routes.ts
 * @description Router cấu hình endpoints cho Quản lý Dịch vụ Kỹ thuật & Chỉ định Cận Lâm Sàng
 */

import { recordAccess } from '../../middlewares/recordAccess.middleware';
import { createRouter } from '../../utils/router';
import { ServiceOrdersController } from './service-orders.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleGuard } from '../../middlewares/roleGuard.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { UserRole } from '../../models/User.entity';
import {
  createServiceOrdersSchema,
  updateServiceOrderStatusSchema,
  payServiceOrdersSchema,
  createMedicalServiceSchema,
  updateMedicalServiceSchema,
  enterServiceOrderResultSchema,
  technicianQueueQuerySchema,
  serviceCatalogQuerySchema,
} from './service-orders.dto';

const router = createRouter();
const controller = new ServiceOrdersController();

// Tất cả endpoints đều yêu cầu xác thực JWT
router.use(authMiddleware);
router.param('examinationId', recordAccess('examination', 'examinationId'));

// ============================================================
// SERVICE CATALOG (DANH MỤC DỊCH VỤ NIÊM YẾT)
// ============================================================

/**
 * @route   GET /api/v1/service-orders/catalog
 * @desc    Lấy danh mục dịch vụ kỹ thuật kèm giá niêm yết
 * @access  All authenticated roles
 */
router.get('/catalog', validate(serviceCatalogQuerySchema, 'query'), controller.getCatalog);

/**
 * @route   POST /api/v1/service-orders/catalog
 * @desc    Thêm mới dịch vụ vào danh mục niêm yết
 * @access  ADMIN, MANAGER
 */
router.post(
  '/catalog',
  roleGuard(UserRole.ADMIN, UserRole.MANAGER),
  validate(createMedicalServiceSchema),
  controller.createCatalogService,
);

/**
 * @route   PATCH /api/v1/service-orders/catalog/:id
 * @desc    Cập nhật thông tin / giá dịch vụ trong danh mục niêm yết
 * @access  ADMIN, MANAGER
 */
router.patch(
  '/catalog/:id',
  roleGuard(UserRole.ADMIN, UserRole.MANAGER),
  validate(updateMedicalServiceSchema),
  controller.updateCatalogService,
);

/**
 * @route   DELETE /api/v1/service-orders/catalog/:id
 * @desc    Vô hiệu hóa dịch vụ trong danh mục niêm yết (isActive = false)
 * @access  ADMIN, MANAGER
 */
router.delete(
  '/catalog/:id',
  roleGuard(UserRole.ADMIN, UserRole.MANAGER),
  controller.deleteCatalogService,
);

// ============================================================
// KỸ THUẬT VIÊN XÉT NGHIỆM / CHẨN ĐOÁN HÌNH ẢNH (TECHNICIAN)
// ============================================================

/**
 * @route   GET /api/v1/service-orders/technician/queue
 * @desc    Lấy danh sách các chỉ định CLS đang chờ thực hiện (Pending Queue)
 * @access  TECHNICIAN, DOCTOR, ADMIN
 */
router.get(
  '/technician/queue',
  roleGuard(UserRole.TECHNICIAN, UserRole.ADMIN),
  validate(technicianQueueQuerySchema, 'query'),
  controller.getTechnicianQueue,
);

/**
 * @route   POST /api/v1/service-orders/:id/result
 * @desc    Kỹ thuật viên nhập kết quả CLS chi tiết (chỉ số, khoảng tham chiếu, ảnh đính kèm) & hoàn thành (COMPLETED)
 * @access  TECHNICIAN, DOCTOR, ADMIN
 */
router.post(
  '/:id/result',
  roleGuard(UserRole.TECHNICIAN, UserRole.DOCTOR, UserRole.ADMIN),
  recordAccess('order', 'id'),
  validate(enterServiceOrderResultSchema),
  controller.enterResult,
);

// ============================================================
// SERVICE ORDERS (BÁC SĨ & ĐIỀU TRỊ)
// ============================================================

/**
 * @route   POST /api/v1/service-orders
 * @desc    Bác sĩ tạo một hoặc nhiều chỉ định CLS cho phiếu khám & tự động đồng bộ viện phí tạm tính
 * @access  DOCTOR, ADMIN
 */
router.post(
  '/',
  roleGuard(UserRole.DOCTOR, UserRole.ADMIN),
  validate(createServiceOrdersSchema),
  recordAccess('examination', 'examinationId', 'body'),
  controller.createOrders,
);

/**
 * @route   GET /api/v1/service-orders/examination/:examinationId/results
 * @desc    Bác sĩ điều trị xem lại toàn bộ kết quả CLS vừa cập nhật ngay trên màn hình khám bệnh
 * @access  DOCTOR, TECHNICIAN, ADMIN, PATIENT
 */
router.get(
  '/examination/:examinationId/results',
  roleGuard(UserRole.DOCTOR, UserRole.TECHNICIAN, UserRole.ADMIN, UserRole.PATIENT),
  controller.getDoctorExaminationResults,
);

/**
 * @route   GET /api/v1/service-orders/examination/:examinationId
 * @desc    Lấy danh sách các chỉ định CLS và viện phí tạm tính của phiếu khám
 * @access  DOCTOR, RECEPTIONIST, CASHIER, ADMIN, PATIENT
 */
router.get(
  '/examination/:examinationId',
  roleGuard(
    UserRole.DOCTOR,
    UserRole.RECEPTIONIST,
    UserRole.CASHIER,
    UserRole.ADMIN,
    UserRole.PATIENT,
  ),
  controller.getOrdersByExamination,
);

/**
 * @route   POST /api/v1/service-orders/examination/:examinationId/pay
 * @desc    Thu ngân / Lễ tân xác nhận thu tiền các chỉ định CLS (chuyển sang PAID)
 * @access  RECEPTIONIST, CASHIER, ADMIN
 */
router.post(
  '/examination/:examinationId/pay',
  roleGuard(UserRole.RECEPTIONIST, UserRole.CASHIER, UserRole.ADMIN),
  validate(payServiceOrdersSchema),
  controller.payOrders,
);

/**
 * @route   PATCH /api/v1/service-orders/:id/status
 * @desc    Cập nhật trạng thái chỉ định CLS (IN_PROGRESS, COMPLETED kèm kết quả, CANCELLED)
 * @access  DOCTOR, TECHNICIAN, ADMIN
 */
router.patch(
  '/:id/status',
  roleGuard(UserRole.DOCTOR, UserRole.TECHNICIAN, UserRole.ADMIN),
  recordAccess('order', 'id'),
  validate(updateServiceOrderStatusSchema),
  controller.updateOrderStatus,
);

/**
 * @route   DELETE /api/v1/service-orders/:id
 * @desc    Hủy chỉ định CLS (khi còn ở trạng thái ORDERED) và trừ lại viện phí tạm tính
 * @access  DOCTOR, ADMIN
 */
router.delete(
  '/:id',
  roleGuard(UserRole.DOCTOR, UserRole.ADMIN),
  recordAccess('order', 'id'),
  controller.cancelOrder,
);

export default router;
