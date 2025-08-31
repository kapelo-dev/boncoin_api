const XLSX = require('xlsx');
const path = require('path');

// Lire le fichier Excel
const workbook = XLSX.readFile(path.join(__dirname, 'All data.xlsx'));

console.log('=== FEUILLES DISPONIBLES ===');
workbook.SheetNames.forEach((sheetName, index) => {
  console.log(`\n${index + 1}. ${sheetName}`);
  
  // Lire les 3 premières lignes de chaque feuille
  const sheet = workbook.Sheets[sheetName];
  const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null, blankrows: false });
  
  // Afficher les en-têtes (première ligne)
  if (jsonData.length > 0) {
    console.log('En-têtes:', jsonData[0]);
  }
  
  // Afficher un aperçu des données (2 premières lignes)
  if (jsonData.length > 1) {
    console.log('Aperçu des données:');
    console.log(jsonData[1]);
    if (jsonData.length > 2) {
      console.log(jsonData[2]);
    }
  }
  
  console.log('\n' + '-'.repeat(80));
});

console.log('\nAnalyse terminée.');
