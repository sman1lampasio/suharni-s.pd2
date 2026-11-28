/**
 * LenteraSMA — Google Apps Script Backend & Database Google Sheets
 * -----------------------------------------------------------------
 * Cara Deploy:
 * 1. Buka Google Sheets baru (https://sheets.new)
 * 2. Klik menu Extensions > Apps Script
 * 3. Hapus kode default, tempel seluruh kode ini, lalu simpan (Ctrl+S)
 * 4. Opsional: Buka Project Settings > Script Properties, tambahkan:
 *    - Property: API_SECRET  | Value: <token-rahasia-anda>
 * 5. Klik Deploy > New deployment > Type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 6. Salin Web App URL (https://script.google.com/macros/s/.../exec)
 *    dan tempel ke menu "Apps Script & Sheets" di Dashboard Guru LenteraSMA.
 */

var SHEETS_SCHEMA = {
  Users: ['id', 'role', 'name', 'identifier', 'className', 'email', 'createdAt'],
  Mapel: ['id', 'code', 'name', 'gradeLevel', 'teacherName', 'description', 'createdAt'],
  Kelas: ['id', 'name', 'gradeLevel', 'homeroomTeacher', 'academicYear', 'capacity'],
  Materi: ['id', 'title', 'subjectId', 'subjectName', 'className', 'type', 'fileUrl', 'fileName', 'summary', 'createdBy', 'createdAt', 'htmlContent'],
  Kuis: ['id', 'title', 'subjectId', 'subjectName', 'className', 'durationMinutes', 'passingScore', 'questionsJson', 'createdBy', 'createdAt'],
  HasilEvaluasi: ['id', 'studentId', 'studentName', 'studentNis', 'className', 'subjectId', 'subjectName', 'quizId', 'quizTitle', 'score', 'correctCount', 'totalQuestions', 'timeSpentSec', 'status', 'submittedAt']
};

function ensureSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetNames = Object.keys(SHEETS_SCHEMA);
  for (var i = 0; i < sheetNames.length; i++) {
    var name = sheetNames[i];
    var headers = SHEETS_SCHEMA[name];
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#F1F5F9');
      sheet.setFrozenRows(1);
    } else if (sheet.getLastColumn() < headers.length) {
      var existingCount = sheet.getLastColumn();
      for (var h = existingCount; h < headers.length; h++) {
        sheet.getRange(1, h + 1).setValue(headers[h]).setFontWeight('bold').setBackground('#F1F5F9');
      }
    }
  }
  return ss;
}

function verifySecret_(secret) {
  var expected = PropertiesService.getScriptProperties().getProperty('API_SECRET');
  if (!expected) return true;
  return secret === expected;
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function readSheetObjects_(sheet, headers) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  var rows = [];
  for (var r = 0; r < values.length; r++) {
    var obj = {};
    var empty = true;
    for (var c = 0; c < headers.length; c++) {
      var val = values[r][c];
      if (val !== '' && val !== null && val !== undefined) empty = false;
      obj[headers[c]] = val;
    }
    if (!empty) rows.push(obj);
  }
  return rows;
}

function safeCell_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'string' && v.length > 49000) return v.slice(0, 49000);
  return v;
}

function upsertRow_(sheet, headers, item) {
  var lastRow = sheet.getLastRow();
  var idVal = String(item.id || '');
  var rowData = headers.map(function(h) {
    return safeCell_(item[h]);
  });

  if (lastRow > 1 && idVal) {
    var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === idVal) {
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([rowData]);
        return 'updated';
      }
    }
  }
  sheet.appendRow(rowData);
  return 'inserted';
}

function replaceSheetRows_(sheet, headers, items) {
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }
  if (!items || items.length === 0) return 0;
  var matrix = items.map(function(item) {
    return headers.map(function(h) {
      return safeCell_(item[h]);
    });
  });
  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
  return matrix.length;
}

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    if (!verifySecret_(params.secret || '')) {
      return jsonResponse_({ ok: false, error: 'Unauthorized: secret mismatch' });
    }
    var ss = ensureSheets_();
    var action = params.action || 'ping';

    if (action === 'ping') {
      return jsonResponse_({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        sheets: Object.keys(SHEETS_SCHEMA),
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'getAll') {
      var data = {};
      var keys = Object.keys(SHEETS_SCHEMA);
      for (var i = 0; i < keys.length; i++) {
        var name = keys[i];
        data[name] = readSheetObjects_(ss.getSheetByName(name), SHEETS_SCHEMA[name]);
      }
      return jsonResponse_({ ok: true, spreadsheetName: ss.getName(), data: data });
    }

    if (params.sheet && SHEETS_SCHEMA[params.sheet]) {
      var list = readSheetObjects_(ss.getSheetByName(params.sheet), SHEETS_SCHEMA[params.sheet]);
      return jsonResponse_({ ok: true, sheet: params.sheet, rows: list });
    }

    return jsonResponse_({ ok: false, error: 'Unknown GET action' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    if (!verifySecret_(body.secret || '')) {
      return jsonResponse_({ ok: false, error: 'Unauthorized: secret mismatch' });
    }
    var ss = ensureSheets_();
    var action = body.action || '';

    if (action === 'init') {
      return jsonResponse_({
        ok: true,
        message: 'Semua sheet LenteraSMA siap digunakan',
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl()
      });
    }

    if (action === 'upsert' && body.sheet && SHEETS_SCHEMA[body.sheet] && body.item) {
      var status = upsertRow_(ss.getSheetByName(body.sheet), SHEETS_SCHEMA[body.sheet], body.item);
      return jsonResponse_({ ok: true, sheet: body.sheet, status: status });
    }

    if (action === 'delete' && body.sheet && SHEETS_SCHEMA[body.sheet] && body.id) {
      var sheet = ss.getSheetByName(body.sheet);
      var lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (var i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0]) === String(body.id)) {
            sheet.deleteRow(i + 2);
          }
        }
      }
      return jsonResponse_({ ok: true, deletedId: body.id });
    }

    if (action === 'syncAll' && body.payload) {
      var counts = {};
      var keys = Object.keys(SHEETS_SCHEMA);
      for (var k = 0; k < keys.length; k++) {
        var sheetName = keys[k];
        if (Array.isArray(body.payload[sheetName])) {
          counts[sheetName] = replaceSheetRows_(
            ss.getSheetByName(sheetName),
            SHEETS_SCHEMA[sheetName],
            body.payload[sheetName]
          );
        }
      }
      return jsonResponse_({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        syncedCounts: counts,
        timestamp: new Date().toISOString()
      });
    }

    return jsonResponse_({ ok: false, error: 'Invalid POST action or payload' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}
