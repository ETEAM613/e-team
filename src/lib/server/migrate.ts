import { execute, query } from "./db";
import { TEACHERS } from "@/lib/data";
import { fromLegacy } from "@/lib/subjects";

// Migrations de la base : exécutées automatiquement au démarrage du serveur
// (voir src/instrumentation.ts). Chaque étape ne s'exécute qu'une seule fois.
// Pour faire évoluer la base, AJOUTER une étape à la fin, ne jamais modifier les anciennes.

const MIGRATIONS: { id: string; sql: string[]; run?: () => Promise<void> }[] = [
  {
    id: "001_comptes",
    sql: [
      `CREATE TABLE IF NOT EXISTS users (
        id CHAR(36) PRIMARY KEY,
        email VARCHAR(190) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        first_name VARCHAR(80) NOT NULL,
        last_name VARCHAR(80) NOT NULL,
        gender ENUM('homme','femme') NOT NULL,
        role ENUM('eleve','parent','enseignant','admin') NOT NULL DEFAULT 'eleve',
        status ENUM('active','suspended') NOT NULL DEFAULT 'active',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS sessions (
        token_hash CHAR(64) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (user_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS password_resets (
        token_hash CHAR(64) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        expires_at DATETIME NOT NULL,
        used_at DATETIME NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS children (
        id CHAR(36) PRIMARY KEY,
        parent_id CHAR(36) NOT NULL,
        first_name VARCHAR(80) NOT NULL,
        age TINYINT UNSIGNED NOT NULL,
        gender ENUM('garcon','fille') NOT NULL,
        level VARCHAR(40) NOT NULL DEFAULT 'Débutant',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (parent_id),
        FOREIGN KEY (parent_id) REFERENCES users(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS teacher_profiles (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NULL UNIQUE,
        slug VARCHAR(120) NOT NULL UNIQUE,
        display_name VARCHAR(120) NOT NULL,
        title VARCHAR(160) NOT NULL DEFAULT '',
        gender ENUM('homme','femme') NOT NULL,
        accepts TEXT NOT NULL,
        subjects TEXT NOT NULL,
        languages TEXT NOT NULL,
        levels TEXT NOT NULL,
        available TEXT NOT NULL,
        experience TEXT NOT NULL,
        headline VARCHAR(200) NOT NULL DEFAULT '',
        bio TEXT NOT NULL,
        country VARCHAR(80) NOT NULL DEFAULT '',
        status ENUM('draft','pending','approved','rejected') NOT NULL DEFAULT 'draft',
        admin_note VARCHAR(500) NULL,
        available_now TINYINT(1) NOT NULL DEFAULT 0,
        rating DECIMAL(2,1) NOT NULL DEFAULT 0,
        reviews INT NOT NULL DEFAULT 0,
        lessons INT NOT NULL DEFAULT 0,
        students INT NOT NULL DEFAULT 0,
        gradient VARCHAR(80) NOT NULL DEFAULT 'from-violet-500 to-indigo-600',
        is_demo TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX (status, gender),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
  },
  {
    id: "002_messagerie",
    sql: [
      `CREATE TABLE IF NOT EXISTS conversations (
        id CHAR(36) PRIMARY KEY,
        student_id CHAR(36) NOT NULL,
        teacher_profile_id CHAR(36) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_message_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_pair (student_id, teacher_profile_id),
        INDEX (teacher_profile_id),
        FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (teacher_profile_id) REFERENCES teacher_profiles(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS messages (
        id CHAR(36) PRIMARY KEY,
        conversation_id CHAR(36) NOT NULL,
        sender_id CHAR(36) NOT NULL,
        body TEXT NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        read_at DATETIME NULL,
        INDEX (conversation_id, created_at),
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
        FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
  },
  {
    // SOS : l'enseignant choisit s'il participe (available_now = « participe au SOS »),
    // l'élève lance une demande envoyée à tous les enseignants SOS de son genre.
    id: "003_sos",
    sql: [
      `ALTER TABLE users ADD COLUMN sos_opt_in TINYINT(1) NOT NULL DEFAULT 0`,
      `CREATE TABLE IF NOT EXISTS sos_requests (
        id CHAR(36) PRIMARY KEY,
        student_id CHAR(36) NOT NULL,
        gender ENUM('homme','femme') NOT NULL,
        question VARCHAR(1000) NOT NULL,
        status ENUM('open','taken','cancelled') NOT NULL DEFAULT 'open',
        teacher_user_id CHAR(36) NULL,
        conversation_id CHAR(36) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        taken_at DATETIME NULL,
        INDEX (status, gender, created_at),
        INDEX (student_id),
        FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
  },
  {
    // Réservation : disponibilités hebdomadaires (par heure, dans le fuseau de l'enseignant) et cours réservés.
    id: "004_reservations",
    sql: [
      `ALTER TABLE teacher_profiles ADD COLUMN timezone VARCHAR(64) NOT NULL DEFAULT 'Europe/Paris'`,
      `CREATE TABLE IF NOT EXISTS teacher_availability (
        teacher_profile_id CHAR(36) NOT NULL,
        weekday TINYINT UNSIGNED NOT NULL,
        hour TINYINT UNSIGNED NOT NULL,
        PRIMARY KEY (teacher_profile_id, weekday, hour),
        FOREIGN KEY (teacher_profile_id) REFERENCES teacher_profiles(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS lessons (
        id CHAR(36) PRIMARY KEY,
        teacher_profile_id CHAR(36) NOT NULL,
        student_id CHAR(36) NOT NULL,
        child_id CHAR(36) NULL,
        starts_at DATETIME NOT NULL,
        duration_min SMALLINT UNSIGNED NOT NULL,
        subject VARCHAR(80) NULL,
        status ENUM('booked','cancelled') NOT NULL DEFAULT 'booked',
        is_trial TINYINT(1) NOT NULL DEFAULT 0,
        student_timezone VARCHAR(64) NOT NULL DEFAULT 'Europe/Paris',
        cancelled_by CHAR(36) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (teacher_profile_id, starts_at),
        INDEX (student_id, starts_at),
        FOREIGN KEY (teacher_profile_id) REFERENCES teacher_profiles(id) ON DELETE CASCADE,
        FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
  },
  {
    // Déroulement des cours : moyen choisi (vidéo e-team, WhatsApp, téléphone) et suivi pour la comptabilité.
    id: "005_suivi_cours",
    sql: [
      `ALTER TABLE teacher_profiles ADD COLUMN call_modes VARCHAR(60) NOT NULL DEFAULT '["video"]'`,
      `ALTER TABLE teacher_profiles ADD COLUMN phone VARCHAR(30) NULL`,
      `ALTER TABLE lessons ADD COLUMN mode ENUM('video','whatsapp','phone') NULL`,
      `ALTER TABLE lessons ADD COLUMN started_at DATETIME NULL`,
      `ALTER TABLE lessons ADD COLUMN daily_room VARCHAR(120) NULL`,
      `ALTER TABLE lessons ADD COLUMN video_minutes SMALLINT UNSIGNED NULL`,
      `ALTER TABLE lessons ADD COLUMN teacher_outcome ENUM('done','early','student_absent','teacher_absent') NULL`,
      `ALTER TABLE lessons ADD COLUMN teacher_minutes SMALLINT UNSIGNED NULL`,
      `ALTER TABLE lessons ADD COLUMN student_outcome ENUM('done','early','student_absent','teacher_absent') NULL`,
      `ALTER TABLE lessons ADD COLUMN student_minutes SMALLINT UNSIGNED NULL`,
    ],
  },
  {
    // Plus de type « Parent » : tout élève peut ajouter ses enfants depuis son compte.
    id: "006_sans_role_parent",
    sql: [`UPDATE users SET role = 'eleve' WHERE role = 'parent'`],
  },
  {
    // Calendrier daté : un jour précis peut remplacer la semaine type (heures en plus, en moins, ou journée bloquée).
    id: "008_calendrier_date",
    sql: [
      `CREATE TABLE IF NOT EXISTS availability_days (
        teacher_profile_id CHAR(36) NOT NULL,
        day DATE NOT NULL,
        hours VARCHAR(120) NOT NULL,
        PRIMARY KEY (teacher_profile_id, day),
        FOREIGN KEY (teacher_profile_id) REFERENCES teacher_profiles(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
  },
  {
    // Nouveau catalogue de matières (hommes / femmes / enfants, avec sous-choix) et « enfants : oui/non ».
    // Un homme qui enseigne aux enfants enseigne aux garçons ; une femme, aux filles.
    id: "007_catalogue_matieres",
    sql: [],
    run: async () => {
      const rows = await query<{ id: string; slug: string; is_demo: number; gender: "homme" | "femme"; accepts: string; subjects: string }>(
        "SELECT id, slug, is_demo, gender, accepts, subjects FROM teacher_profiles",
      );
      for (const r of rows) {
        const parse = (j: string) => {
          try {
            const v = JSON.parse(j);
            return Array.isArray(v) ? (v as string[]) : [];
          } catch {
            return [];
          }
        };
        const accepts = parse(r.accepts);
        const kids = accepts.includes("garcon") || accepts.includes("fille");
        const newAccepts = kids ? [r.gender, r.gender === "homme" ? "garcon" : "fille"] : [r.gender];
        const demo = r.is_demo ? TEACHERS.find((t) => t.id === r.slug) : undefined;
        const subjects = demo ? demo.subjects : fromLegacy(parse(r.subjects), r.gender, kids);
        await execute("UPDATE teacher_profiles SET accepts = ?, subjects = ? WHERE id = ?", [JSON.stringify(newAccepts), JSON.stringify(subjects), r.id]);
      }
    },
  },
  {
    // Lieu de vie de l'élève (horaires de Chabbat et des fêtes de son pays)
    id: "009_lieu_eleve",
    sql: [`ALTER TABLE users ADD COLUMN timezone VARCHAR(64) NOT NULL DEFAULT 'Europe/Paris'`],
  },
  {
    // Modèle associatif : après le premier cours, l'élève choisit « Je parraine » (niveau ×1 à ×5)
    // ou « Je me fais parrainer » (liste d'attente, heures accordées par l'admin). Cagnottes de dons.
    id: "010_parrainage",
    sql: [
      `ALTER TABLE users ADD COLUMN engagement ENUM('none','sponsor','waiting','sponsored') NOT NULL DEFAULT 'none'`,
      `ALTER TABLE users ADD COLUMN sponsor_tier TINYINT UNSIGNED NULL`,
      `ALTER TABLE users ADD COLUMN engagement_at DATETIME NULL`,
      `ALTER TABLE users ADD COLUMN sponsored_minutes INT NOT NULL DEFAULT 0`,
      `ALTER TABLE users ADD COLUMN sponsor_request TEXT NULL`,
      `ALTER TABLE users ADD COLUMN choice_email_sent TINYINT(1) NOT NULL DEFAULT 0`,
      `CREATE TABLE IF NOT EXISTS funds (
        id CHAR(36) PRIMARY KEY,
        title VARCHAR(160) NOT NULL,
        description TEXT NOT NULL,
        goal_eur INT NOT NULL DEFAULT 0,
        raised_eur INT NOT NULL DEFAULT 0,
        active TINYINT(1) NOT NULL DEFAULT 1,
        sort_order INT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `INSERT INTO funds (id, title, description, goal_eur, raised_eur, sort_order) VALUES
        (UUID(), 'Parrainer des heures d''étude', 'Financer les heures d''étude des élèves qui n''en ont pas les moyens (étudiants, familles en difficulté…). Les heures sont redistribuées par l''équipe e-team aux élèves en attente de parrainage.', 10000, 0, 1),
        (UUID(), 'Tablettes pour les enseignants', 'Équiper les enseignants qui n''ont pas d''appareil adapté d''une tablette prête à l''emploi, avec une bonne connexion, pour des cours de qualité.', 5000, 0, 2)`,
    ],
  },
  {
    // Profil enseignant simplifié : photo obligatoire, « Rav » ajouté automatiquement pour les hommes.
    // Avis de l'élève après chaque cours : visibles UNIQUEMENT par les administrateurs.
    id: "011_photo_avis_prives",
    sql: [
      `ALTER TABLE teacher_profiles ADD COLUMN photo MEDIUMTEXT NULL`,
      `CREATE TABLE IF NOT EXISTS lesson_feedback (
        lesson_id CHAR(36) PRIMARY KEY,
        student_id CHAR(36) NOT NULL,
        teacher_profile_id CHAR(36) NOT NULL,
        stars TINYINT UNSIGNED NOT NULL,
        comment TEXT NOT NULL,
        platform TEXT NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (teacher_profile_id)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
    run: async () => {
      await execute(
        `UPDATE teacher_profiles SET display_name = CONCAT('Rav ', display_name)
          WHERE gender = 'homme' AND is_demo = 0 AND display_name NOT LIKE 'Rav %'`,
      );
    },
  },
  {
    // SOS = cours immédiat (30 min ou 1 h) ; cours en direct proposés par les enseignants et validés par l'admin ;
    // messages du formulaire de contact.
    id: "012_sos_direct_contact",
    sql: [
      `ALTER TABLE sos_requests ADD COLUMN duration_min SMALLINT NOT NULL DEFAULT 30`,
      `ALTER TABLE sos_requests ADD COLUMN lesson_id CHAR(36) NULL`,
      `CREATE TABLE IF NOT EXISTS live_courses (
        id CHAR(36) PRIMARY KEY,
        teacher_profile_id CHAR(36) NOT NULL,
        audience ENUM('homme','femme') NOT NULL,
        title VARCHAR(160) NOT NULL,
        description TEXT NOT NULL,
        starts_at DATETIME NOT NULL,
        duration_min SMALLINT NOT NULL,
        status ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
        admin_note VARCHAR(500) NULL,
        daily_room VARCHAR(80) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (starts_at),
        INDEX (teacher_profile_id)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS live_registrations (
        live_id CHAR(36) NOT NULL,
        user_id CHAR(36) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (live_id, user_id)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS contact_messages (
        id CHAR(36) PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(190) NOT NULL,
        phone VARCHAR(30) NULL,
        subject VARCHAR(80) NOT NULL,
        message TEXT NOT NULL,
        handled TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
  },
  {
    id: "013_paiements",
    sql: [
      `ALTER TABLE users ADD COLUMN stripe_customer_id VARCHAR(64) NULL`,
      `ALTER TABLE users ADD COLUMN card_label VARCHAR(60) NULL`,
      `ALTER TABLE users ADD COLUMN billing_cycle ENUM('lesson','week','month') NOT NULL DEFAULT 'month'`,
      `ALTER TABLE lessons ADD COLUMN sponsor_donation_id CHAR(36) NULL`,
      `CREATE TABLE IF NOT EXISTS donations (
        id CHAR(36) PRIMARY KEY,
        kind ENUM('don','don_mensuel','parrainage') NOT NULL,
        user_id CHAR(36) NULL,
        name VARCHAR(160) NOT NULL,
        email VARCHAR(190) NOT NULL,
        fund_id CHAR(36) NULL,
        amount_cents INT NOT NULL,
        period VARCHAR(60) NULL,
        minutes INT NULL,
        tier TINYINT NULL,
        status ENUM('pending','paid','failed') NOT NULL DEFAULT 'pending',
        stripe_id VARCHAR(120) NULL,
        error VARCHAR(300) NULL,
        anonymous TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        paid_at DATETIME NULL,
        INDEX (user_id, kind),
        INDEX (stripe_id),
        INDEX (status)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
  },
  {
    // Profil facultatif de l'élève, complété après l'inscription (jamais obligatoire).
    id: "014_profil_eleve",
    sql: [
      `ALTER TABLE users ADD COLUMN phone VARCHAR(30) NULL`,
      `ALTER TABLE users ADD COLUMN city VARCHAR(80) NULL`,
      `ALTER TABLE users ADD COLUMN languages VARCHAR(200) NULL`,
      `ALTER TABLE users ADD COLUMN photo MEDIUMTEXT NULL`,
      `ALTER TABLE users ADD COLUMN profile_saved_at DATETIME NULL`,
      // Les comptes déjà existants ne reçoivent pas la relance
      `ALTER TABLE users ADD COLUMN profile_reminder_sent TINYINT(1) NOT NULL DEFAULT 0`,
      `UPDATE users SET profile_reminder_sent = 1`,
    ],
  },
  {
    // Chacun paie dans sa monnaie (euros, dollars ou shekels), sans conversion
    id: "015_devises",
    sql: [
      `ALTER TABLE users ADD COLUMN currency ENUM('eur','usd','ils') NOT NULL DEFAULT 'eur'`,
      `ALTER TABLE donations ADD COLUMN currency ENUM('eur','usd','ils') NOT NULL DEFAULT 'eur'`,
    ],
  },
  {
    // Reçus fiscaux (Cerfa n° 11580) : coordonnées fiscales du donateur, reçus numérotés, signature.
    id: "016_recus_fiscaux",
    sql: [
      `CREATE TABLE IF NOT EXISTS app_settings (k VARCHAR(60) PRIMARY KEY, v MEDIUMTEXT NOT NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)
        CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS donor_tax_info (
        email VARCHAR(190) PRIMARY KEY,
        type ENUM('particulier','entreprise') NOT NULL DEFAULT 'particulier',
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        company_name VARCHAR(160) NULL,
        legal_form VARCHAR(40) NULL,
        siren VARCHAR(14) NULL,
        address VARCHAR(200) NOT NULL,
        address2 VARCHAR(200) NULL,
        postal_code VARCHAR(12) NOT NULL,
        city VARCHAR(100) NOT NULL,
        country VARCHAR(60) NOT NULL DEFAULT 'France',
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS tax_receipt_counters (year SMALLINT PRIMARY KEY, last INT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS tax_receipts (
        id CHAR(36) PRIMARY KEY,
        donation_id CHAR(36) NOT NULL UNIQUE,
        number_label VARCHAR(20) NOT NULL UNIQUE,
        year SMALLINT NOT NULL,
        email VARCHAR(190) NOT NULL,
        donor_name VARCHAR(200) NOT NULL,
        donor_type ENUM('particulier','entreprise') NOT NULL,
        amount_cents INT NOT NULL,
        donation_date DATE NOT NULL,
        snapshot JSON NOT NULL,
        pdf MEDIUMBLOB NOT NULL,
        token CHAR(48) NOT NULL UNIQUE,
        issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        emailed_at DATETIME NULL,
        INDEX (email),
        INDEX (year)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `ALTER TABLE donations ADD COLUMN receipt_token CHAR(48) NULL`,
      `ALTER TABLE donations ADD COLUMN no_receipt TINYINT(1) NOT NULL DEFAULT 0`,
    ],
  },
  {
    // Lancement : on retire les enseignants de démonstration (et leurs avis d'exemple)
    id: "017_lancement_sans_demo",
    sql: [`DELETE FROM teacher_profiles WHERE is_demo = 1`, `INSERT IGNORE INTO schema_migrations (id) VALUES ('seed_demo_teachers')`],
  },
  {
    // Statistiques de fréquentation (visiteurs, visites, pages vues, clics) — gardées 13 mois
    id: "018_statistiques",
    sql: [
      `CREATE TABLE IF NOT EXISTS analytics_visitors (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NULL,
        first_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        country VARCHAR(80) NULL,
        country_code CHAR(2) NULL,
        region VARCHAR(100) NULL,
        city VARCHAR(100) NULL,
        timezone VARCHAR(64) NULL,
        lang VARCHAR(20) NULL,
        device VARCHAR(20) NULL,
        os VARCHAR(40) NULL,
        browser VARCHAR(40) NULL,
        first_source VARCHAR(60) NULL,
        first_referrer VARCHAR(300) NULL,
        first_landing VARCHAR(300) NULL,
        visits INT NOT NULL DEFAULT 0,
        pageviews INT NOT NULL DEFAULT 0,
        INDEX (user_id),
        INDEX (last_at)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS analytics_visits (
        id CHAR(36) PRIMARY KEY,
        visitor_id CHAR(36) NOT NULL,
        user_id CHAR(36) NULL,
        started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        source VARCHAR(60) NULL,
        referrer VARCHAR(300) NULL,
        campaign VARCHAR(120) NULL,
        landing VARCHAR(300) NULL,
        exit_path VARCHAR(300) NULL,
        pageviews INT NOT NULL DEFAULT 0,
        country VARCHAR(80) NULL,
        city VARCHAR(100) NULL,
        device VARCHAR(20) NULL,
        INDEX (started_at),
        INDEX (visitor_id),
        INDEX (user_id)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS analytics_events (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        visit_id CHAR(36) NULL,
        visitor_id CHAR(36) NULL,
        user_id CHAR(36) NULL,
        at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        type VARCHAR(20) NOT NULL,
        path VARCHAR(300) NULL,
        label VARCHAR(300) NULL,
        value VARCHAR(300) NULL,
        duration_ms INT NULL,
        scroll TINYINT UNSIGNED NULL,
        INDEX (at),
        INDEX (visitor_id, at),
        INDEX (visit_id),
        INDEX (user_id, at),
        INDEX (type, at)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
  },
  {
    // Exigences des magasins d'applications : suppression de compte, signalement, blocage, comptes de démonstration
    id: "019_securite_comptes",
    sql: [
      `ALTER TABLE users ADD COLUMN deleted_at DATETIME NULL`,
      `ALTER TABLE users ADD COLUMN is_test TINYINT(1) NOT NULL DEFAULT 0`,
      `ALTER TABLE teacher_profiles ADD COLUMN is_test TINYINT(1) NOT NULL DEFAULT 0`,
      `CREATE TABLE IF NOT EXISTS user_blocks (
        blocker_id CHAR(36) NOT NULL,
        blocked_id CHAR(36) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (blocker_id, blocked_id),
        INDEX (blocked_id)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS message_reports (
        id CHAR(36) PRIMARY KEY,
        reporter_id CHAR(36) NOT NULL,
        reported_id CHAR(36) NOT NULL,
        reporter_name VARCHAR(170) NOT NULL,
        reported_name VARCHAR(170) NOT NULL,
        conversation_id CHAR(36) NOT NULL,
        reason VARCHAR(80) NOT NULL,
        details VARCHAR(1000) NOT NULL DEFAULT '',
        excerpt TEXT NOT NULL,
        handled TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (handled, created_at),
        INDEX (reporter_id, created_at)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
  },
  {
    // Notifications de l'application mobile (un appareil est lié à une session : la déconnexion l'efface)
    id: "020_notifications_appli",
    sql: [
      `CREATE TABLE IF NOT EXISTS push_devices (
        token VARCHAR(120) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        session_hash CHAR(64) NOT NULL,
        timezone VARCHAR(60) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (user_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (session_hash) REFERENCES sessions(token_hash) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      `ALTER TABLE lessons ADD COLUMN push_reminded TINYINT(1) NOT NULL DEFAULT 0`,
    ],
  },
  {
    // Binôme : une demande par personne ; les conversations entre binômes n'ont pas d'enseignant mais un « peer »
    id: "021_binome",
    sql: [
      `CREATE TABLE IF NOT EXISTS binome_requests (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL UNIQUE,
        subject VARCHAR(80) NOT NULL,
        level VARCHAR(40) NOT NULL,
        moments VARCHAR(100) NOT NULL,
        text VARCHAR(500) NOT NULL,
        status ENUM('open','paused','removed') NOT NULL DEFAULT 'open',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (status, updated_at),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      // En une seule instruction : tout passe, ou rien
      `ALTER TABLE conversations
        MODIFY teacher_profile_id CHAR(36) NULL,
        ADD COLUMN peer_id CHAR(36) NULL,
        ADD UNIQUE KEY uniq_peer (student_id, peer_id),
        ADD CONSTRAINT fk_conv_peer FOREIGN KEY (peer_id) REFERENCES users(id) ON DELETE CASCADE`,
    ],
  },
  {
    // Messagerie : « envoyé, reçu, vu », et un e-mail seulement si le message n'est pas ouvert
    id: "022_messages_vus",
    sql: [
      `ALTER TABLE messages ADD COLUMN delivered_at DATETIME NULL, ADD COLUMN mailed_at DATETIME NULL, ADD INDEX idx_a_prevenir (mailed_at, created_at)`,
      `ALTER TABLE users ADD COLUMN last_seen_at DATETIME NULL`,
      // Les messages déjà là ont eu leur e-mail avec l'ancienne règle
      `UPDATE messages SET mailed_at = created_at, delivered_at = read_at`,
    ],
  },
  {
    // Dédicace d'un don (élévation de l'âme, guérison…)
    id: "023_dedicace",
    sql: [`ALTER TABLE donations ADD COLUMN dedication VARCHAR(400) NULL`],
  },
  {
    // Administration : formule de chaque élève (cours offerts par semaine, par mois, en heures…), cours offerts un par un, historique
    id: "024_formules",
    sql: [
      `ALTER TABLE users
        ADD COLUMN plan_kind ENUM('free','quota','hours','paused') NULL,
        ADD COLUMN plan_count SMALLINT NULL,
        ADD COLUMN plan_period ENUM('week','month') NULL,
        ADD COLUMN plan_max_min SMALLINT NULL,
        ADD COLUMN plan_until DATE NULL,
        ADD COLUMN plan_note VARCHAR(500) NULL`,
      `UPDATE users SET plan_kind = 'hours' WHERE engagement = 'sponsored' AND plan_kind IS NULL`,
      `ALTER TABLE lessons ADD COLUMN offered TINYINT(1) NOT NULL DEFAULT 0`,
      `CREATE TABLE IF NOT EXISTS admin_log (
        id CHAR(36) PRIMARY KEY,
        admin_id CHAR(36) NOT NULL,
        user_id CHAR(36) NULL,
        text VARCHAR(500) NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        INDEX (user_id, created_at)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ],
  },
  {
    // Case cochée avant la première vidéo : l'équipe peut assister aux cours
    id: "025_accord_video",
    sql: [`ALTER TABLE users ADD COLUMN video_terms_at DATETIME NULL`],
  },
  {
    // Conversation entre l'équipe et une personne : ni enseignant ni binôme, une seule par personne
    id: "026_messages_equipe",
    sql: [`ALTER TABLE conversations ADD COLUMN team_for CHAR(36) NULL, ADD UNIQUE KEY uniq_team (team_for)`],
  },
  {
    // Adresse e-mail prouvée : la personne a ouvert un lien reçu dans sa boîte
    id: "027_adresse_prouvee",
    sql: [`ALTER TABLE users ADD COLUMN email_verified_at DATETIME NULL`],
  },
];

/** Profils de démonstration (marqués is_demo) pour que le site ne soit pas vide au lancement. */
async function seedDemoTeachers() {
  // Une seule fois : si l'admin supprime ensuite les profils de démo, ils ne reviennent pas.
  const seeded = await query("SELECT id FROM schema_migrations WHERE id = 'seed_demo_teachers'");
  if (seeded.length) return;
  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM teacher_profiles");
  for (const t of Number(n) > 0 ? [] : TEACHERS) {
    await execute(
      `INSERT INTO teacher_profiles
        (id, slug, display_name, title, gender, accepts, subjects, languages, levels, available, experience,
         headline, bio, country, status, available_now, rating, reviews, lessons, students, gradient, is_demo)
       VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?, ?, ?, 1)`,
      [
        t.id, t.name, t.title, t.gender,
        JSON.stringify(t.accepts), JSON.stringify(t.subjects), JSON.stringify(t.languages),
        JSON.stringify(t.levels), JSON.stringify(t.available), JSON.stringify(t.experience),
        t.headline, t.bio, t.country, t.availableNow ? 1 : 0, t.rating, t.reviews, t.lessons, t.students, t.gradient,
      ],
    );
  }
  await execute("INSERT INTO schema_migrations (id) VALUES ('seed_demo_teachers')");
}

let done: Promise<void> | null = null;

export function migrate(): Promise<void> {
  if (!done) {
    done = (async () => {
      await execute(
        `CREATE TABLE IF NOT EXISTS schema_migrations (id VARCHAR(100) PRIMARY KEY, run_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
      );
      const applied = new Set((await query<{ id: string }>("SELECT id FROM schema_migrations")).map((r) => r.id));
      for (const m of MIGRATIONS) {
        if (applied.has(m.id)) continue;
        for (const statement of m.sql) {
          try {
            await execute(statement);
          } catch (err) {
            // Colonne ou table déjà créée (migration interrompue puis relancée) : on continue
            const errno = (err as { errno?: number }).errno;
            if (errno !== 1060 && errno !== 1050) throw err;
          }
        }
        if (m.run) await m.run();
        await execute("INSERT INTO schema_migrations (id) VALUES (?)", [m.id]);
        console.log(`[e-team] migration appliquée : ${m.id}`);
      }
      await seedDemoTeachers();
    })().catch((err) => {
      done = null;
      throw err;
    });
  }
  return done;
}
