const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function executeSqlFile(prisma, filename) {
  const filePath = path.join(__dirname, filename);
  if (!fs.existsSync(filePath)) {
    console.error(`Fichier non trouvé: ${filename}`);
    return;
  }
  
  const content = fs.readFileSync(filePath, 'utf8').trim();
  if (!content) return;
  
  // Diviser par lignes et exécuter chaque commande individuellement
  const commands = content
    .split(';')
    .map(cmd => cmd.trim())
    .filter(cmd => cmd.length > 0);

  for (const sql of commands) {
    if (!sql) continue;
    try {
      console.log(`Exécution: ${sql.substring(0, 50)}...`);
      await prisma.$executeRawUnsafe(sql);
    } catch (error) {
      console.error(`Erreur avec la commande: ${sql}`);
      throw error;
    }
  }
}

async function truncateDatabase() {
  const prisma = new PrismaClient();
  
  try {
    console.log('Connexion à la base de données...');
    await prisma.$connect();
    
    console.log('Début de la suppression des données...');
    
    // Liste des commandes SQL à exécuter dans l'ordre
    const sqlCommands = [
      'SET session_replication_role = \'replica\'',
      'TRUNCATE TABLE "Likes" CASCADE',
      'TRUNCATE TABLE "Images" CASCADE',
      'TRUNCATE TABLE "Favorites" CASCADE',
      'TRUNCATE TABLE "Reservations" CASCADE',
      'TRUNCATE TABLE "Loisirs" CASCADE',
      'TRUNCATE TABLE "Hotels" CASCADE',
      'TRUNCATE TABLE "Parcs_Jardins" CASCADE',
      'TRUNCATE TABLE "Marches" CASCADE',
      'TRUNCATE TABLE "Sites_Naturels" CASCADE',
      'TRUNCATE TABLE "Zones_Protegees" CASCADE',
      'TRUNCATE TABLE "Supermarches_Etablissement" CASCADE',
      'TRUNCATE TABLE "Etablissement_Touristique" CASCADE',
      'TRUNCATE TABLE "Lieu" CASCADE',
      'SET session_replication_role = \'origin\'',
      'SELECT setval(\'"Lieu_id_seq"\', 1, false)',
      'SELECT setval(\'"Images_id_image_seq"\', 1, false)',
      'SELECT setval(\'"Likes_id_like_seq"\', 1, false)',
      'SELECT setval(\'"Reservations_id_reservation_seq"\', 1, false)'
    ];

    // Exécuter chaque commande une par une
    for (const sql of sqlCommands) {
      try {
        console.log(`Exécution: ${sql.substring(0, 50)}...`);
        await prisma.$executeRawUnsafe(sql);
      } catch (error) {
        console.error(`Erreur avec la commande: ${sql}`);
        throw error;
      }
    }
    
    console.log('Base de données vidée avec succès (sauf la table User)');
  } catch (error) {
    console.error('Erreur lors de la suppression des données :', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Exécuter le script
truncateDatabase()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Erreur inattendue :', error);
    process.exit(1);
  });
