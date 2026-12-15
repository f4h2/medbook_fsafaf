const express = require("express");
const waitingListService = require("../services/waitingListService");
const { demoAuth } = require("../middleware/demoAuth");
const { requireRole } = require("../middleware/requireRole");

const router = express.Router();

// AC-01.1 – AC-01.4: bệnh nhân tự đăng ký; staff đăng ký hộ (patientId, priority).
router.post("/waiting-list", demoAuth, requireRole("patient", "staff"), async (req, res, next) => {
  try {
    const { entry, message } = await waitingListService.registerWaitingList(req.user, {
      patientId: req.body.patientId,
      specializationId: req.body.specializationId,
      doctorId: req.body.doctorId,
      anyDoctor: req.body.anyDoctor,
      priority: req.body.priority,
      desiredDate: req.body.desiredDate,
    });
    res.status(201).json({ data: entry, message });
  } catch (error) {
    next(error);
  }
});

// CT-03: lượt chờ của bệnh nhân đang đăng nhập.
router.get("/waiting-list/my", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    res.json({ data: await waitingListService.listMyWaitingList(req.user) });
  } catch (error) {
    next(error);
  }
});

// CT-10 (US-08): staff xem danh sách chờ.
router.get("/waiting-list", demoAuth, requireRole("staff"), async (req, res, next) => {
  try {
    const data = await waitingListService.listWaitingListForStaff({
      specializationId: req.query.specializationId,
      status: req.query.status,
    });
    res.json({ data });
  } catch (error) {
    next(error);
  }
});

// CT-04: AC-01.5, BR-WL-07.
router.delete("/waiting-list/:id", demoAuth, requireRole("patient", "staff"), async (req, res, next) => {
  try {
    const { entry, message } = await waitingListService.cancelWaitingList(req.user, req.params.id);
    res.json({ data: entry, message });
  } catch (error) {
    next(error);
  }
});

// CT-07: AC-03.1, AC-03.5 — bệnh nhân chấp nhận đề xuất; staff chấp nhận hộ (T036).
router.post("/waiting-list/:id/accept", demoAuth, requireRole("patient", "staff"), async (req, res, next) => {
  try {
    const { entry, appointment, message } = await waitingListService.acceptOffer(req.user, req.params.id, {
      type: req.body.type,
    });
    res.json({ data: { entry, appointment }, message });
  } catch (error) {
    next(error);
  }
});

// CT-07: AC-03.2 — bệnh nhân từ chối đề xuất.
router.post("/waiting-list/:id/decline", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const { entry, message } = await waitingListService.declineOffer(req.user, req.params.id);
    res.json({ data: entry, message });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
