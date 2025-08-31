const XLSX = require('xlsx');
const path = require('path');

console.log('Démarrage de l\'analyse...');

// Lire le fichier Excel
try {
  const workbook = XLSX.readFile(path.join(__dirname, 'All data.xlsx'));
  console.log('\n=== FEUILLES TROUVÉES ===');
  
  // Afficher les noms des feuilles
  workbook.SheetNames.forEach((sheetName, index) => {
    console.log(`\n${index + 1}. ${sheetName}`);
    
    // Lire uniquement les en-têtes (première ligne)
    const sheet = workbook.Sheets[sheetName];
    const firstRow = XLSX.utils.sheet_to_json(sheet, { 
      header: 1, 
      defval: '', 
      blankrows: false,
      range: '1:1' // Seulement la première ligne
    })[0] || [];
    
    // Afficher les en-têtes
    console.log('Colonnes:', firstRow.join(', '));
  });
  
  console.log('\n=== FIN DE L\'ANALYSE ===');
} catch (error) {
  console.error('Erreur lors de la lecture du fichier:', error.message);
}
