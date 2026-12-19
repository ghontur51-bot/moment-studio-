import express, { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { AppSettings, ColorAppSettings, SOCKET_EVENTS } from '../../shared/types';
import { BoothSessionEngine } from '../socket/sessionEngine';
import { pairingManager } from '../devices/phone/pairingManager';
import { printerService } from '../devices/printer/printerAdapter';
import {
  deleteSessionRecord,
  deleteSinglePhoto,
  getSessionRecord,
  isValidSafeSegment,
  listAllSessions,
  resolveInsideSessions,
} from '../storage/sessionStore';

export function createApiRouter(engine: BoothSessionEngine, io: import('socket.io').Server): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'moment-studio' });
  });

  router.get('/state', async (req, res) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    const snapshot = await engine.getSnapshot(origin);
    res.json(snapshot);
  });

  router.get('/pairing', async (req, res) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    const info = await pairingManager.getPairingInfo(origin);
    res.json({
      code: info.code,
      localUrls: info.localUrls,
      preferredUrl: info.preferredUrl,
      qrDataUrl: info.qrDataUrl,
      pairedPhoneId: info.pairedPhoneId,
      pairedAt: info.pairedAt,
    });
  });

  router.post('/pairing/regenerate', async (req, res) => {
    const info = await pairingManager.regenerate();
    io.emit(SOCKET_EVENTS.PHONE_DISCONNECTED, { reason: 'Pairing code regenerated' });
    await engine.broadcastState();
    const origin = `${req.protocol}://${req.get('host')}`;
    const refreshed = await pairingManager.getPairingInfo(origin);
    res.json({
      code: refreshed.code,
      localUrls: refreshed.localUrls,
      preferredUrl: refreshed.preferredUrl,
      qrDataUrl: refreshed.qrDataUrl,
      pairedPhoneId: info.pairedPhoneId,
    });
  });

  router.get('/settings', (_req, res) => {
    res.json(engine.getSettings());
  });

  router.put('/settings', async (req, res) => {
    try {
      const nextSettings = req.body as AppSettings;
      if (!nextSettings || typeof nextSettings !== 'object') {
        res.status(400).json({ error: 'Invalid settings payload' });
        return;
      }
      const snapshot = await engine.updateSettings(nextSettings);
      res.json(snapshot.settings);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update settings' });
    }
  });

  router.get('/color/settings', (_req, res) => {
    res.json(engine.getColorSettings());
  });

  router.put('/color/settings', async (req, res) => {
    try {
      const nextSettings = req.body as ColorAppSettings;
      if (!nextSettings || typeof nextSettings !== 'object') {
        res.status(400).json({ error: 'Invalid color settings payload' });
        return;
      }
      const snapshot = await engine.updateColorSettings(nextSettings);
      res.json(snapshot.colorSettings);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update color settings',
      });
    }
  });

  router.get('/sessions', (req, res) => {
    const all = listAllSessions();
    if (req.query.mode === 'color') {
      res.json(all.filter((s) => s.boothMode === 'color'));
      return;
    }
    if (req.query.mode === 'standard') {
      res.json(all.filter((s) => s.boothMode !== 'color'));
      return;
    }
    res.json(all);
  });

  router.get('/sessions/:sessionId', (req, res) => {
    const record = getSessionRecord(req.params.sessionId);
    if (!record) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    res.json(record);
  });

  router.post('/sessions/:sessionId/finalize', async (req, res) => {
    try {
      const { sessionId } = req.params;
      if (!isValidSafeSegment(sessionId)) {
        res.status(400).json({ error: 'Invalid session ID' });
        return;
      }
      const { finalDataUrl, thermalPrintDataUrl, printPdfDataUrl, processedFrames } = req.body as {
        finalDataUrl?: string;
        thermalPrintDataUrl?: string;
        printPdfDataUrl?: string;
        processedFrames?: Array<{ photoId: string; dataUrl: string }>;
      };
      if (!finalDataUrl || typeof finalDataUrl !== 'string') {
        res.status(400).json({ error: 'Missing final composition image' });
        return;
      }
      const snapshot = await engine.finalizeSessionComposition({
        sessionId,
        finalDataUrl,
        thermalPrintDataUrl,
        printPdfDataUrl,
        processedFrames,
      });
      res.json(snapshot);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to finalize composition' });
    }
  });

  router.delete('/sessions/:sessionId', (req, res) => {
    const deleted = deleteSessionRecord(req.params.sessionId);
    if (!deleted) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    res.json({ ok: true });
  });

  router.delete('/sessions/:sessionId/photos/:photoId', (req, res) => {
    const updated = deleteSinglePhoto(req.params.sessionId, req.params.photoId);
    if (!updated) {
      res.status(404).json({ error: 'Photo or session not found' });
      return;
    }
    res.json(updated);
  });

  // Safe static image serving strictly confined to /storage/sessions/<id>/<folder>/<file>
  router.get('/storage/sessions/:sessionId/:folder/:filename', (req, res) => {
    const { sessionId, folder, filename } = req.params;
    if (
      !isValidSafeSegment(sessionId) ||
      !['originals', 'processed', 'final'].includes(folder) ||
      !/^[a-zA-Z0-9_.-]{1,120}$/.test(filename)
    ) {
      res.status(400).json({ error: 'Invalid file request' });
      return;
    }

    try {
      const filePath = resolveInsideSessions(sessionId, folder, filename);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'File not found' });
        return;
      }
      if (req.query.download === '1') {
        res.download(filePath, path.basename(filePath));
      } else {
        res.sendFile(filePath);
      }
    } catch {
      res.status(403).json({ error: 'Forbidden path' });
    }
  });

  // Printer adapter endpoints
  router.get('/printer/status', (_req, res) => {
    res.json(printerService.getStatus());
  });

  router.post('/printer/connect', async (req, res) => {
    const status = await printerService.connect(req.body);
    io.emit(SOCKET_EVENTS.PRINTER_STATUS, status);
    await engine.broadcastState();
    res.json(status);
  });

  router.post('/printer/disconnect', async (_req, res) => {
    const status = await printerService.disconnect();
    io.emit(SOCKET_EVENTS.PRINTER_STATUS, status);
    await engine.broadcastState();
    res.json(status);
  });

  router.post('/printer/test-print', async (_req, res) => {
    const job = await printerService.testPrint();
    const status = printerService.getStatus();
    io.emit(SOCKET_EVENTS.PRINTER_STATUS, status);
    res.json({ job, status });
  });

  router.post('/printer/reprint/:sessionId', async (req, res) => {
    const record = getSessionRecord(req.params.sessionId);
    if (!record) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    const settings = engine.getSettings();
    const job = await printerService.print({
      sessionId: record.id,
      title: `${record.filterName || record.layoutName} — ${record.eventTitle}`,
      imagePath: record.thermalPrintUrl ?? record.finalCompositionUrl ?? null,
      copies: settings.printer.copies,
      paperWidthMm: settings.printer.paperWidthMm,
      printDensity: settings.printer.printDensity,
    });
    const status = printerService.getStatus();
    io.emit(SOCKET_EVENTS.PRINTER_STATUS, status);
    res.json({ job, status });
  });

  return router;
}
