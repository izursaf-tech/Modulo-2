/**
 * Google Apps Script - Backend para Administrador de Prompts
 * 
 * Este script actúa como base de datos y API para la aplicación.
 * Para desplegarlo:
 * 1. Abre tu Google Sheet.
 * 2. Ve a Extensiones > Apps Script.
 * 3. Reemplaza el código existente con este contenido.
 * 4. Guarda el proyecto (Ctrl + S).
 * 5. Ejecuta la función `setupDatabase` para crear las columnas.
 * 6. Haz clic en "Implementar" (Deploy) > "Nueva implementación".
 *    - Tipo: Aplicación web
 *    - Ejecutar como: Tú (tu cuenta de Google)
 *    - Quién tiene acceso: Cualquiera (para que el frontend pueda comunicarse)
 * 7. Copia la URL de la aplicación web y pégala en los Ajustes del Frontend.
 */

// Nombre de la hoja de cálculo que usaremos
var SHEET_NAME = "Prompts";

/**
 * Función para inicializar la base de datos (crear hoja y columnas)
 * Se puede ejecutar manualmente desde el editor de Apps Script.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  
  // Definir las columnas requeridas (Col1-Col4 solicitadas + Col5 ID para ABM seguro)
  var headers = ["Categoría", "Nombre prompt", "Prompt", "Ejemplos", "ID"];
  
  // Escribir los encabezados en la primera fila si está vacía o el primer campo está vacío
  if (sheet.getLastRow() <= 1 && sheet.getRange(1, 1).getValue() === "") {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground("#f3f4f6");
    sheet.setFrozenRows(1); // Congelar fila de encabezado
    return "Base de datos inicializada con éxito.";
  }
  
  return "La hoja ya estaba inicializada.";
}

/**
 * Manejador de peticiones GET
 * Retorna todos los prompts registrados en formato JSON.
 */
function doGet(e) {
  try {
    // Si se pasa ?action=setup, inicializar la base de datos
    if (e && e.parameter && e.parameter.action === 'setup') {
      var msg = setupDatabase();
      return jsonResponse({ success: true, message: msg });
    }
    
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME);
    
    if (!sheet) {
      return jsonResponse({ success: false, message: "La hoja '" + SHEET_NAME + "' no existe. Ejecuta el setup." });
    }
    
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      // Retornar lista vacía si solo está la fila de cabecera o está vacía
      return jsonResponse([]);
    }
    
    var data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
    var prompts = [];
    
    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      prompts.push({
        category: row[0],
        name: row[1],
        prompt: row[2],
        examples: row[3],
        id: row[4]
      });
    }
    
    return jsonResponse(prompts);
    
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  }
}

/**
 * Manejador de peticiones POST
 * Procesa las operaciones de inserción, actualización y borrado (ABM).
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ success: false, message: "Cuerpo de solicitud vacío." });
    }
    
    var payload = JSON.parse(e.postData.contents);
    var action = payload.action;
    var data = payload.data;
    
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME);
    
    if (!sheet) {
      setupDatabase();
      sheet = ss.getSheetByName(SHEET_NAME);
    }
    
    switch (action) {
      case 'create':
        return createPrompt(sheet, data);
      case 'update':
        return updatePrompt(sheet, data);
      case 'delete':
        return deletePrompt(sheet, data);
      case 'setup':
        var msg = setupDatabase();
        return jsonResponse({ success: true, message: msg });
      default:
        return jsonResponse({ success: false, message: "Acción no reconocida: " + action });
    }
    
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  }
}

/**
 * Inserta un nuevo prompt
 */
function createPrompt(sheet, data) {
  if (!data.category || !data.name || !data.prompt) {
    return jsonResponse({ success: false, message: "Campos obligatorios faltantes." });
  }
  
  // Generar un ID único basado en UUID o timestamp
  var id = Utilities.getUuid();
  
  // Fila a insertar: Categoría, Nombre, Prompt, Ejemplos, ID
  var newRow = [
    data.category,
    data.name,
    data.prompt,
    data.examples || "",
    id
  ];
  
  sheet.appendRow(newRow);
  
  return jsonResponse({
    success: true,
    message: "Prompt creado con éxito.",
    data: {
      category: data.category,
      name: data.name,
      prompt: data.prompt,
      examples: data.examples || "",
      id: id
    }
  });
}

/**
 * Modifica un prompt existente por ID
 */
function updatePrompt(sheet, data) {
  if (!data.id) {
    return jsonResponse({ success: false, message: "ID del prompt requerido para actualizar." });
  }
  
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return jsonResponse({ success: false, message: "La hoja está vacía." });
  }
  
  // Buscar la fila por el ID (columna 5)
  var ids = sheet.getRange(2, 5, lastRow - 1, 1).getValues();
  var rowIndex = -1;
  
  for (var i = 0; i < ids.length; i++) {
    if (ids[i][0] === data.id) {
      rowIndex = i + 2; // +2 porque los datos empiezan en la fila 2 (1-indexed y saltando cabecera)
      break;
    }
  }
  
  if (rowIndex === -1) {
    return jsonResponse({ success: false, message: "Prompt con ID '" + data.id + "' no encontrado." });
  }
  
  // Actualizar los valores en la fila encontrada
  // Columnas: 1:Categoría, 2:Nombre, 3:Prompt, 4:Ejemplos
  sheet.getRange(rowIndex, 1, 1, 4).setValues([[
    data.category,
    data.name,
    data.prompt,
    data.examples || ""
  ]]);
  
  return jsonResponse({
    success: true,
    message: "Prompt actualizado con éxito.",
    data: data
  });
}

/**
 * Elimina un prompt por ID
 */
function deletePrompt(sheet, data) {
  if (!data.id) {
    return jsonResponse({ success: false, message: "ID del prompt requerido para eliminar." });
  }
  
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return jsonResponse({ success: false, message: "La hoja está vacía." });
  }
  
  // Buscar la fila por el ID (columna 5)
  var ids = sheet.getRange(2, 5, lastRow - 1, 1).getValues();
  var rowIndex = -1;
  
  for (var i = 0; i < ids.length; i++) {
    if (ids[i][0] === data.id) {
      rowIndex = i + 2;
      break;
    }
  }
  
  if (rowIndex === -1) {
    return jsonResponse({ success: false, message: "Prompt con ID '" + data.id + "' no encontrado." });
  }
  
  // Eliminar la fila
  sheet.deleteRow(rowIndex);
  
  return jsonResponse({
    success: true,
    message: "Prompt eliminado con éxito.",
    id: data.id
  });
}

/**
 * Helper para retornar respuestas JSON con cabeceras de CORS adecuadas
 */
function jsonResponse(data) {
  var jsonString = JSON.stringify(data);
  return ContentService.createTextOutput(jsonString)
    .setMimeType(ContentService.MimeType.JSON);
}
