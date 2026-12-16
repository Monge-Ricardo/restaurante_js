'use strict';

const express = require('express');
const { asyncHandler } = require('../../utils/http');
const empresasApiController = require('../../controllers/api/EmpresasApiController');
const { requireDb } = require('../../middleware/auth');
const { handleUpload } = require('../../middleware/upload');
const { logosUpload } = require('../../middleware/upload');

const router = express.Router();

router.get('/', requireDb, asyncHandler(empresasApiController.list));
router.get('/:id', requireDb, asyncHandler(empresasApiController.getById));
router.post('/', requireDb, handleUpload(logosUpload, 'logo', '/api/v1/empresas'), asyncHandler(empresasApiController.create));
router.put('/:id', requireDb, handleUpload(logosUpload, 'logo', '/api/v1/empresas'), asyncHandler(empresasApiController.update));
router.delete('/:id', requireDb, asyncHandler(empresasApiController.remove));

module.exports = router;
