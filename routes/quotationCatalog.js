const express = require("express");
const { authJwt } = require("../middlewares");
const controller = require("../controllers/quotationCatalogController");

const router = express.Router();

router.get("/operations", [authJwt.verifyToken], controller.listOperations);
router.post("/operations", [authJwt.verifyToken], controller.createOperation);

router.get("/labor-rates", [authJwt.verifyToken], controller.listLaborRates);
router.post("/labor-rates", [authJwt.verifyToken], controller.createLaborRate);
router.put("/labor-rates/:id", [authJwt.verifyToken], controller.updateLaborRate);

router.get("/time-references", [authJwt.verifyToken], controller.listTimeReferences);
router.post("/time-references", [authJwt.verifyToken], controller.createTimeReference);

router.get("/rules", [authJwt.verifyToken], controller.listRules);
router.post("/rules", [authJwt.verifyToken], controller.createRule);

module.exports = router;
