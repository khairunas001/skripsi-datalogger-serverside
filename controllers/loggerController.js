const { Op } = require('sequelize');
const { logger_pv_sv } = require('../models');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;
const ISO_WITH_ZONE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;

function normalizeTime(value) {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(TIME_RE);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  const ss = Number(match[3] || 0);
  if (hh > 23 || mm > 59 || ss > 59) return null;
  return `${match[1]}:${match[2]}:${String(ss).padStart(2, '0')}`;
}

function parseIsoUtc(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!ISO_WITH_ZONE_RE.test(trimmed)) return null;
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Legacy tanggal/waktu inputs are interpreted as UTC after this migration.
function buildLegacyUtc(tanggal, waktu) {
  if (typeof tanggal !== 'string' || !DATE_RE.test(tanggal)) return null;
  const normalized = normalizeTime(waktu);
  if (!normalized) return null;
  return parseIsoUtc(`${tanggal}T${normalized}Z`);
}

function payloadFromRecordedAt(recordedAt) {
  const iso = recordedAt.toISOString();
  return {
    tanggal: iso.slice(0, 10),
    waktu: iso.slice(11, 19)
  };
}

class LoggerController {

  // Mendapatkan 30 data logger terakhir
  static async getLogger(req, res) {
    try {
      const loggers = await logger_pv_sv.findAll({
        order: [['recorded_at', 'DESC'], ['id', 'DESC']],
        limit: 30
      });

      if (loggers.length > 0) {
        res.status(200).json({ status: 'success', data: loggers });
      } else {
        res.status(404).json({ status: 'success', message: 'No logs found' });
      }
    } catch (err) {
      console.error('Error fetching logs:', err);
      res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
  }

  // Mendapatkan Sv dan Pv terakhir
  static async getCurrentSvAndPv(req, res) {
    try {
      const loggers = await logger_pv_sv.findAll({
        order: [['recorded_at', 'DESC'], ['id', 'DESC']],
        limit: 1
      });

      if (loggers.length > 0) {
        res.status(200).json({ status: 'success', data: loggers });
      } else {
        res.status(404).json({ status: 'success', message: 'No logs found' });
      }
    } catch (err) {
      console.error('Error fetching current values:', err);
      res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
  }

  // Mendapatkan data logger berdasarkan tanggal UTC (YYYY-MM-DD)
  static async getLogsByDate(req, res) {
    const { tanggal } = req.query;

    if (!tanggal) {
      return res.status(400).json({ status: 'error', message: 'Bad Request: Missing date parameter' });
    }

    try {
      const logs = await logger_pv_sv.findAll({
        where: { tanggal },
        order: [['recorded_at', 'DESC'], ['id', 'DESC']]
      });

      if (logs.length > 0) {
        res.status(200).json({ status: 'success', data: logs });
      } else {
        res.status(404).json({ status: 'success', message: 'No logs found for the specified date' });
      }
    } catch (err) {
      console.error('Error fetching logs by date:', err);
      res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
  }

  // Mendapatkan data logger berdasarkan waktu UTC (HH:MM:SS)
  static async getLogsByTime(req, res) {
    const { waktu } = req.query;

    if (!waktu) {
      return res.status(400).json({ status: 'error', message: 'Bad Request: Missing time parameter' });
    }

    try {
      const logs = await logger_pv_sv.findAll({
        where: { waktu },
        order: [['recorded_at', 'DESC'], ['id', 'DESC']]
      });

      if (logs.length > 0) {
        res.status(200).json({ status: 'success', data: logs });
      } else {
        res.status(404).json({ status: 'success', message: 'No logs found for the specified time' });
      }
    } catch (err) {
      console.error('Error fetching logs by time:', err);
      res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
  }

  // Mendapatkan data logger berdasarkan rentang waktu UTC (start/end ISO 8601)
  // Fallback legacy: tanggal + waktu_awal + waktu_akhir (ditafsirkan sebagai UTC).
  static async getLogsByDateAndTimeRange(req, res) {
    const { start, end, tanggal, waktu_awal, waktu_akhir } = req.query;

    let rangeStart = null;
    let rangeEnd = null;

    if (start !== undefined || end !== undefined) {
      if (!start || !end) {
        return res.status(400).json({
          status: 'error',
          message: 'Bad Request: Missing required parameters: start and end'
        });
      }
      rangeStart = parseIsoUtc(start);
      rangeEnd = parseIsoUtc(end);
      if (!rangeStart || !rangeEnd) {
        return res.status(400).json({
          status: 'error',
          message: 'Bad Request: start and end must be ISO 8601 timestamps with timezone (e.g. 2026-12-30T07:10:00Z)'
        });
      }
    } else if (tanggal && waktu_awal && waktu_akhir) {
      rangeStart = buildLegacyUtc(tanggal, waktu_awal);
      rangeEnd = buildLegacyUtc(tanggal, waktu_akhir);
      if (!rangeStart || !rangeEnd) {
        return res.status(400).json({
          status: 'error',
          message: 'Bad Request: Invalid tanggal or waktu parameters'
        });
      }
    } else {
      return res.status(400).json({
        status: 'error',
        message: 'Bad Request: Missing required parameters: start and end'
      });
    }

    if (rangeStart > rangeEnd) {
      return res.status(400).json({
        status: 'error',
        message: 'Bad Request: start must be before or equal to end'
      });
    }

    try {
      const logs = await logger_pv_sv.findAll({
        where: {
          recorded_at: {
            [Op.between]: [rangeStart, rangeEnd]
          }
        },
        order: [['recorded_at', 'ASC'], ['id', 'ASC']]
      });

      if (logs.length > 0) {
        res.status(200).json({ status: 'success', data: logs });
      } else {
        res.status(404).json({ status: 'success', message: 'No logs found for the specified date and time range' });
      }
    } catch (err) {
      console.error('Error fetching logs by date and time range:', err);
      res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
  }

  // Menambahkan data logger. Kirim recorded_at (ISO 8601 UTC) atau legacy tanggal/waktu (UTC).
  static async add(req, res) {
    const { tanggal, waktu, suhu, sv } = req.body;

    try {
      if (suhu === undefined || sv === undefined) {
        return res.status(400).json({ status: 'error', message: 'Bad Request: Missing fields' });
      }

      let recordedAt = null;
      if (req.body.recorded_at !== undefined) {
        recordedAt = parseIsoUtc(req.body.recorded_at);
        if (!recordedAt) {
          return res.status(400).json({
            status: 'error',
            message: 'Bad Request: recorded_at must be an ISO 8601 timestamp with timezone (e.g. 2026-12-30T07:10:00Z)'
          });
        }
      } else if (tanggal && waktu) {
        recordedAt = buildLegacyUtc(tanggal, waktu);
        if (!recordedAt) {
          return res.status(400).json({
            status: 'error',
            message: 'Bad Request: Invalid tanggal or waktu'
          });
        }
      } else {
        return res.status(400).json({
          status: 'error',
          message: 'Bad Request: Missing fields: recorded_at'
        });
      }

      const legacy = payloadFromRecordedAt(recordedAt);
      const result = await logger_pv_sv.create({
        tanggal: legacy.tanggal,
        waktu: legacy.waktu,
        recorded_at: recordedAt,
        suhu,
        sv
      });

      res.status(201).json({ status: 'success', message: 'Log added successfully', data: result });
    } catch (err) {
      console.error('Error adding new log:', err);
      res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
  }

  // Menghapus data logger berdasarkan id data
  static async deleteLogger(req, res) {
    const { id } = req.params;

    try {
      const deleted = await logger_pv_sv.destroy({
        where: { id }
      });

      if (deleted) {
        res.status(200).json({ status: 'success', message: 'Data deleted successfully' });
      } else {
        res.status(404).json({ status: 'error', message: 'Data not found' });
      }
    } catch (err) {
      console.error('Error deleting log:', err);
      res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
  }
}

module.exports = LoggerController;
