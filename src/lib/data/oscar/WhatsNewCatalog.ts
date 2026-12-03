/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { Locale } from '@/app/contexts/LanguageContext';

export const CURRENT_WHATS_NEW_RELEASE_ID = '4.0.4';
export const OSCAR_LAST_SEEN_RELEASE_KEY = 'oscar.ui.lastSeenReleaseVersion.v1';
export const OSCAR_OPEN_WHATS_NEW_EVENT = 'oscar:open-help-whats-new';

export type WhatsNewAudience = 'all' | 'operator' | 'supervisor' | 'admin';

export interface WhatsNewItem {
    id: string;
    audience: WhatsNewAudience;
    titles: Record<Locale, string>;
    summaries: Record<Locale, string>;
    helpTab?: 0 | 1 | 2 | 3;
    route?: string;
    routeLabels?: Record<Locale, string>;
    videoGuideSlug?: string;
}

export interface WhatsNewRelease {
    version: string;
    codename?: string;
    titles: Record<Locale, string>;
    subtitles: Record<Locale, string>;
    items: readonly WhatsNewItem[];
}

export interface WhatsNewUiStrings {
    tabLabel: string;
    heading: string;
    intro: string;
    newBadge: string;
    markReadBtn: string;
    upToDateLabel: string;
    openHelpSectionBtn: Record<0 | 1 | 2 | 3, string>;
    audienceLabels: Record<WhatsNewAudience, string>;
    viewWhatsNewAfterUpgradeBtn: string;
}

export const WHATS_NEW_UI_STRINGS: Record<Locale, WhatsNewUiStrings> = {
    en: {
        tabLabel: "What's New",
        heading: "What's New & Updated Controls",
        intro: 'Review recent upgrades that change screens, workflows, or controls, and jump straight to the updated Help section, console page, or captioned video guide.',
        newBadge: 'New',
        markReadBtn: 'Mark as read',
        upToDateLabel: 'Up to date',
        openHelpSectionBtn: {
            0: 'Open Console Pages Help',
            1: 'Open Reports Help',
            2: 'Open Key Terms & Glossary',
            3: 'Open Training & Manual Tab',
        },
        audienceLabels: {
            all: 'All Users',
            operator: 'Operator',
            supervisor: 'Supervisor',
            admin: 'Administrator',
        },
        viewWhatsNewAfterUpgradeBtn: "Reload & View What's New",
    },
    es: {
        tabLabel: 'Novedades',
        heading: 'Novedades y controles actualizados',
        intro: 'Revise las actualizaciones recientes que cambian pantallas, flujos o controles y abra directamente la sección de Ayuda, la página o la videoguía con subtítulos.',
        newBadge: 'Nuevo',
        markReadBtn: 'Marcar como leído',
        upToDateLabel: 'Al día',
        openHelpSectionBtn: {
            0: 'Abrir ayuda de páginas',
            1: 'Abrir ayuda de informes',
            2: 'Abrir términos clave y glosario',
            3: 'Abrir formación y manual',
        },
        audienceLabels: {
            all: 'Todos los usuarios',
            operator: 'Operador',
            supervisor: 'Supervisor',
            admin: 'Administrador',
        },
        viewWhatsNewAfterUpgradeBtn: 'Recargar y ver novedades',
    },
    fr: {
        tabLabel: 'Nouveautés',
        heading: 'Nouveautés et contrôles mis à jour',
        intro: 'Consultez les améliorations récentes qui modifient l’interface ou les commandes et accédez directement à la rubrique d’Aide, à la page concernée ou au guide vidéo sous-titré.',
        newBadge: 'Nouveau',
        markReadBtn: 'Marquer comme lu',
        upToDateLabel: 'À jour',
        openHelpSectionBtn: {
            0: 'Ouvrir l’aide des pages',
            1: 'Ouvrir l’aide des rapports',
            2: 'Ouvrir le glossaire',
            3: 'Ouvrir formation et manuel',
        },
        audienceLabels: {
            all: 'Tous les utilisateurs',
            operator: 'Opérateur',
            supervisor: 'Superviseur',
            admin: 'Administrateur',
        },
        viewWhatsNewAfterUpgradeBtn: 'Recharger et voir les nouveautés',
    },
    el: {
        tabLabel: 'Τι νέο υπάρχει',
        heading: 'Νέες δυνατότητες & ενημερωμένοι έλεγχοι',
        intro: 'Δείτε τις πρόσφατες αναβαθμίσεις που επηρεάζουν οθόνες, ροές εργασίας ή ελέγχους και μεταβείτε απευθείας στην ενημερωμένη Βοήθεια, τη σελίδα ή τον βιντεοοδηγό.',
        newBadge: 'Νέο',
        markReadBtn: 'Σήμανση ως αναγνωσμένο',
        upToDateLabel: 'Ενημερωμένο',
        openHelpSectionBtn: {
            0: 'Βοήθεια σελίδων κονσόλας',
            1: 'Βοήθεια αναφορών',
            2: 'Βασικοί όροι & γλωσσάριο',
            3: 'Εκπαίδευση & εγχειρίδιο',
        },
        audienceLabels: {
            all: 'Όλοι οι χρήστες',
            operator: 'Χειριστής',
            supervisor: 'Επόπτης',
            admin: 'Διαχειριστής',
        },
        viewWhatsNewAfterUpgradeBtn: 'Επαναφόρτωση & προβολή νέων',
    },
};

export const WHATS_NEW_RELEASES: readonly WhatsNewRelease[] = [
    {
        version: '4.0.4',
        codename: 'Beignet',
        titles: {
            en: 'OSCAR 4.0.4 (Beignet) — User Experience & Controls Update',
            es: 'OSCAR 4.0.4 (Beignet) — Novedades de experiencia y controles',
            fr: 'OSCAR 4.0.4 (Beignet) — Nouveautés interface et commandes',
            el: 'OSCAR 4.0.4 (Beignet) — Ενημερώσεις εμπειρίας & ελέγχων',
        },
        subtitles: {
            en: 'Multi-year streaming reports, sharded Cargo UFF banners, UPS power visibility, training tools, mobile detectors, and Passkey enhancements.',
            es: 'Informes multianuales completos, avisos de índice UFF de carga, estado UPS, formación, detectores móviles y mejoras de Passkeys.',
            fr: 'Rapports pluriannuels complets, bandeaux d’index UFF fret, état onduleur (UPS), formation, détecteurs mobiles et améliorations Passkey.',
            el: 'Πολυετείς αναφορές ροής, ειδοποιήσεις ευρετηρίου UFF φορτίου, ορατότητα UPS, εκπαίδευση, κινητοί ανιχνευτές και βελτιώσεις Passkey.',
        },
        items: [
            {
                id: 'year10-reports-uff-and-ups',
                audience: 'all',
                titles: {
                    en: 'Multi-Year Streaming Reports, Sharded Cargo UFF Banners & UPS Power Visibility',
                    es: 'Informes multianuales completos, avisos de índice UFF de carga y estado de UPS',
                    fr: 'Rapports pluriannuels complets, bandeaux d’index UFF fret et état onduleur (UPS)',
                    el: 'Πολυετείς αναφορές ροής, ειδοποιήσεις ευρετηρίου UFF φορτίου & ορατότητα UPS',
                },
                summaries: {
                    en: 'CSV, JSON, and Excel reports stream full multi-year results untruncated, while PDF detail tables cap at 10,000 rows with a clear warning notice and multi-year Event PDFs roll up automatically to monthly summaries. Sharded Cargo UFF shares and capped views show transparent indexing and truncation banners, and configured UPS units surface live battery health on /health plus a global power-loss alert across every page.',
                    es: 'Los informes CSV, JSON y Excel transmiten resultados multianuales completos sin truncar; las tablas detalladas en PDF se limitan a 10.000 filas con aviso claro y los informes de eventos multianuales en PDF se agrupan automáticamente por mes. Los recursos UFF de carga fragmentados y las vistas con límite muestran avisos claros de indexación o truncamiento, y los UPS configurados muestran la batería en /health con una alerta global ante cortes eléctricos.',
                    fr: 'Les rapports CSV, JSON et Excel diffusent les résultats pluriannuels complets sans troncature ; les tableaux détaillés PDF sont plafonnés à 10 000 lignes avec un avertissement explicite et les rapports d’événements PDF pluriannuels sont regroupés automatiquement par mois. Les partages UFF fret partitionnés et les vues plafonnées affichent des bandeaux clairs d’indexation ou de limite, et les onduleurs (UPS) configurés affichent l’état batterie sur /health avec une alerte globale en cas de coupure secteur.',
                    el: 'Οι αναφορές CSV, JSON και Excel εξάγουν πλήρη πολυετή αποτελέσματα χωρίς περικοπή, ενώ οι αναλυτικοί πίνακες PDF περιορίζονται στις 10.000 γραμμές με σαφή προειδοποίηση και οι πολυετείς αναφορές συμβάντων PDF συνοψίζονται αυτόματα ανά μήνα. Οι κατακερματισμένοι πόροι UFF φορτίου και οι περιορισμένες προβολές εμφανίζουν διαφανείς ειδοποιήσεις ευρετηρίασης ή ορίου, ενώ οι διαμορφωμένες μονάδες UPS προβάλλουν την κατάσταση μπαταρίας στο /health με καθολική ειδοποίηση διακοπής ρεύματος σε κάθε σελίδα.',
                },
                helpTab: 1,
                route: '/report',
                routeLabels: {
                    en: 'Open Report Generator',
                    es: 'Abrir Generador de informes',
                    fr: 'Ouvrir Générateur de rapports',
                    el: 'Άνοιγμα Δημιουργίας αναφορών',
                },
                videoGuideSlug: '36-ups-monitoring-and-controlled-shutdown',
            },
            {
                id: 'training-sandbox-extend-and-video-34',
                audience: 'all',
                titles: {
                    en: 'Hands-On Training Sandbox: 1-Click Launch, Extend +2h Timer & Quick-Start Video #34',
                    es: 'Entorno de Práctica: inicio en 1 clic, extensión +2h y vídeo rápido #34',
                    fr: 'Bac à sable de formation : lancement 1 clic, prolongation +2h et vidéo #34',
                    el: 'Περιβάλλον Εκπαίδευσης: εκκίνηση 1 κλικ, παράταση +2ώ & βίντεο #34',
                },
                summaries: {
                    en: 'Any signed-in user can launch the isolated :8444 practice sandbox (or remote tunnel subdomain) from Help (?) → Manual & Video Guides, practice all 22 role labs safely with zero impact on live data, and click Extend +2h right inside the Training Coach countdown banner (up to 8 hours max) without restarting.',
                    es: 'Cualquier usuario autenticado puede iniciar el entorno aislado :8444 desde Ayuda (?) → Manual y videoguías, practicar los 22 laboratorios sin tocar datos reales y pulsar Extender +2h en la Guía de Práctica (hasta 8 horas máx.) sin reiniciar.',
                    fr: 'Tout utilisateur connecté peut lancer le bac à sable isolé :8444 depuis Aide (?) → Manuel et guides vidéo, suivre les 22 ateliers sans impact réel et cliquer sur Prolonger +2h dans le Coach Formation (jusqu’à 8 h max) sans redémarrer.',
                    el: 'Κάθε συνδεδεμένος χρήστης μπορεί να εκκινήσει το απομονωμένο περιβάλλον :8444 από Βοήθεια (?) → Εγχειρίδιο & βιντεοοδηγοί, να εξασκηθεί στα 22 εργαστήρια με ασφάλεια και να πατήσει Παράταση +2ώ στον Οδηγό Εκπαίδευσης (έως 8 ώρες).',
                },
                helpTab: 3,
                videoGuideSlug: '34-start-training-sandbox-and-academy',
            },
            {
                id: 'custom-widget-dashboards',
                audience: 'operator',
                titles: {
                    en: 'Opt-In Custom Widget Dashboards (/dashboards)',
                    es: 'Paneles personalizados opcionales (/dashboards)',
                    fr: 'Tableaux de bord personnalisés (/dashboards)',
                    el: 'Προσαρμοσμένοι πίνακες widgets (/dashboards)',
                },
                summaries: {
                    en: 'Build personalized multi-page control-room layouts with live camera tiles, gamma/neutron charts, alarm tables, KPIs, and lane status cards — scoped to your user account and Operational View, with JSON export/import.',
                    es: 'Cree diseños personalizados multipágina con cámaras en vivo, gráficas gamma/neutrón, tablas de alarmas, KPIs y estado de carriles, con exportación e importación JSON.',
                    fr: 'Composez des écrans sur mesure (caméras en direct, courbes gamma/neutron, tableaux d’alarmes, KPIs, état des voies) isolés par utilisateur et vue opérationnelle, avec export/import JSON.',
                    el: 'Δημιουργήστε προσαρμοσμένες διατάξεις πολλαπλών σελίδων με ζωντανές κάμερες, γραφήματα γάμμα/νετρονίων, πίνακες συναγερμών και κάρτες λωρίδων, με εξαγωγή/εισαγωγή JSON.',
                },
                helpTab: 0,
                route: '/dashboards',
                routeLabels: {
                    en: 'Open Dashboards',
                    es: 'Abrir paneles',
                    fr: 'Ouvrir Tableaux de bord',
                    el: 'Άνοιγμα πινάκων',
                },
                videoGuideSlug: '32-custom-widget-dashboards',
            },
            {
                id: 'mobile-radiation-detectors',
                audience: 'operator',
                titles: {
                    en: 'Mobile Radiation Detectors (RS-350 Backpack & Kromek D5) on Map & Lane View',
                    es: 'Detectores móviles de radiación (RS-350 y Kromek D5) en Mapa y Vista de carril',
                    fr: 'Détecteurs mobiles (RS-350 et Kromek D5) sur Carte et Vue de voie',
                    el: 'Κινητοί ανιχνευτές ακτινοβολίας (RS-350 & Kromek D5) σε Χάρτη & Προβολή λωρίδας',
                },
                summaries: {
                    en: 'Track walking and backpack patrols with live GPS breadcrumb trails and hotspot alarm pins on Map (/map), and inspect live 1,024-channel gamma spectra plus indoor GPS-lost fallback status in Lane View (/lane-view).',
                    es: 'Supervise patrullas con trazas GPS en vivo y alertas puntuales en Mapa (/map), e inspeccione espectros gamma de 1.024 canales y modo interior sin GPS en Vista de carril (/lane-view).',
                    fr: 'Suivez les patrouilles avec traces GPS en direct et alarmes sur Carte (/map), et inspectez les spectres gamma 1 024 canaux et le repli intérieur sans GPS dans Vue de voie (/lane-view).',
                    el: 'Παρακολουθήστε περιπολίες με ζωντανά ίχνη GPS και συναγερμούς στον Χάρτη (/map), και επιθεωρήστε φάσματα γάμμα 1.024 καναλιών και εσωτερική λειτουργία χωρίς GPS στην Προβολή λωρίδας (/lane-view).',
                },
                helpTab: 2,
                route: '/map',
                routeLabels: {
                    en: 'Open Map',
                    es: 'Abrir Mapa',
                    fr: 'Ouvrir Carte',
                    el: 'Άνοιγμα Χάρτη',
                },
                videoGuideSlug: '33-mobile-radiation-detectors',
            },
            {
                id: 'android-passkey-and-email-invites',
                audience: 'all',
                titles: {
                    en: 'Mobile Passkey Diagnostics (Android 11–17) & 1-Click Onboarding Email Invites (/users)',
                    es: 'Diagnóstico Passkey móvil (Android 11–17) e invitaciones por correo (/users)',
                    fr: 'Diagnostic Passkey mobile (Android 11–17) et invitations par e-mail (/users)',
                    el: 'Διαγνωστικά Passkey κινητού (Android 11–17) & προσκλήσεις email (/users)',
                },
                summaries: {
                    en: 'Inline Passkey feedback now appears directly below Add a Passkey with Android Chrome Force-stop guidance after Root CA import. Administrators can send 2-step onboarding emails directly from Users & Access bundling both the 1-tap Passkey link and the Training Sandbox quick-start video.',
                    es: 'Los avisos de Passkey aparecen ahora justo debajo del botón Añadir Passkey con guía de Forzar detención en Chrome Android. Los administradores pueden enviar correos en 2 pasos con el enlace Passkey y el vídeo del Entorno de Práctica.',
                    fr: 'Les alertes Passkey s’affichent désormais juste sous le bouton Ajouter une clé avec le rappel Forcer l’arrêt de Chrome Android. Les administrateurs peuvent envoyer un e-mail d’accueil en 2 étapes incluant le lien Passkey et la vidéo du Bac à sable.',
                    el: 'Τα μηνύματα Passkey εμφανίζονται πλέον ακριβώς κάτω από το κουμπί Προσθήκη Passkey με οδηγίες για Chrome Android. Οι διαχειριστές μπορούν να στείλουν email πρόσκλησης 2 βημάτων με σύνδεσμο Passkey και βίντεο εκκίνησης εκπαίδευσης.',
                },
                helpTab: 0,
                route: '/users',
                routeLabels: {
                    en: 'Open Users & Access',
                    es: 'Abrir Usuarios y acceso',
                    fr: 'Ouvrir Utilisateurs et accès',
                    el: 'Άνοιγμα Χρηστών & πρόσβασης',
                },
                videoGuideSlug: '19-viewer-users-passkeys-and-access',
            },
            {
                id: 'zero-login-github-system-update',
                audience: 'admin',
                titles: {
                    en: 'Zero-Login GitHub Releases System Update & Stable/Dev Channels (/users?tab=update)',
                    es: 'Actualización del sistema sin cuenta GitHub y canales Estable/Desarrollo',
                    fr: 'Mise à jour système sans compte GitHub et canaux Stable/Développement',
                    el: 'Ενημέρωση συστήματος χωρίς σύνδεση GitHub & κανάλια έκδοσης',
                },
                summaries: {
                    en: 'Administrators can check for OSCAR 4.0+ updates anonymously (no GitHub login or token), choose Production Stable or opt-in Development Pre-release, verify SHA-256 checksums, and upgrade in place with automatic rollback — or upload an offline release .zip.',
                    es: 'Los administradores pueden comprobar actualizaciones de OSCAR 4.0+ de forma anónima, elegir canal Estable o Prelanzamiento, verificar SHA-256 y actualizar directamente con reversión automática, o subir un .zip sin conexión.',
                    fr: 'Les administrateurs vérifient anonymement les versions OSCAR 4.0+, choisissent le canal Stable ou Préversion, contrôlent le SHA-256 et mettent à niveau en place avec retour arrière automatique — ou importent un .zip hors ligne.',
                    el: 'Οι διαχειριστές ελέγχουν ανώνυμα ενημερώσεις OSCAR 4.0+, επιλέγουν Σταθερή ή Προέκδοση, επαληθεύουν SHA-256 και αναβαθμίζουν επιτόπου με αυτόματη επαναφορά — ή ανεβάζουν .zip εκτός σύνδεσης.',
                },
                helpTab: 3,
                route: '/users?tab=update',
                routeLabels: {
                    en: 'Open System Update',
                    es: 'Abrir Actualización',
                    fr: 'Ouvrir Mise à jour',
                    el: 'Άνοιγμα Ενημέρωσης',
                },
                videoGuideSlug: '30-zero-login-github-system-update',
            },
            {
                id: 'headscale-caddy-authentik-ztna',
                audience: 'admin',
                titles: {
                    en: 'Self-Hosted Zero-Trust Remote Access: Headscale + Caddy + Authentik (/users)',
                    es: 'Acceso remoto Zero-Trust autohospedado: Headscale + Caddy + Authentik (/users)',
                    fr: 'Accès distant Zero-Trust auto-hébergé : Headscale + Caddy + Authentik (/users)',
                    el: 'Αυτοφιλοξενούμενη πρόσβαση Zero-Trust: Headscale + Caddy + Authentik (/users)',
                },
                summaries: {
                    en: 'Upgraded remote access to a self-hosted Docker Compose Headscale + Caddy + Authentik stack with automatic HTTPS, direct Authentik forward-auth SSO (X-Authentik-Username / X-Authentik-Groups), instant access revocation at Caddy, and preserved local offline Passkeys when WAN is down.',
                    es: 'Acceso remoto actualizado a una pila autohospedada en Docker Compose de Headscale + Caddy + Authentik con HTTPS automático, SSO directo forward-auth de Authentik (X-Authentik-Username / X-Authentik-Groups), revocación instantánea en Caddy y Passkeys locales sin conexión preservadas.',
                    fr: 'Accès distant migré vers une pile Docker Compose auto-hébergée Headscale + Caddy + Authentik avec HTTPS automatique, SSO forward-auth Authentik direct (X-Authentik-Username / X-Authentik-Groups), révocation instantanée sur Caddy et conservation des Passkeys locales hors ligne.',
                    el: 'Αναβαθμισμένη απομακρυσμένη πρόσβαση με αυτοφιλοξενούμενη στοίβα Docker Compose Headscale + Caddy + Authentik, αυτόματο HTTPS, άμεσο forward-auth SSO Authentik (X-Authentik-Username / X-Authentik-Groups), άμεση ανάκληση στον Caddy και διατήρηση των τοπικών Passkeys εκτός σύνδεσης.',
                },
                helpTab: 0,
                route: '/users',
                routeLabels: {
                    en: 'Open Users & Access',
                    es: 'Abrir Usuarios y acceso',
                    fr: 'Ouvrir Utilisateurs et accès',
                    el: 'Άνοιγμα Χρηστών & πρόσβασης',
                },
                videoGuideSlug: '35-federation-hub-setup-site-connect-and-patching',
            },
        ],
    },
    {
        version: '3.12.0',
        titles: {
            en: 'OSCAR 3.12 — Earlier Major Operator Additions',
            es: 'OSCAR 3.12 — Novedades operativas anteriores',
            fr: 'OSCAR 3.12 — Ajouts opérationnels précédents',
            el: 'OSCAR 3.12 — Προηγούμενες σημαντικές προσθήκες',
        },
        subtitles: {
            en: 'Per-lane WebRelay controls, Cargo UFF 16-bit X-ray review, and Continual USB NVMe backups.',
            es: 'Control WebRelay por carril, revisión radiográfica Cargo UFF de 16 bits y copias USB NVMe.',
            fr: 'Contrôle WebRelay par voie, inspection radiographique UFF 16 bits et sauvegardes USB NVMe.',
            el: 'Έλεγχος WebRelay ανά λωρίδα, ακτινογραφίες Cargo UFF 16-bit και αντίγραφα USB NVMe.',
        },
        items: [
            {
                id: 'webrelay-lights-sound',
                audience: 'operator',
                titles: {
                    en: 'Per-Lane WebRelay RPM Lights & Sound Controls (/health & /lane-view)',
                    es: 'Control de luces y sonido RPM por carril (WebRelay)',
                    fr: 'Commandes feux et sirène RPM par voie (WebRelay)',
                    el: 'Έλεγχος φώτων & ήχου RPM ανά λωρίδα (WebRelay)',
                },
                summaries: {
                    en: 'Inspect live Red/Yellow/Green strobe and horn state per lane and trigger manual test/silence actions when enabled.',
                    es: 'Inspeccione luces Roja/Amarilla/Verde y bocina por carril y ejecute pruebas o silenciamiento manual cuando esté habilitado.',
                    fr: 'Consultez l’état des feux Rouge/Jaune/Vert et de la sirène par voie et déclenchez test ou silence manuel.',
                    el: 'Ελέγξτε την κατάσταση φώτων και σειρήνας ανά λωρίδα και εκτελέστε δοκιμή ή σίγαση.',
                },
                helpTab: 0,
                route: '/health',
                routeLabels: {
                    en: 'Open Status of Health',
                    es: 'Abrir Estado de salud',
                    fr: 'Ouvrir État de santé',
                    el: 'Άνοιγμα Κατάστασης υγείας',
                },
                videoGuideSlug: '29-lane-webrelay-lights-and-sound',
            },
            {
                id: 'cargo-uff-inspection',
                audience: 'operator',
                titles: {
                    en: 'WCO Cargo UFF 16-Bit X-Ray Inspection & USB Backups (/event-log & /usb-backups)',
                    es: 'Inspección radiográfica WCO Cargo UFF de 16 bits y copias USB',
                    fr: 'Inspection radiographique OMD UFF 16 bits et sauvegardes USB',
                    el: 'Ακτινογραφίες φορτίου WCO UFF 16-bit & αντίγραφα USB',
                },
                summaries: {
                    en: 'View progressive 16-bit radiographs matched by ISO 6346 container ID inside Event Details, and manage encrypted USB NVMe archive backups from /usb-backups.',
                    es: 'Vea radiografías de 16 bits emparejadas por contenedor ISO 6346 en Detalles del evento y gestione copias cifradas USB NVMe en /usb-backups.',
                    fr: 'Consultez les radiographies 16 bits associées au conteneur ISO 6346 dans Détails de l’événement et gérez les sauvegardes USB NVMe chiffrées sur /usb-backups.',
                    el: 'Δείτε ακτινογραφίες 16-bit συνδεδεμένες με κωδικό ISO 6346 στις Λεπτομέρειες συμβάντος και διαχειριστείτε κρυπτογραφημένα αντίγραφα USB NVMe στο /usb-backups.',
                },
                helpTab: 0,
                route: '/usb-backups',
                routeLabels: {
                    en: 'Open USB Backups',
                    es: 'Abrir Copias USB',
                    fr: 'Ouvrir Sauvegardes USB',
                    el: 'Άνοιγμα Αντιγράφων USB',
                },
                videoGuideSlug: '27-cargo-uff-smb-and-xray-inspection',
            },
        ],
    },
];

export function shouldShowWhatsNewBadge(): boolean {
    if (typeof window === 'undefined') return false;
    try {
        return window.localStorage.getItem(OSCAR_LAST_SEEN_RELEASE_KEY) !== CURRENT_WHATS_NEW_RELEASE_ID;
    } catch {
        return false;
    }
}

export function markWhatsNewSeen(version: string = CURRENT_WHATS_NEW_RELEASE_ID): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(OSCAR_LAST_SEEN_RELEASE_KEY, version);
    } catch {
        // Ignore restricted storage contexts
    }
}
