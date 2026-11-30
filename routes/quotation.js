const express = require("express");
const { authJwt } = require("../middlewares");
const controller = require("../controllers/quotationController");

const router = express.Router();

router.get("/", [authJwt.verifyToken], controller.index);
router.get("/:id", [authJwt.verifyToken], controller.get);
router.post("/", [authJwt.verifyToken], controller.create);
router.put("/:id/damage-assessment", [authJwt.verifyToken], controller.saveDamageAssessment);
router.post("/:id/suggest-operations", [authJwt.verifyToken], controller.suggestOperations);
router.post("/:id/revisions", [authJwt.verifyToken], controller.saveRevision);
router.patch("/:id/status", [authJwt.verifyToken], controller.updateStatus);

module.exports = router;
