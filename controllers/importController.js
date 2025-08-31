const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const prisma = require('../Libraries/prisma');

const uploadsDir = path.join(__dirname, '../uploads');

// Créer le répertoire uploads s'il n'existe pas
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Téléverser le fichier Excel
exports.uploadExcel = async (req, res) => {
  try {
    console.log('=== uploadExcel appelé ===');
    console.log('Fichier reçu:', {
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      path: req.file.path
    });

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'Aucun fichier téléchargé. Assurez-vous d\'utiliser le champ \'file\' pour l\'upload.'
      });
    }

    // Vérifier l'extension du fichier
    const fileExt = path.extname(req.file.originalname).toLowerCase();
    if (!['.xlsx', '.xls'].includes(fileExt)) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        success: false,
        error: 'Seuls les fichiers Excel sont autorisés (.xlsx, .xls)'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Fichier téléchargé avec succès',
      filePath: req.file.path,
      originalName: req.file.originalname,
      size: req.file.size
    });
  } catch (error) {
    console.error('Erreur lors du téléchargement du fichier:', error);
    res.status(500).json({
      success: false,
      error: 'Erreur lors du téléchargement du fichier',
      details: error.message
    });
  }
};

// Traiter le fichier Excel et insérer les données
exports.processExcel = async (req, res) => {
  try {
    const { filePath, sheetTypes } = req.body;

    if (!filePath) {
      return res.status(400).json({
        success: false,
        error: 'Chemin du fichier requis'
      });
    }

    if (!sheetTypes || Object.keys(sheetTypes).length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Les types de feuilles sont requis sous la forme { "NomFeuille1": "type1", "NomFeuille2": "type2" }'
      });
    }

    console.log('Types de feuilles reçus :', sheetTypes);

    // Vérifier si le fichier existe
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        error: 'Fichier non trouvé'
      });
    }

    // Lire le fichier Excel
    const workbook = XLSX.readFile(filePath);
    const results = {};
    const errors = [];

    // Parcourir chaque feuille du classeur
    for (const sheetName of workbook.SheetNames) {
      const type = sheetTypes[sheetName];
      if (!type) {
        console.warn(`Aucun type spécifié pour la feuille: ${sheetName}`);
        continue;
      }

      console.log(`Traitement de la feuille: ${sheetName} (type: ${type})`);

      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet);

      if (data.length === 0) {
        console.warn(`La feuille ${sheetName} est vide`);
        continue;
      }

      results[sheetName] = {
        total: data.length,
        success: 0,
        errors: 0,
        details: []
      };

      // Traiter chaque ligne de la feuille
      for (const [index, row] of data.entries()) {
        try {
          // Transformer les données selon le type
          const lieuData = transformData(row, type);
          console.log(`Données transformées pour la ligne ${index + 2} :`, {
            etabJour: lieuData.etabJour,
            nomLocalite: lieuData.nomLocalite,
            toiletteType: lieuData.toiletteType,
            etabAdresse: lieuData.etabAdresse,
            activiteCategorie: lieuData.activiteCategorie,
            etabCreationDate: lieuData.etabCreationDate,
            type: lieuData.type,
          });

          // Créer le lieu dans la base de données
          const result = await prisma.$transaction(async (tx) => {
            const [lieu] = await tx.$queryRaw`
              INSERT INTO "Lieu" (
                etab_images, region_nom, prefecture_nom, commune_nom, canton_nom, nom_localite,
                etab_nom, etab_jour, toilette_type, etab_adresse, type,
                description, activite_statut, activite_categorie, etab_creation_date,
                geometry, status
              ) VALUES (
                ${lieuData.etabImages || []}::text[],
                ${lieuData.regionNom},
                ${lieuData.prefectureNom},
                ${lieuData.communeNom},
                ${lieuData.cantonNom},
                ${lieuData.nomLocalite || null},
                ${lieuData.etabNom},
                ${lieuData.etabJour || []}::text[],
                ${lieuData.toiletteType || null},
                ${lieuData.etabAdresse || null},
                ${lieuData.type},
                ${lieuData.description || null},
                ${lieuData.activiteStatut || null},
                ${lieuData.activiteCategorie || null},
                ${lieuData.etabCreationDate || null},
                ST_GeomFromText(${lieuData.geometry}, 4326),
                ${lieuData.status ?? true}
              ) RETURNING id;
            `;

            // Créer l'enregistrement spécifique selon le type
            await createSpecificRecord(tx, lieu.id, lieuData.type, lieuData);

            results[sheetName].success++;
            results[sheetName].details.push({
              row: index + 2,
              status: 'success',
              id: lieu.id.toString()
            });
          });
        } catch (error) {
          console.error(`Erreur à la ligne ${index + 2} :`, error);
          results[sheetName].errors++;
          results[sheetName].details.push({
            row: index + 2,
            status: 'error',
            error: error.message
          });
          errors.push({
            sheet: sheetName,
            row: index + 2,
            error: error.message
          });
        }
      }
    }

    // Supprimer le fichier après traitement
    fs.unlinkSync(filePath);

    res.status(200).json({
      success: true,
      message: 'Traitement terminé',
      results,
      errors,
      summary: {
        totalSheets: Object.keys(results).length,
        totalProcessed: Object.values(results).reduce((sum, r) => sum + r.total, 0),
        totalSuccess: Object.values(results).reduce((sum, r) => sum + r.success, 0),
        totalErrors: Object.values(results).reduce((sum, r) => sum + r.errors, 0)
      }
    });
  } catch (error) {
    console.error('Erreur lors du traitement du fichier Excel:', error);
    res.status(500).json({
      success: false,
      error: 'Erreur lors du traitement du fichier Excel',
      details: error.message
    });
  }
};

// Fonction pour tronquer une chaîne si elle dépasse la longueur maximale
function truncateString(str, maxLength) {
  if (!str) return str;
  return str.length > maxLength ? str.substring(0, maxLength) : str;
}

// Fonction utilitaire pour récupérer une valeur avec des alternatives
function getValue(row, keys, defaultValue = '') {
  if (!row) return defaultValue;
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
      return row[key];
    }
  }
  return defaultValue;
}

// Fonction pour valider les données avant l'importation
function validateData(data, type) {
  const requiredFields = {
    all: ['regionNom', 'prefectureNom', 'communeNom', 'cantonNom', 'etabNom', 'geometry'],
    loisirs: ['etablissementType'],
    parcs: ['terrain'],
    marches: ['organisme', 'etabJour'],
    sites: ['typeSiteDeux', 'ministereTutelle', 'religion'],
    supermarches: ['etabJour', 'etabCreationDate'],
    zones: ['etabCreationDate'],
  };

  const missingFields = [];

  // Vérifier les champs communs
  for (const field of requiredFields.all) {
    if (!data[field]) {
      missingFields.push(field);
    }
  }

  // Vérifier les champs spécifiques au type
  if (requiredFields[type]) {
    for (const field of requiredFields[type]) {
      if (data[field] === undefined || data[field] === null || data[field] === '') {
        missingFields.push(field);
      }
    }
  }

  return missingFields;
}

// Fonction pour transformer les données Excel en format attendu par la base de données
function transformData(row, type) {
  // Mapper les noms de colonnes selon le type
  const baseData = {
    regionNom: truncateString(getValue(row, ['region_nom', 'region_nom_bdd']), 50) || 'Non spécifié',
    prefectureNom: truncateString(getValue(row, ['prefecture_nom', 'prefecture_nom_bdd']), 50) || 'Non spécifié',
    communeNom: truncateString(getValue(row, ['commune_nom', 'commune_nom_bdd']), 50) || 'Non spécifié',
    cantonNom: truncateString(getValue(row, ['canton_nom', 'canton_nom_bdd']), 100) || 'Non spécifié',
    nomLocalite: truncateString(getValue(row, ['nom_localite']), 100) || null,
    etabNom: truncateString(getValue(row, ['etab_nom', 'marche_nom']), 255) || 'Lieu sans nom',
    etabAdresse: truncateString(getValue(row, ['etab_adresse']), 255) || null,
    etabJour: (() => {
      let jours = getValue(row, ['etab_jour', 'jour']) || '';
      jours = jours.replace(/[{}]/g, '');
      return jours.split(',')
        .map(j => j.trim())
        .filter(Boolean)
        .map(j => j.charAt(0).toUpperCase() + j.slice(1).toLowerCase());
    })(),
    geometry: getValue(row, ['geometry']),
    type: type,
    status: true,
    etabImages: []
  };

  // Initialiser les champs spécifiques avec des valeurs par défaut
  let specificData = {
    etablissementType: null,
    toiletteType: truncateString(getValue(row, ['toilette_type']), 50) || null,
    terrain: null,
    activiteStatut: truncateString(getValue(row, ['activite_statut']), 50) || null,
    activiteCategorie: truncateString(getValue(row, ['activite_categorie']), 50) || null,
    organisme: null,
    typeSiteDeux: null,
    ministereTutelle: null,
    religion: null,
    etabCreationDate: getValue(row, ['etab_creation_date']) || null,
    description: null
  };

  // Assigner les valeurs spécifiques en fonction du type
  switch (type) {
    case 'loisirs':
      specificData.etablissementType = truncateString(getValue(row, ['etablissement_type']) || 'Autre', 50);
      break;
    case 'hotels':
      specificData.toiletteType = truncateString(getValue(row, ['toilette_type']), 50) || null;
      break;
    case 'parcs':
      specificData.terrain = truncateString(getValue(row, ['terrain']) || 'Non spécifié', 50);
      break;
    case 'marches':
      specificData.organisme = truncateString(getValue(row, ['organisme']) || 'Non spécifié', 50);
      baseData.etabJour = (() => {
        let jours = getValue(row, ['jour']) || '';
        jours = jours.replace(/[{}]/g, '');
        return jours.split(',')
          .map(j => j.trim())
          .filter(Boolean)
          .map(j => j.charAt(0).toUpperCase() + j.slice(1).toLowerCase());
      })();
      break;
    case 'sites':
      specificData.typeSiteDeux = truncateString(getValue(row, ['type_site_deux']) || 'Non spécifié', 50);
      specificData.ministereTutelle = truncateString(getValue(row, ['ministere_tutelle']) || 'Non spécifié', 50);
      specificData.religion = truncateString(getValue(row, ['religion']) || 'Néant', 50);
      break;
    case 'zones':
      specificData.etabCreationDate = getValue(row, ['etab_creation_date']) || null;
      break;
    case 'supermarches':
      specificData.etabCreationDate = getValue(row, ['etab_creation_date']) || null;
      break;
    case 'touristique':
      // Aucun champ supplémentaire pour l'instant
      break;
  }

  // Fusionner les données de base et les données spécifiques
  const transformedData = { ...baseData, ...specificData };

  // Valider les données
  const missingFields = validateData(transformedData, type);
  if (missingFields.length > 0) {
    throw new Error(`Champs obligatoires manquants : ${missingFields.join(', ')}`);
  }

  return transformedData;
}

// Fonction pour créer un enregistrement spécifique selon le type
async function createSpecificRecord(tx, lieuId, type, data) {
  const id = BigInt(lieuId);

  try {
    switch (type) {
      case 'loisirs':
        return await tx.loisirs.create({
          data: {
            id,
            etablissementType: truncateString(data.etablissementType || 'Autre', 50)
          }
        });

      case 'hotels':
        return await tx.hotels.create({
          data: { id }
        });

      case 'parcs':
        return await tx.parcs_Jardins.create({
          data: {
            id,
            terrain: truncateString(data.terrain || 'Non spécifié', 50)
          }
        });

      case 'marches':
        return await tx.marches.create({
          data: {
            id,
            organisme: truncateString(data.organisme || 'Non spécifié', 50)
          }
        });

      case 'sites':
        return await tx.Sites_Naturels.create({
          data: {
            id,
            typeSiteDeux: truncateString(data.typeSiteDeux || 'Non spécifié', 50),
            ministereTutelle: truncateString(data.ministereTutelle || 'Non spécifié', 50),
            religion: truncateString(data.religion || 'Néant', 50)
          }
        });

      case 'zones':
        return await tx.zones_Protegees.create({
          data: { id }
        });

      case 'supermarches':
        return await tx.supermarches_Etablissement.create({
          data: { id }
        });

      case 'touristique':
        return await tx.etablissement_Touristique.create({
          data: { id }
        });

      default:
        console.error(`Type de lieu non géré: ${type}`);
        return null;
    }
  } catch (error) {
    console.error(`Erreur lors de la création d'un enregistrement de type ${type}:`, error);
    return null;
  }
}
