/* Données sources du résultat enquêté : le compteur « places libres » de la prochaine
   visite guidée du Musée des réussites de l'Humanité (sujet national 2026).
   Pour brancher l'enquête sur un autre projet, il suffit de remplacer cet objet
   (même forme : une capacité + une liste de réservations). */
window.DD_SOURCE = {
  titre: "Visite guidée « 2006 → 2046 » — samedi 14 h, auditorium du musée",
  musee: "Musée des réussites de l'Humanité",
  capacite: 40,
  // Règle de calcul affichée par l'application d'origine (volontairement naïve)
  regleAffichee: "places libres = capacité − nombre de lignes de réservation",
  regleCorrigee: "places libres = capacité − nombre de réservations VALIDES (une par personne, non annulée, complète)",
  reservations: [
    { id: "R-001", nom: "Inès Martin",      email: "ines.martin@mail.fr",     statut: "confirmée", heure: "2026-12-01 09:02:11" },
    { id: "R-002", nom: "Hugo Bernard",     email: "hugo.b@mail.fr",          statut: "confirmée", heure: "2026-12-01 09:05:47" },
    { id: "R-003", nom: "Aya Diallo",       email: "aya.diallo@mail.fr",      statut: "confirmée", heure: "2026-12-01 09:11:02" },
    { id: "R-004", nom: "Lucas Petit",      email: "lucas.petit@mail.fr",     statut: "confirmée", heure: "2026-12-01 09:30:15" },
    { id: "R-005", nom: "Mariam Sy",        email: "mariam.sy@mail.fr",       statut: "confirmée", heure: "2026-12-01 10:01:33" },
    { id: "R-006", nom: "Nathan Roux",      email: "nathan.roux@mail.fr",     statut: "confirmée", heure: "2026-12-01 10:12:09" },
    { id: "R-007", nom: "Léa Fontaine",     email: "lea.fontaine@mail.fr",    statut: "confirmée", heure: "2026-12-01 10:40:51" },
    { id: "R-008", nom: "Omar Benali",      email: "omar.benali@mail.fr",     statut: "confirmée", heure: "2026-12-01 11:03:27" },
    { id: "R-009", nom: "Chloé Garnier",    email: "chloe.garnier@mail.fr",   statut: "confirmée", heure: "2026-12-01 11:20:44" },
    { id: "R-010", nom: "Yanis Moreau",     email: "yanis.moreau@mail.fr",    statut: "confirmée", heure: "2026-12-01 12:15:00" },
    { id: "R-011", nom: "Sarah Leroy",      email: "sarah.leroy@mail.fr",     statut: "annulée",   heure: "2026-12-01 12:48:31" },
    { id: "R-012", nom: "Adam Faure",       email: "adam.faure@mail.fr",      statut: "confirmée", heure: "2026-12-01 13:02:18" },
    { id: "R-013", nom: "Jade Lambert",     email: "jade.lambert@mail.fr",    statut: "confirmée", heure: "2026-12-01 14:26:05" },
    { id: "R-014", nom: "Malik Ndiaye",     email: "malik.ndiaye@mail.fr",    statut: "confirmée", heure: "2026-12-01 15:09:40" },
    { id: "R-015", nom: "Emma Chevalier",   email: "emma.chevalier@mail.fr",  statut: "confirmée", heure: "2026-12-01 16:33:12" },
    { id: "R-016", nom: "Théo Girard",      email: "theo.girard@mail.fr",     statut: "confirmée", heure: "2026-12-01 17:45:58" },
    { id: "R-017", nom: "Fatou Kane",       email: "fatou.kane@mail.fr",      statut: "confirmée", heure: "2026-12-02 08:14:20" },
    { id: "R-018", nom: "Fatou Kane",       email: " Fatou.Kane@mail.fr ",    statut: "confirmée", heure: "2026-12-02 08:14:24" },
    { id: "R-019", nom: "Louis Mercier",    email: "louis.mercier@mail.fr",   statut: "confirmée", heure: "2026-12-02 09:51:03" },
    { id: "R-020", nom: "Zoé Blanc",        email: "zoe.blanc@mail.fr",       statut: "confirmée", heure: "2026-12-02 10:22:47" },
    { id: "R-021", nom: "",                 email: "",                        statut: "confirmée", heure: "2026-12-02 10:23:00" },
    { id: "R-022", nom: "Rayan Haddad",     email: "rayan.haddad@mail.fr",    statut: "confirmée", heure: "2026-12-02 11:37:19" },
    { id: "R-023", nom: "Manon Perrin",     email: "manon.perrin@mail.fr",    statut: "confirmée", heure: "2026-12-02 13:08:36" },
    { id: "R-024", nom: "Ibrahim Touré",    email: "ibrahim.toure@mail.fr",   statut: "confirmée", heure: "2026-12-02 14:55:21" },
    { id: "R-025", nom: "Camille Robin",    email: "camille.robin@mail.fr",   statut: "confirmée", heure: "2026-12-02 16:17:09" },
    { id: "R-026", nom: "Noah Clément",     email: "noah.clement@mail.fr",    statut: "confirmée", heure: "2026-12-02 18:40:52" },
    { id: "R-027", nom: "Lina Bouchard",    email: "lina.bouchard@mail.fr",   statut: "confirmée", heure: "2026-12-03 07:59:14" },
    { id: "R-028", nom: "Samuel Gauthier",  email: "samuel.gauthier@mail.fr", statut: "confirmée", heure: "2026-12-03 08:30:02" }
  ]
};
