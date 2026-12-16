'use strict';
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const config = require('../src/config');
const upload = require('../src/middleware/upload');
const { http } = require('./helpers/context');

test.each([['platosUpload', 'nextPlatoId', 'PLA'], ['logosUpload', 'nextEmpresaId', 'LOC']])('nombres seguros con ID de ruta, secuencia y fallback: %s', (name, nextId, prefix) => {
  const uploader = upload[name];
  for (const [req, expected] of [
    [{ params: { id: prefix + '001' } }, prefix + '001'],
    [{ params: {}, [nextId]: prefix + '002' }, prefix + '002'],
    [{ params: {} }, prefix + '000'],
    [{ get params() { throw new Error('no params'); } }, 'ARCHIVO']
  ]) {
    const cb = jest.fn();
    uploader.storage.getFilename(req, { originalname: '../mi foto.PNG' }, cb);
    expect(cb).toHaveBeenCalledWith(null, `${expected}_mi_foto.png`);
  }
});
test.each([
  [{ originalname: 'foto.PNG', mimetype: 'image/png' }, true],
  [{ originalname: 'foto.exe', mimetype: 'image/png' }, false],
  [{ originalname: 'foto.png', mimetype: 'text/plain' }, false],
  [{ mimetype: 'image/png' }, false]
])('filtro de archivos %j', (file, accepted) => {
  const cb = jest.fn();
  upload.logosUpload.fileFilter({}, file, cb);
  if (accepted) expect(cb).toHaveBeenCalledWith(null, true);
  else expect(cb).toHaveBeenCalledWith(expect.objectContaining({ status: 400, expose: true }));
});
test('eliminación de archivos es segura y tolera ENOENT y permisos de disco', async () => {
  const file = path.join(config.uploadsDir, 'test.png');
  fs.writeFileSync(file, 'test');
  await upload.removeUploadedFile({ path: file });
  expect(fs.existsSync(file)).toBe(false);
  await upload.removeUploadedFile({ path: file });
  await upload.removeUploadedFile({});
  const unlink = jest.spyOn(fs.promises, 'unlink').mockRejectedValue(Object.assign(new Error('permiso'), { code: 'EACCES' }));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await upload.removeUploadedFile({ path: file });
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('permiso'));
  unlink.mockClear();
  for (const input of [null, '/other/a.png', '/Uploads/../secreto', '/Uploads/']) await upload.removeUploadByRelativePath(input);
  expect(unlink).not.toHaveBeenCalled();
  await upload.removeUploadByRelativePath('/Uploads/test.png');
  expect(unlink).toHaveBeenCalledWith(file);
  expect(warn).toHaveBeenCalledTimes(2);
  unlink.mockRejectedValue(Object.assign(new Error('ausente'), { code: 'ENOENT' }));
  await upload.removeUploadByRelativePath('/Uploads/test.png');
  expect(warn).toHaveBeenCalledTimes(2);
  unlink.mockResolvedValue(undefined);
  await upload.removeUploadByRelativePath('/Uploads/test.png');
});
test.each([
  [new Error('tipo inválido'), '/form', 'session', '/form', 'tipo inválido'],
  [new multer.MulterError('LIMIT_FILE_SIZE'), () => '/form', 'session', '/form', 'El archivo supera'],
  [{}, undefined, 'none', '/anterior', 'No se pudo'],
  [{}, undefined, 'no-flash', '/', 'No se pudo']
])('upload transforma error y redirige %j', (error, resolver, sessionMode, expected, message) => {
  const { req, res, next } = http();
  if (sessionMode === 'none') { req.session = null; req.get.mockReturnValue('/anterior'); }
  if (sessionMode === 'no-flash') req.flash = null;
  const uploader = { single: jest.fn(() => (_req, _res, cb) => cb(error)) };
  upload.handleUpload(uploader, 'foto', resolver)(req, res, next);
  expect(uploader.single).toHaveBeenCalledWith('foto');
  expect(res.redirect).toHaveBeenCalledWith(expected);
  if (sessionMode === 'session') expect(req.flash).toHaveBeenCalledWith('error', expect.stringContaining(message));
  expect(next).not.toHaveBeenCalled();
});
