/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { Locale } from '@/app/contexts/LanguageContext';
import enCatalog from '@/locales/en.json';
import esCatalog from '@/locales/es.json';
import frCatalog from '@/locales/fr.json';
import elCatalog from '@/locales/el.json';

type LocaleCatalogKey = keyof typeof enCatalog;

const localizedFromCatalog = (key: LocaleCatalogKey): Record<Locale, string> => ({
    en: enCatalog[key],
    es: esCatalog[key],
    fr: frCatalog[key],
    el: elCatalog[key],
});

export const CURRENT_WHATS_NEW_RELEASE_ID = '4.2.0';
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
        version: '4.2.0',
        codename: 'Ramen',
        titles: localizedFromCatalog('whatsNew420ReleaseTitle'),
        subtitles: localizedFromCatalog('whatsNew420ReleaseSubtitle'),
        items: [
            {
                id: 'operator-assessment-oversight',
                audience: 'admin',
                titles: localizedFromCatalog('whatsNew420OperatorAssessmentTitle'),
                summaries: localizedFromCatalog('whatsNew420OperatorAssessmentSummary'),
                helpTab: 1,
                route: '/national-view?tab=oversight',
                routeLabels: localizedFromCatalog('whatsNew420OperatorAssessmentRouteLabel'),
                videoGuideSlug: '38-operator-assessment-and-bulk-oversight',
            },
            {
                id: 'multi-year-operational-analytics',
                audience: 'all',
                titles: localizedFromCatalog('whatsNew420OperationalAnalyticsTitle'),
                summaries: localizedFromCatalog('whatsNew420OperationalAnalyticsSummary'),
                helpTab: 1,
                route: '/national-view?tab=analytics',
                routeLabels: localizedFromCatalog('whatsNew420OperationalAnalyticsRouteLabel'),
                videoGuideSlug: '39-multi-year-operational-analytics-and-fleet-benchmarking',
            },
            {
                id: 'post-maintenance-verification',
                audience: 'all',
                titles: localizedFromCatalog('whatsNew420PostMaintVerificationTitle'),
                summaries: localizedFromCatalog('whatsNew420PostMaintVerificationSummary'),
                helpTab: 2,
                route: '/health?tab=issues',
                routeLabels: localizedFromCatalog('whatsNew420PostMaintVerificationRouteLabel'),
                videoGuideSlug: '37-predictive-subsystem-health',
            },
            {
                id: 'cross-site-fleet-benchmarking',
                audience: 'admin',
                titles: localizedFromCatalog('whatsNew420FleetBenchmarkTitle'),
                summaries: localizedFromCatalog('whatsNew420FleetBenchmarkSummary'),
                helpTab: 2,
                route: '/national-view?tab=benchmark',
                routeLabels: localizedFromCatalog('whatsNew420FleetBenchmarkRouteLabel'),
                videoGuideSlug: '39-multi-year-operational-analytics-and-fleet-benchmarking',
            },
            {
                id: 'visual-20-rule-threshold-editor',
                audience: 'admin',
                titles: localizedFromCatalog('whatsNew420VisualRuleEditorTitle'),
                summaries: localizedFromCatalog('whatsNew420VisualRuleEditorSummary'),
                helpTab: 2,
                route: '/extensions?tab=diagnostics',
                routeLabels: localizedFromCatalog('whatsNew420VisualRuleEditorRouteLabel'),
                videoGuideSlug: '40-visual-diagnostic-rule-editor-and-host-admin-console',
            },
            {
                id: 'zero-ssh-host-admin-console',
                audience: 'admin',
                titles: localizedFromCatalog('whatsNew420ZeroSshHostAdminTitle'),
                summaries: localizedFromCatalog('whatsNew420ZeroSshHostAdminSummary'),
                helpTab: 2,
                route: '/health?tab=infrastructure',
                routeLabels: localizedFromCatalog('whatsNew420ZeroSshHostAdminRouteLabel'),
                videoGuideSlug: '40-visual-diagnostic-rule-editor-and-host-admin-console',
            },
        ],
    },
    {
        version: '4.1.3',
        codename: 'Beignet',
        titles: localizedFromCatalog('whatsNew413ReleaseTitle'),
        subtitles: localizedFromCatalog('whatsNew413ReleaseSubtitle'),
        items: [
            {
                id: 'seasonal-yoy-analysis-rule-20',
                audience: 'all',
                titles: localizedFromCatalog('whatsNew413SeasonalTitle'),
                summaries: localizedFromCatalog('whatsNew413SeasonalSummary'),
                helpTab: 0,
                route: '/health?tab=issues',
                routeLabels: localizedFromCatalog('whatsNew413SeasonalRouteLabel'),
            },
            {
                id: 'two-phase-global-alarm-banner',
                audience: 'operator',
                titles: localizedFromCatalog('whatsNew413AlarmBannerTitle'),
                summaries: localizedFromCatalog('whatsNew413AlarmBannerSummary'),
                helpTab: 0,
                route: '/',
                routeLabels: localizedFromCatalog('whatsNew413AlarmBannerRouteLabel'),
            },
        ],
    },
    {
        version: '4.1.2',
        codename: 'Beignet',
        titles: {
            en: 'OSCAR 4.1.2 (Beignet) — Browser-Uploadable Predictive Maintenance Extensions',
            es: 'OSCAR 4.1.2 (Beignet) — Extensiones de mantenimiento predictivo desde el navegador',
            fr: 'OSCAR 4.1.2 (Beignet) — Extensions de maintenance prédictive téléversables',
            el: 'OSCAR 4.1.2 (Beignet) — Επεκτάσεις προβλεπτικής συντήρησης από τον περιηγητή',
        },
        subtitles: {
            en: 'Runtime Extension Domain #8 on /extensions?tab=diagnostics for browser-uploadable predictive maintenance rule packs & SPI advisors, paired with ISA-101 High-Performance HMI upgrades across /lane-view (Events-first Check Engine Light layout, local-time 24-hour Daily Baseline Profile + ±10% Normal Band) and the Global Active Alarm Banner (Watch Live + Alarm Queue).',
            es: 'Dominio de extensión #8 en /extensions?tab=diagnostics para cargar paquetes de reglas y asesores SPI de mantenimiento predictivo desde el navegador, junto con mejoras HMI ISA-101 en /lane-view (eventos primero con aviso tipo testigo de motor, perfil diario local de 24 h con banda normal ±10 %) y en la barra global de alarma activa (Ver en vivo + Cola de alarmas).',
            fr: 'Domaine d’extension #8 sur /extensions?tab=diagnostics pour téléverser packs de règles et greffons SPI de maintenance prédictive, accompagné d’améliorations IHM ISA-101 sur /lane-view (événements en priorité, bandeau voyant moteur, profil quotidien local 24 h avec bande normale ±10 %) et dans le bandeau d’alarme active (Voir en direct + File d’alarmes).',
            el: 'Τομέας επεκτάσεων #8 στο /extensions?tab=diagnostics για μεταφόρτωση πακέτων κανόνων & συμβούλων SPI προβλεπτικής συντήρησης, μαζί με βελτιώσεις HMI ISA-101 στην /lane-view (προτεραιότητα συμβάντων, συμπαγής ένδειξη συντήρησης, τοπικό 24ωρο ημερήσιο προφίλ με κανονική ζώνη ±10%) και στη γραμμή ενεργού συναγερμού (Ζωντανά + Ουρά συναγερμών).',
        },
        items: [
            {
                id: 'diagnostics-runtime-extension',
                audience: 'admin',
                titles: {
                    en: 'Runtime Extension Domain #8: Predictive Maintenance Rule Packs & SPI Advisors (/extensions?tab=diagnostics)',
                    es: 'Dominio de extensión #8: Paquetes de reglas y asesores de mantenimiento predictivo (/extensions?tab=diagnostics)',
                    fr: 'Domaine d’extension #8 : Packs de règles et conseillers de maintenance prédictive (/extensions?tab=diagnostics)',
                    el: 'Τομέας επεκτάσεων #8: Πακέτα κανόνων & σύμβουλοι προβλεπτικής συντήρησης (/extensions?tab=diagnostics)',
                },
                summaries: {
                    en: 'Open Predictive Maintenance on /extensions?tab=diagnostics (or click Manage Rule Packs & Plugins in Extensions inside Assessment Rules & Advisors on /health) to view active rule/advisor counts, threshold overrides, and disabled rules; download the starter rule pack template or export the active configuration; upload no-code diagnostics-rules.json packs or compiled Java SubsystemAssessmentRule / EquipmentDiagnosticAdvisor .jar / .zip plugins persisted under /var/lib/oscar/extensions/diagnostics/; and restore OSCAR’s 19 built-in rules and 6 advisors anytime with zero downtime.',
                    es: 'Abra Mantenimiento predictivo en /extensions?tab=diagnostics (o pulse Gestionar paquetes de reglas y complementos en Extensiones dentro de Reglas de evaluación y asesores en /health) para consultar el total de reglas/asesores activos, ajustes de umbral y reglas desactivadas; descargar el paquete inicial o exportar la configuración activa; cargar paquetes diagnostics-rules.json sin código o complementos Java SPI .jar / .zip persistentes en /var/lib/oscar/extensions/diagnostics/; y restaurar las 19 reglas y 6 asesores integrados en cualquier momento sin interrupciones.',
                    fr: 'Ouvrez Maintenance prédictive dans /extensions?tab=diagnostics (ou cliquez sur Gérer les packs de règles et greffons dans Extensions depuis Règles d’évaluation et conseillers sur /health) pour suivre le nombre de règles/conseillers actifs, les seuils personnalisés et les règles désactivées ; télécharger le pack de démarrage ou exporter la configuration active ; téléverser des packs sans code diagnostics-rules.json ou des greffons Java SPI .jar / .zip persistants sous /var/lib/oscar/extensions/diagnostics/ ; et rétablir les 19 règles et 6 conseillers intégrés sans interruption.',
                    el: 'Ανοίξτε την καρτέλα Προβλεπτική Συντήρηση στο /extensions?tab=diagnostics (ή πατήστε Διαχείριση πακέτων κανόνων & προσθέτων στις Επεκτάσεις μέσα στους Κανόνες αξιολόγησης & συμβούλους στο /health) για προβολή ενεργών κανόνων/συμβούλων, παρακάμψεων ορίων και απενεργοποιημένων κανόνων, λήψη αρχικού προτύπου ή εξαγωγή ενεργής διαμόρφωσης, μεταφόρτωση πακέτων diagnostics-rules.json ή προσθέτων Java SPI .jar / .zip στο /var/lib/oscar/extensions/diagnostics/, και άμεση επαναφορά στους 19 ενσωματωμένους κανόνες και 6 συμβούλους χωρίς διακοπή.',
                },
                helpTab: 0,
                route: '/extensions?tab=diagnostics',
                routeLabels: {
                    en: 'Open Predictive Maintenance Extensions',
                    es: 'Abrir Extensiones de mantenimiento predictivo',
                    fr: 'Ouvrir Extensions Maintenance prédictive',
                    el: 'Άνοιγμα Επεκτάσεων Προβλεπτικής Συντήρησης',
                },
            },
            {
                id: 'isa101-lane-hmi-and-alarm-routing',
                audience: 'operator',
                titles: {
                    en: 'ISA-101 HMI Upgrades: Events-First Lane View, Local-Time 24h Daily Profile & Alarm Queue Routing',
                    es: 'Mejoras HMI ISA-101: Vista de carril centrada en eventos, perfil diario local de 24 h y acceso a Cola de alarmas',
                    fr: 'Améliorations IHM ISA-101 : Vue de voie centrée sur les événements, profil 24 h en heure locale et File d’alarmes',
                    el: 'Βελτιώσεις HMI ISA-101: Προβολή λωρίδας με προτεραιότητα συμβάντων, τοπικό 24ωρο προφίλ & Ουρά συναγερμών',
                },
                summaries: {
                    en: 'On /lane-view, Events/Faults now appear immediately below live video with zero maintenance clutter when a lane is healthy (Long-Term Subsystem Health collapses to a 1-line Nominal summary below Events and auto-expands with a compact Check Engine banner above Events only on active Maintenance/Critical issues). The 24-Hour Daily Baseline Profile defaults to local site time with a Local/UTC toggle, plain-language conclusion pill, ±10% Normal Band, day-to-day spread ribbon, and collapsible Advanced Day-by-Day Matrix; the Global Active Alarm Banner now offers both Watch Live: <lane> and a companion Alarm Queue (/) button.',
                    es: 'En /lane-view, los eventos y fallos aparecen justo debajo del vídeo en vivo sin ruido visual cuando el carril está normal (Salud de subsistemas se contrae en una sola línea debajo de Eventos y solo muestra un aviso compacto y tendencias desplegadas ante incidencias activas de Mantenimiento/Críticas). El Perfil diario de línea base (24 h) usa por defecto la hora local con selector Local/UTC, conclusión clara, banda normal ±10 %, dispersión diaria y Matriz día a día plegable; la barra global de alarma activa ofrece ahora Ver en vivo: <carril> junto al botón Cola de alarmas (/).',
                    fr: 'Sur /lane-view, les événements et défauts s’affichent directement sous la vidéo en direct sans encombrement lorsque la voie est nominale (la section Santé long terme se replie en une ligne sous Événements et n’affiche un bandeau compact et les tendances dépliées qu’en cas d’avis Maintenance/Critique actif). Le Profil quotidien 24 h passe en heure locale par défaut avec bascule Locale/UTC, pastille de synthèse, bande normale ±10 %, enveloppe journalière et Matrice jour par jour repliable ; le bandeau d’alarme active propose désormais Voir en direct : <voie> et un bouton File d’alarmes (/).',
                    el: 'Στην /lane-view, τα συμβάντα και οι βλάβες εμφανίζονται αμέσως κάτω από το ζωντανό βίντεο χωρίς περιττό θόρυβο όταν η λωρίδα λειτουργεί φυσιολογικά (η Μακροχρόνια υγεία συμπτύσσεται σε μία γραμμή κάτω από τα Συμβάντα και αναπτύσσεται με συμπαγή ειδοποίηση μόνο σε ενεργά ζητήματα Συντήρησης/Κρίσιμα). Το 24ωρο ημερήσιο προφίλ ξεκινά σε τοπική ώρα με διακόπτη Τοπική/UTC, ετικέτα συμπεράσματος, κανονική ζώνη ±10%, εύρος ημερών και αναδιπλούμενο πίνακα ανά ημέρα· η καθολική γραμμή συναγερμού προσφέρει πλέον Ζωντανά: <λωρίδα> και κουμπί Ουρά συναγερμών (/).',
                },
                helpTab: 0,
                route: '/lane-view',
                routeLabels: {
                    en: 'Open Lane View',
                    es: 'Abrir Vista de carril',
                    fr: 'Ouvrir Vue de voie',
                    el: 'Άνοιγμα Προβολής λωρίδας',
                },
            },
        ],
    },
    {
        version: '4.1.1',
        codename: 'Beignet',
        titles: {
            en: 'OSCAR 4.1.1 (Beignet) — Predictive Subsystem Health, Bulk Triage & 4-Language Diagnostics',
            es: 'OSCAR 4.1.1 (Beignet) — Salud predictiva, triaje masivo y diagnósticos en 4 idiomas',
            fr: 'OSCAR 4.1.1 (Beignet) — Santé prédictive, tri groupé et diagnostics en 4 langues',
            el: 'OSCAR 4.1.1 (Beignet) — Προγνωστική υγεία, μαζική διαλογή & διαγνωστικά σε 4 γλώσσες',
        },
        subtitles: {
            en: 'Offline NMT Maintenance Handoff (Ed25519 Signed QR/JSON/CSV & Closed-Loop Service Receipt), bulk multi-select maintenance triage, universal 4-language diagnostics, Predictive Subsystem Health Training Academy Lab (2.6), refreshed 37-video / 64-screenshot guides, Collapsed Dashboard Exception Strip, Lane Trend Drawer, SUBSYSTEM_HEALTH reports, and Fleet Reliability Export.',
            es: 'Entrega de mantenimiento NMT sin conexión (QR/JSON/CSV firmado Ed25519 y recibo de servicio de circuito cerrado), triaje masivo, diagnósticos completos en 4 idiomas, laboratorio de Salud predictiva (2.6), 37 videoguías y 64 capturas actualizadas, franja de excepciones, tendencias por carril, informes SUBSYSTEM_HEALTH y exportación de fiabilidad de flota.',
            fr: 'Transfert maintenance NMT hors ligne (QR/JSON/CSV signé Ed25519 et reçu d’intervention en boucle fermée), tri groupé, diagnostics complets en 4 langues, atelier Santé prédictive (2.6), 37 guides vidéo et 64 captures synchronisés, bandeau d’exceptions, tendances par voie, rapports SUBSYSTEM_HEALTH et export fiabilité de flotte.',
            el: 'Παράδοση συντήρησης NMT εκτός δικτύου (υπογεγραμμένα QR/JSON/CSV Ed25519 & απόδειξη συντήρησης κλειστού βρόχου), μαζική διαλογή, πλήρη διαγνωστικά σε 4 γλώσσες, εργαστήριο Προγνωστικής υγείας (2.6), ενημερωμένοι 37 βιντεοοδηγοί & 64 στιγμιότυπα, λωρίδα εξαιρέσεων, τάσεις λωρίδας, αναφορές SUBSYSTEM_HEALTH και εξαγωγή αξιοπιστίας στόλου.',
        },
        items: [
            {
                id: 'nmt-maintenance-handoff',
                audience: 'operator',
                titles: {
                    en: 'NMT Maintenance Handoff: Ed25519 Signed QR/JSON/CSV & Closed-Loop Service Receipt (/health)',
                    es: 'Entrega de mantenimiento NMT: QR/JSON/CSV firmado Ed25519 y recibo de servicio (/health)',
                    fr: 'Transfert maintenance NMT : QR/JSON/CSV signé Ed25519 et reçu d’intervention (/health)',
                    el: 'Παράδοση συντήρησης NMT: υπογεγραμμένα QR/JSON/CSV Ed25519 & απόδειξη συντήρησης (/health)',
                },
                summaries: {
                    en: 'Click Maintenance Handoff (NMT) on /health?tab=issues (or Export Selected Handoff from the Bulk Triage bar) to export Ed25519-signed multi-frame QR codes (OSCAR-MH:1:), signed JSON, CSV worklists, and the site public key (.pem). Close the maintenance loop by scanning NMT Service Receipt QR frames (OSCAR-SR:1:) with a webcam, uploading .json/.txt files, or pasting receipt text with a mandatory dry-run preview before updating indicators and logging technician service annotations.',
                    es: 'Pulse Entrega de mantenimiento (NMT) en /health?tab=issues (o Exportar entrega seleccionada en la barra de Triaje masivo) para exportar códigos QR multiparte firmados con Ed25519 (OSCAR-MH:1:), JSON firmado, CSV y la clave pública del sitio (.pem). Cierre el ciclo escaneando recibos de servicio NMT (OSCAR-SR:1:) con cámara, cargando .json/.txt o pegando texto con vista previa previa obligatoria antes de actualizar indicadores y registrar anotaciones técnicas.',
                    fr: 'Cliquez sur Transfert maintenance (NMT) dans /health?tab=issues (ou Exporter le transfert sélectionné dans la barre de Tri groupé) pour exporter des QR multi-trames signés Ed25519 (OSCAR-MH:1:), JSON signé, CSV et la clé publique du site (.pem). Bouclez la maintenance en scannant les reçus d’intervention NMT (OSCAR-SR:1:) à la caméra, en important un fichier .json/.txt ou en collant le texte avec aperçu de simulation obligatoire avant d’actualiser les indicateurs et d’enregistrer les annotations techniques.',
                    el: 'Πατήστε Παράδοση συντήρησης (NMT) στο /health?tab=issues (ή Εξαγωγή επιλεγμένης παράδοσης από τη γραμμή Μαζικής διαλογής) για εξαγωγή υπογεγραμμένων πολυπλαισιακών QR Ed25519 (OSCAR-MH:1:), JSON, CSV και του δημόσιου κλειδιού (.pem). Κλείστε τον βρόχο συντήρησης σαρώνοντας αποδείξεις NMT (OSCAR-SR:1:) με κάμερα, μεταφορτώνοντας .json/.txt ή επικολλώντας κείμενο με υποχρεωτική δοκιμαστική προεπισκόπηση πριν ενημερωθούν οι δείκτες και καταγραφούν οι σημειώσεις συντήρησης.',
                },
                helpTab: 0,
                route: '/health?tab=issues',
                routeLabels: {
                    en: 'Open Maintenance Issues',
                    es: 'Abrir Avisos de mantenimiento',
                    fr: 'Ouvrir Avis de maintenance',
                    el: 'Άνοιγμα Ζητημάτων συντήρησης',
                },
            },
            {
                id: 'bulk-maintenance-triage-and-4lang-diagnostics',
                audience: 'all',
                titles: {
                    en: 'Bulk Multi-Select Maintenance Triage, Universal 4-Language Diagnostics & Training Lab 2.6 (/health)',
                    es: 'Triaje masivo de mantenimiento, diagnósticos en 4 idiomas y laboratorio de formación 2.6 (/health)',
                    fr: 'Tri groupé de maintenance, diagnostics en 4 langues et atelier de formation 2.6 (/health)',
                    el: 'Μαζική διαλογή συντήρησης, διαγνωστικά σε 4 γλώσσες & εκπαιδευτική άσκηση 2.6 (/health)',
                },
                summaries: {
                    en: 'Select individual issue checkboxes or group-header select-all checkboxes on /health?tab=issues to open the sticky Bulk Triage toolbar (Defer to Maintenance, Snooze, Dismiss at Baseline, Resolve, Reopen) with a shared note and optional grouped per-target service annotations for up to 100 indicators at once. Every issue card now displays plain-language localized titles, observed telemetry, possible causes, recommended checks, and advisor text across en, es, fr, and el with a subtle technical code footer chip — paired with new Supervisor Lab 2.6 and Video Guide #37.',
                    es: 'Marque casillas por fila o por cabecera de grupo en /health?tab=issues para abrir la barra fija de Triaje masivo (Diferir a mantenimiento, Posponer, Descartar en la línea base, Resolver, Reabrir) con nota compartida y anotaciones de servicio agrupadas por objetivo para hasta 100 avisos a la vez. Cada tarjeta ofrece títulos en lenguaje claro, telemetría observada, posibles causas, comprobaciones y texto de asesores en en, es, fr y el con una etiqueta discreta de código técnico — junto con el nuevo ejercicio de supervisor 2.6 y la Videoguía #37.',
                    fr: 'Cochez des lignes ou la case d’en-tête d’un groupe sur /health?tab=issues pour ouvrir la barre fixe de Tri groupé (Différer en maintenance, Reporter, Ignorer au niveau actuel, Résoudre, Rouvrir) avec note partagée et marqueurs d’intervention par cible jusqu’à 100 avis simultanément. Chaque fiche affiche intitulés en langage clair, télémétrie observée, causes possibles, vérifications recommandées et textes conseillers en en, es, fr et el avec une puce discrète de code technique — accompagnés du nouvel atelier superviseur 2.6 et du Guide vidéo #37.',
                    el: 'Επιλέξτε πλαίσια γραμμών ή επικεφαλίδας ομάδας στο /health?tab=issues για τη σταθερή γραμμή Μαζικής διαλογής (Αναβολή για συντήρηση, Προσωρινή αναβολή, Απόρριψη στο τρέχον επίπεδο, Επίλυση, Επανάνοιγμα) με κοινή σημείωση και προαιρετικές σημειώσεις συντήρησης ανά στόχο για έως 100 δείκτες ταυτόχρονα. Κάθε κάρτα εμφανίζει τίτλους σε απλή γλώσσα, παρατηρούμενη τηλεμετρία, πιθανές αιτίες, ελέγχους και οδηγίες συμβούλων σε en, es, fr και el με διακριτική ετικέτα τεχνικού κωδικού — μαζί με τη νέα άσκηση επόπτη 2.6 και τον Βιντεοοδηγό #37.',
                },
                helpTab: 0,
                route: '/health',
                routeLabels: {
                    en: 'Open Status of Health',
                    es: 'Abrir Estado de salud',
                    fr: 'Ouvrir État de santé',
                    el: 'Άνοιγμα Κατάστασης υγείας',
                },
                videoGuideSlug: '37-predictive-subsystem-health',
            },
            {
                id: 'predictive-subsystem-health',
                audience: 'all',
                titles: {
                    en: 'Long-Term Status of Health: 19 Built-In Maintenance Indicators, 50-Lane Matrix & Smart Re-Arming (/health)',
                    es: 'Salud a largo plazo: 19 indicadores integrados, matriz de 50 carriles y reactivación inteligente (/health)',
                    fr: 'Santé à long terme : 19 indicateurs intégrés, matrice 50 voies et réarmement intelligent (/health)',
                    el: 'Μακροχρόνια υγεία: 19 ενσωματωμένοι δείκτες, πίνακας 50 λωρίδων & έξυπνη επανενεργοποίηση (/health)',
                },
                summaries: {
                    en: 'Monitor 19 built-in evidence-first diagnostic indicators across radiation detectors, lane motion, camera optics/OCR, mobile detectors, host hardware, and operational stability. Inspect the 14/30-day Fleet Health Matrix, correlated multi-lane outages, Mobile Spectroscopic Units, and read-only Host Hardware cards, and snooze or dismiss indicators with Smart Re-Arming if rates worsen.',
                    es: 'Supervise 19 indicadores de diagnóstico integrados basados en evidencia para detectores de radiación, movimiento de carriles, cámaras/OCR, detectores móviles, hardware del servidor y estabilidad operativa. Explore la Matriz de salud de la flota de 14/30 días, cortes correlacionados, unidades móviles y tarjetas de hardware de solo lectura, y posponga o descarte avisos con reactivación automática si empeoran.',
                    fr: 'Surveillez 19 indicateurs de diagnostic intégrés fondés sur les preuves (détecteurs de radiation, mouvement de voie, caméras/OCR, unités mobiles, matériel hôte et stabilité). Consultez la Matrice de santé de la flotte sur 14/30 jours, les pannes corrélées, les unités mobiles et l’état matériel en lecture seule, et reportez ou ignorez les alertes avec réarmement automatique en cas de dégradation.',
                    el: 'Παρακολουθήστε 19 ενσωματωμένους διαγνωστικούς δείκτες τεκμηρίωσης για ανιχνευτές ακτινοβολίας, κίνηση λωρίδων, κάμερες/OCR, κινητούς ανιχνευτές, υλικό διακομιστή και λειτουργική σταθερότητα. Επιθεωρήστε τον Πίνακα υγείας στόλου 14/30 ημερών, συσχετισμένες διακοπές, κινητές μονάδες και κάρτες υλικού μόνο ανάγνωσης, με αναβολή ή απόρριψη και αυτόματη επανενεργοποίηση αν η τάση επιδεινωθεί.',
                },
                helpTab: 2,
                route: '/health',
                routeLabels: {
                    en: 'Open Status of Health',
                    es: 'Abrir Estado de salud',
                    fr: 'Ouvrir État de santé',
                    el: 'Άνοιγμα Κατάστασης υγείας',
                },
                videoGuideSlug: '37-predictive-subsystem-health',
            },
            {
                id: 'collapsed-dashboard-exception-strip',
                audience: 'operator',
                titles: {
                    en: 'Collapsed Dashboard Exception Strip (/) — Active Alarms Above the Fold',
                    es: 'Franja contraída de excepciones en el Panel (/) — Alarmas activas en primer plano',
                    fr: 'Bandeau d’exceptions réduit sur le Tableau de bord (/) — Alarmes actives visibles d’emblée',
                    el: 'Συνεπτυγμένη λωρίδα εξαιρέσεων στον Πίνακα ελέγχου (/) — Ενεργοί συναγερμοί σε πρώτο πλάνο',
                },
                summaries: {
                    en: 'Lane Status now starts collapsed on Dashboard (/) so the Active Alarm Table sits immediately above the fold on 50-lane portals. Only non-zero issue pills (Cameras down, RPMs offline, Tampers active, Maintenance) appear with quick-jump popovers — or a compact All Subsystems Nominal badge — while Expand Lane Status restores the full grid in one click.',
                    es: 'El Estado del carril inicia contraído en el Panel (/) para mostrar la tabla de alarmas activas de inmediato en portales de 50 carriles. Solo aparecen etiquetas con incidencias activas (cámaras caídas, RPM sin conexión, manipulaciones, mantenimiento) con acceso rápido, o una insignia de normalidad, y un clic expande la cuadrícula completa.',
                    fr: 'L’État des voies démarre réduit sur le Tableau de bord (/) afin d’afficher immédiatement le tableau des alarmes actives sur les sites de 50 voies. Seuls les indicateurs non nuls (caméras hors ligne, RPM déconnectés, sabotages, maintenance) s’affichent avec fenêtres d’accès rapide — ou un badge nominal — et un clic déplie la grille complète.',
                    el: 'Η Κατάσταση λωρίδων ξεκινά συνεπτυγμένη στον Πίνακα ελέγχου (/) ώστε ο πίνακας ενεργών συναγερμών να εμφανίζεται αμέσως σε εγκαταστάσεις 50 λωρίδων. Προβάλλονται μόνο ενεργές εξαιρέσεις (κάμερες/RPM εκτός, παραβιάσεις, συντήρηση) με άμεση μετάβαση ή ένδειξη φυσιολογικής λειτουργίας, με ανάπτυξη σε ένα κλικ.',
                },
                helpTab: 0,
                route: '/',
                routeLabels: {
                    en: 'Open Dashboard',
                    es: 'Abrir Panel',
                    fr: 'Ouvrir Tableau de bord',
                    el: 'Άνοιγμα Πίνακα ελέγχου',
                },
                videoGuideSlug: '09-dashboard-monitoring-and-quick-adjudication',
            },
            {
                id: 'lane-long-term-trends-and-backfill',
                audience: 'operator',
                titles: {
                    en: 'Lane Trend Drawer (/lane-view), Assessment Rules & Advisors & Historical Backfill (/health)',
                    es: 'Tendencias por carril (/lane-view), reglas y asesores e indexación histórica (/health)',
                    fr: 'Tendances par voie (/lane-view), règles et conseillers et indexation historique (/health)',
                    el: 'Τάσεις λωρίδας (/lane-view), κανόνες & σύμβουλοι και ιστορική ευρετηρίαση (/health)',
                },
                summaries: {
                    en: 'Expand Long-Term Baseline & Diagnostics on /lane-view for 7/30/90-day Site Peer Envelope charts (with per-channel g1–g4 / n1–n4 traces), UTC Diurnal Clock Heatmaps, Event Burst Barcodes, and Log Maintenance Action markers. On /health, review registered Layer 1 Assessment Rules and Layer 2 Advisors, and track newest-first Historical Rollup Backfill with admin Pause/Resume/Rebuild controls.',
                    es: 'Abra Línea base y diagnósticos a largo plazo en /lane-view para gráficos de 7/30/90 días frente a pares del sitio (con trazas g1–g4 / n1–n4), mapas de calor diurnos UTC, líneas de ráfagas de fallos y marcadores de mantenimiento. En /health, consulte las Reglas de evaluación y asesores registrados y supervise la indexación histórica con controles de pausa, reanudación y reconstrucción.',
                    fr: 'Dépliez Ligne de base et diagnostics long terme dans /lane-view pour afficher les courbes 7/30/90 jours face aux pairs du site (traces g1–g4 / n1–n4), cartes thermiques diurnes UTC, frises d’anomalies et marqueurs de maintenance. Sur /health, consultez les Règles d’évaluation et conseillers actifs et suivez l’indexation historique avec commandes Pause, Reprendre et Reconstruire.',
                    el: 'Αναπτύξτε τη Μακροχρόνια γραμμή βάσης & διαγνωστικά στην /lane-view για διαγράμματα 7/30/90 ημερών έναντι ομότιμων λωρίδων (με κανάλια g1–g4 / n1–n4), ημερήσιους θερμικούς χάρτες UTC, χρονολόγιο βλαβών και καταχώριση συντήρησης. Στην /health, επιθεωρήστε τους Κανόνες αξιολόγησης & συμβούλους και την ιστορική ευρετηρίαση με ελέγχους Παύσης/Συνέχισης/Ανακατασκευής.',
                },
                helpTab: 2,
                route: '/lane-view',
                routeLabels: {
                    en: 'Open Lane View',
                    es: 'Abrir Vista de carril',
                    fr: 'Ouvrir Vue de voie',
                    el: 'Άνοιγμα Προβολής λωρίδας',
                },
            },
            {
                id: 'subsystem-health-report-and-fleet-export',
                audience: 'supervisor',
                titles: {
                    en: 'Subsystem Health Report (SUBSYSTEM_HEALTH) & Air-Gap-Safe Fleet Reliability Export',
                    es: 'Informe de salud de subsistemas (SUBSYSTEM_HEALTH) y exportación segura de fiabilidad de flota',
                    fr: 'Rapport Santé des sous-systèmes (SUBSYSTEM_HEALTH) et export fiabilité de flotte hors ligne',
                    el: 'Αναφορά υγείας υποσυστημάτων (SUBSYSTEM_HEALTH) & ασφαλής εξαγωγή αξιοπιστίας στόλου',
                },
                summaries: {
                    en: 'Generate streaming Subsystem Health & Maintenance History reports (SUBSYSTEM_HEALTH) in PDF, CSV, JSON, and Excel (.xlsx) from /report, and compare Active Maintenance and Offline Subsystems across sites on /national-view. Administrators can also preview and download voluntary, de-identified Fleet Reliability JSON packages from /health with zero site, vehicle, media, or operator identifiers.',
                    es: 'Genere informes de Estado de subsistemas e historial de mantenimiento (SUBSYSTEM_HEALTH) en PDF, CSV, JSON y Excel (.xlsx) desde /report, y compare el mantenimiento activo y los subsistemas sin conexión en /national-view. Los administradores también pueden previsualizar y descargar paquetes JSON voluntarios y anonimizados de fiabilidad de flota en /health sin identificadores de sitio, vehículos, medios ni texto libre.',
                    fr: 'Générez en continu des rapports Santé des sous-systèmes et historique de maintenance (SUBSYSTEM_HEALTH) en PDF, CSV, JSON et Excel (.xlsx) depuis /report, et comparez la maintenance active et les sous-systèmes hors ligne sur /national-view. Les administrateurs peuvent aussi prévisualiser et télécharger depuis /health un export JSON volontaire et anonymisé de fiabilité de flotte, sans identifiants de site, véhicule, média ou note libre.',
                    el: 'Δημιουργήστε αναφορές ροής Υγείας υποσυστημάτων & ιστορικού συντήρησης (SUBSYSTEM_HEALTH) σε PDF, CSV, JSON και Excel (.xlsx) από το /report, και συγκρίνετε την ενεργή συντήρηση και τα υποσυστήματα εκτός σύνδεσης στο /national-view. Οι διαχειριστές μπορούν επίσης να προεπισκοπήσουν και να εξαγάγουν από το /health ανωνυμοποιημένα πακέτα JSON αξιοπιστίας στόλου χωρίς αναγνωριστικά εγκατάστασης, οχημάτων, πολυμέσων ή ελεύθερου κειμένου.',
                },
                helpTab: 1,
                route: '/report',
                routeLabels: {
                    en: 'Open Report Generator',
                    es: 'Abrir Generador de informes',
                    fr: 'Ouvrir Générateur de rapports',
                    el: 'Άνοιγμα Δημιουργίας αναφορών',
                },
            },
        ],
    },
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
