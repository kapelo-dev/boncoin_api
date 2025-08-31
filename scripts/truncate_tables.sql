-- Désactiver temporairement les contraintes de clé étrangère
SET session_replication_role = 'replica';

-- Vider les tables dans l'ordre inverse des dépendances
TRUNCATE TABLE "Likes" CASCADE;
TRUNCATE TABLE "Images" CASCADE;
TRUNCATE TABLE "Favorites" CASCADE;
TRUNCATE TABLE "Reservations" CASCADE;
TRUNCATE TABLE "Loisirs" CASCADE;
TRUNCATE TABLE "Hotels" CASCADE;
TRUNCATE TABLE "Parcs_Jardins" CASCADE;
TRUNCATE TABLE "Marches" CASCADE;
TRUNCATE TABLE "Sites_Naturels" CASCADE;
TRUNCATE TABLE "Zones_Protegees" CASCADE;
TRUNCATE TABLE "Supermarches_Etablissement" CASCADE;
TRUNCATE TABLE "Etablissement_Touristique" CASCADE;
TRUNCATE TABLE "Lieu" CASCADE;

-- Réactiver les contraintes de clé étrangère
SET session_replication_role = 'origin';

-- Réinitialiser les séquences
SELECT setval('"Lieu_id_seq"', 1, false);
SELECT setval('"Images_id_image_seq"', 1, false);
SELECT setval('"Likes_id_like_seq"', 1, false);
SELECT setval('"Reservations_id_reservation_seq"', 1, false);
