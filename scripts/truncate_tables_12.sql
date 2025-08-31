-- Réactiver les contraintes de clé étrangère
SET session_replication_role = 'origin';

-- Réinitialiser les séquences
SELECT setval('"Lieu_id_seq"', 1, false);
SELECT setval('"Images_id_image_seq"', 1, false);
SELECT setval('"Likes_id_like_seq"', 1, false);
SELECT setval('"Reservations_id_reservation_seq"', 1, false);
