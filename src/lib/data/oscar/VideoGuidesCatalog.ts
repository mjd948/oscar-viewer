import { Locale } from '@/app/contexts/LanguageContext';

export type VideoGuideTrackId = 'A' | 'B' | 'C';

export interface VideoGuideCaptionTrack {
    locale: Locale;
    label: string;
    src: string;
}

export const VIDEO_GUIDE_CAPTION_LOCALES: readonly Locale[] = ['en', 'es', 'fr', 'el'];

export const VIDEO_GUIDE_CAPTION_LABELS: Record<Locale, string> = {
    en: 'English',
    es: 'Español',
    fr: 'Français',
    el: 'Ελληνικά',
};

export interface VideoGuideEntry {
    badge: string;
    slug: string;
    track: VideoGuideTrackId;
    durationLabel: string;
    sizeLabel: string;
    mp4Url: string;
    vttUrl: string;
    captionUrlsByLocale: Record<Locale, string>;
    srtUrl: string;
    titles: Record<Locale, string>;
    summaries: Record<Locale, string>;
}

export function getVideoGuideCaptionTracks(
    guide: Pick<VideoGuideEntry, 'slug' | 'captionUrlsByLocale'>,
): VideoGuideCaptionTrack[] {
    return VIDEO_GUIDE_CAPTION_LOCALES.map((loc) => ({
        locale: loc,
        label: VIDEO_GUIDE_CAPTION_LABELS[loc],
        src: guide.captionUrlsByLocale[loc],
    }));
}

export function syncVideoElementCaptionLocale(
    videoEl: HTMLVideoElement | null,
    locale: Locale,
): void {
    if (!videoEl) return;
    const targetLocale: Locale = VIDEO_GUIDE_CAPTION_LABELS[locale] ? locale : 'en';
    const trackEls = videoEl.querySelectorAll('track');
    trackEls.forEach((trackEl) => {
        if (trackEl.kind && trackEl.kind !== 'captions' && trackEl.kind !== 'subtitles') return;
        const lang = trackEl.srclang || trackEl.getAttribute('srclang') || '';
        const isMatch = lang === targetLocale;
        trackEl.default = isMatch;
        if (trackEl.track) {
            trackEl.track.mode = isMatch ? 'showing' : 'disabled';
        }
    });
    if (videoEl.textTracks) {
        for (let i = 0; i < videoEl.textTracks.length; i++) {
            const track = videoEl.textTracks[i];
            if (!track || (track.kind !== 'captions' && track.kind !== 'subtitles')) continue;
            track.mode = track.language === targetLocale ? 'showing' : 'disabled';
        }
    }
}

export interface VideoGuideUiStrings {
    contextualStripLabel: string;
    watchButtonLabel: (badge: string, durationLabel: string) => string;
    watchButtonAriaLabel: (visibleLabel: string, guideTitle: string, contextTitle?: string) => string;
    closeVideoLabel: string;
    captionsNote: string;
    localCatalogCardTitle: string;
    localCatalogCardDesc: string;
    openLocalCatalogButtonLabel: string;
    openGithubCatalogButtonLabel: string;
    inAppCatalogHeading: string;
    inAppCatalogHint: string;
    tracks: Record<VideoGuideTrackId, string>;
}

const makeGuide = (
    badge: string,
    slug: string,
    track: VideoGuideTrackId,
    durationLabel: string,
    sizeLabel: string,
    titles: Record<Locale, string>,
    summaries: Record<Locale, string>,
): VideoGuideEntry => ({
    badge,
    slug,
    track,
    durationLabel,
    sizeLabel,
    mp4Url: `/video-guides/videos/${slug}.mp4`,
    vttUrl: `/video-guides/captions/${slug}.vtt`,
    captionUrlsByLocale: {
        en: `/video-guides/captions/${slug}.vtt`,
        es: `/video-guides/captions/es/${slug}.vtt`,
        fr: `/video-guides/captions/fr/${slug}.vtt`,
        el: `/video-guides/captions/el/${slug}.vtt`,
    },
    srtUrl: `/video-guides/captions/${slug}.srt`,
    titles,
    summaries,
});

export const VIDEO_GUIDES_CATALOG: readonly VideoGuideEntry[] = [
    makeGuide(
        '01',
        '01-deployment-init-and-credentials',
        'A',
        '28.5s',
        '587.7 KiB',
        {
            en: 'Initialize OSCAR Deployment, Admin Credentials & TLS',
            es: 'Inicializar despliegue de OSCAR, credenciales de administrador y TLS',
            fr: 'Initialiser le déploiement OSCAR, les identifiants administrateur et TLS',
            el: 'Αρχικοποίηση εγκατάστασης OSCAR, διαπιστευτηρίων διαχειριστή & TLS',
        },
        {
            en: 'Extract a clean release archive, initialize administrator credentials and TLS SAN certificates with oscar init, and verify healthy startup.',
            es: 'Extraiga un archivo de versión limpio, inicialice credenciales y certificados TLS SAN con oscar init y verifique el arranque saludable.',
            fr: 'Extrayez une archive propre, initialisez les identifiants administrateur et les certificats TLS SAN avec oscar init et vérifiez l’état sain.',
            el: 'Εξαγάγετε καθαρό αρχείο έκδοσης, αρχικοποιήστε διαπιστευτήρια και πιστοποιητικά TLS SAN με το oscar init και επιβεβαιώστε την υγιή εκκίνηση.',
        },
    ),
    makeGuide(
        '02',
        '02-clean-directory-upgrade',
        'A',
        '29.5s',
        '519.6 KiB',
        {
            en: 'Upgrade OSCAR in a Clean Release Directory',
            es: 'Actualizar OSCAR en un directorio de versión limpio',
            fr: 'Mettre à niveau OSCAR dans un répertoire de version propre',
            el: 'Αναβάθμιση του OSCAR σε καθαρό κατάλογο έκδοσης',
        },
        {
            en: 'Verify a pre-upgrade snapshot, copy only .env, secrets/, and tls/ into a newly extracted release folder, and run oscar upgrade.',
            es: 'Verifique una copia previa, copie únicamente .env, secrets/ y tls/ en una carpeta recién extraída y ejecute oscar upgrade.',
            fr: 'Vérifiez une sauvegarde préalable, copiez uniquement .env, secrets/ et tls/ dans un dossier neuf et exécutez oscar upgrade.',
            el: 'Επαληθεύστε αντίγραφο ασφαλείας, αντιγράψτε μόνο .env, secrets/ και tls/ σε νέο φάκελο έκδοσης και εκτελέστε oscar upgrade.',
        },
    ),
    makeGuide(
        '03',
        '03-archive-and-snapshot-backup',
        'A',
        '28.5s',
        '545.2 KiB',
        {
            en: 'Verify Parquet Cold-Tier Archives & Single-Snapshot Backup',
            es: 'Verificar archivos Parquet de nivel frío y copia de seguridad instantánea',
            fr: 'Vérifier les archives froides Parquet et la sauvegarde instantanée unique',
            el: 'Επαλήθευση ψυχρών αρχείων Parquet & αντιγράφου ασφαλείας στιγμιοτύπου',
        },
        {
            en: 'Inspect PARQUET_PRIMARY cold-tier generation status, verify SHA-256 parity receipts, and run a coordinated single-snapshot backup.',
            es: 'Inspeccione el estado de generaciones PARQUET_PRIMARY, valide recibos SHA-256 y ejecute una copia instantánea coordinada.',
            fr: 'Inspectez l’état des générations PARQUET_PRIMARY, vérifiez les reçus SHA-256 et exécutez une sauvegarde coordonnée.',
            el: 'Ελέγξτε την κατάσταση γενεών PARQUET_PRIMARY, επαληθεύστε αποδείξεις SHA-256 και εκτελέστε συντονισμένο αντίγραφο ασφαλείας.',
        },
    ),
    makeGuide(
        '04',
        '04-admin-oscar-service-and-custom-codes',
        'B',
        '41.5s',
        '1040.3 KiB',
        {
            en: 'Configure OSCAR Service Retention & Custom Disposition Codes',
            es: 'Configurar retención del Servicio OSCAR y códigos personalizados',
            fr: 'Configurer la rétention du Service OSCAR et les codes personnalisés',
            el: 'Ρύθμιση διατήρησης Υπηρεσίας OSCAR & προσαρμοσμένων κωδικών διάθεσης',
        },
        {
            en: 'Open Services -> OSCAR Service in SensorHub Admin to review 5-JPEG media retention, storage-pressure thresholds, and custom disposition codes.',
            es: 'Abra Servicios -> Servicio OSCAR en SensorHub Admin para revisar la retención de 5 JPEG, umbrales de almacenamiento y códigos personalizados.',
            fr: 'Ouvrez Services -> Service OSCAR dans SensorHub Admin pour ajuster la rétention 5 JPEG, les seuils de stockage et les codes personnalisés.',
            el: 'Ανοίξτε Υπηρεσίες -> Υπηρεσία OSCAR στη διαχείριση SensorHub για έλεγχο διατήρησης 5 JPEG, ορίων δίσκου και προσαρμοσμένων κωδικών.',
        },
    ),
    makeGuide(
        '05',
        '05-admin-lane-spreadsheet-sync',
        'B',
        '30s',
        '682.8 KiB',
        {
            en: 'Sync Multi-Lane Spreadsheet Configuration (config.csv)',
            es: 'Sincronizar hoja de cálculo multicarril (config.csv)',
            fr: 'Synchroniser la feuille de calcul multivoie (config.csv)',
            el: 'Συγχρονισμός υπολογιστικού φύλλου πολλαπλών λωρίδων (config.csv)',
        },
        {
            en: 'Import or download config.csv in OSCAR Service to provision RPM endpoints, RTSP cameras, and OperationalViews assignments in bulk.',
            es: 'Importe o descargue config.csv en el Servicio OSCAR para aprovisionar RPM, cámaras RTSP y asignaciones OperationalViews de forma masiva.',
            fr: 'Importez ou téléchargez config.csv dans le Service OSCAR pour configurer en bloc les RPM, caméras RTSP et vues opérationnelles.',
            el: 'Εισαγάγετε ή λάβετε το config.csv στην Υπηρεσία OSCAR για μαζική ρύθμιση πυλών RPM, καμερών RTSP και αναθέσεων OperationalViews.',
        },
    ),
    makeGuide(
        '06',
        '06-admin-manual-lane-and-site-diagram',
        'B',
        '41s',
        '1078.5 KiB',
        {
            en: 'Configure a Lane System & Georeferenced Site Diagram',
            es: 'Configurar un sistema de carril y plano georreferenciado del sitio',
            fr: 'Configurer un système de voie et un plan du site géoréférencé',
            el: 'Ρύθμιση συστήματος λωρίδας & γεωαναφερθέντος διαγράμματος εγκατάστασης',
        },
        {
            en: 'Inspect Lane System coordinates, Extended Occupancy Threshold, and camera/RPM options, then upload a georeferenced Site Diagram.',
            es: 'Revise coordenadas del carril, umbral de ocupación prolongada y opciones de cámara/RPM, y cargue un plano georreferenciado del sitio.',
            fr: 'Inspectez les coordonnées de voie, le seuil d’occupation prolongée et les options caméra/RPM, puis chargez un plan du site géoréférencé.',
            el: 'Ελέγξτε συντεταγμένες λωρίδας, όριο παρατεταμένης διέλευσης και ρυθμίσεις κάμερας/RPM και μεταφορτώστε γεωαναφερθέν διάγραμμα.',
        },
    ),
    makeGuide(
        '07',
        '07-admin-eml-plugin-setup',
        'B',
        '27s',
        '1939.6 KiB',
        {
            en: 'Upload External EML VM-250 Plugin & Enable Per-Lane EML',
            es: 'Cargar complemento externo EML VM-250 y activar EML por carril',
            fr: 'Charger le module externe EML VM-250 et activer l’EML par voie',
            el: 'Μεταφόρτωση εξωτερικού προσθέτου EML VM-250 & ενεργοποίηση EML ανά λωρίδα',
        },
        {
            en: 'Upload a licensed Enhanced Machine Learning (EML) VM-250 .jar plugin in OSCAR Service and enable per-lane EML for Code 9999 auto-adjudication.',
            es: 'Cargue el complemento .jar con licencia de Aprendizaje Automático Mejorado (EML) VM-250 y habilite EML por carril para Código 9999.',
            fr: 'Chargez le module .jar sous licence d’Apprentissage Automatique Amélioré (EML) VM-250 et activez l’EML par voie pour le Code 9999.',
            el: 'Μεταφορτώστε το αδειοδοτημένο πρόσθετο .jar Ενισχυμένης Μηχανικής Μάθησης (EML) VM-250 και ενεργοποιήστε το EML ανά λωρίδα (Κωδικός 9999).',
        },
    ),
    makeGuide(
        '08',
        '08-viewer-signin-language-and-nodes',
        'C',
        '31.5s',
        '3838.2 KiB',
        {
            en: 'Sign In to OSCAR Viewer, Switch Language & Manage Nodes',
            es: 'Iniciar sesión en OSCAR Viewer, cambiar idioma y gestionar nodos',
            fr: 'Se connecter à OSCAR Viewer, changer la langue et gérer les nœuds',
            el: 'Σύνδεση στο OSCAR Viewer, αλλαγή γλώσσας & διαχείριση κόμβων',
        },
        {
            en: 'Authenticate with Keep me signed in or offline Passkey, switch localization live across 4 languages, open the Operator Quick Guide (?), and manage federated nodes.',
            es: 'Autentíquese con sesión persistente o Passkey sin conexión, cambie entre 4 idiomas en vivo, abra la guía rápida (?) y gestione nodos federados.',
            fr: 'Authentifiez-vous avec session persistante ou clé Passkey hors ligne, changez la langue parmi 4 langues, ouvrez le guide (?) et gérez les nœuds fédérés.',
            el: 'Συνδεθείτε με μόνιμη συνεδρία ή Passkey εκτός δικτύου, αλλάξτε ζωντανά μεταξύ 4 γλωσσών, ανοίξτε τον οδηγό χειριστή (?) και διαχειριστείτε ομόσπονδους κόμβους.',
        },
    ),
    makeGuide(
        '09',
        '09-dashboard-monitoring-and-quick-adjudication',
        'C',
        '29.5s',
        '2274.1 KiB',
        {
            en: 'Monitor Live 50-Lane Dashboard & Inspect Alarm Rows',
            es: 'Supervisar el panel en vivo de 50 carriles e inspeccionar alarmas',
            fr: 'Surveiller le tableau de bord 50 voies en direct et inspecter les alarmes',
            el: 'Παρακολούθηση ζωντανού πίνακα 50 λωρίδων & επιθεώρηση συναγερμών',
        },
        {
            en: 'Monitor real-time lane tiles and unread alarm occupancy rows on the Dashboard, customize panels, and launch rapid alarm review.',
            es: 'Supervise mosaicos de carriles y alarmas no leídas en tiempo real en el Panel, personalice vistas e inicie la revisión rápida.',
            fr: 'Surveillez les tuiles de voies et les alarmes non lues en direct sur le Tableau de bord, personnalisez l’affichage et lancez l’examen rapide.',
            el: 'Παρακολουθήστε ζωντανά τις κάρτες λωρίδων και τους μη αναγνωσμένους συναγερμούς στον Πίνακα ελέγχου και ξεκινήστε ταχεία αξιολόγηση.',
        },
    ),
    makeGuide(
        '10',
        '10-operational-views-scoping',
        'C',
        '29s',
        '1164.3 KiB',
        {
            en: 'Scope Workstation Lanes with Fail-Closed Operational Views',
            es: 'Delimitar carriles por estación mediante Vistas Operativas seguras',
            fr: 'Restreindre les voies d’un poste avec les Vues Opérationnelles sécurisées',
            el: 'Περιορισμός λωρίδων σταθμού εργασίας με ασφαλείς Λειτουργικές Προβολές',
        },
        {
            en: 'Apply ?view=<key> workstation URLs to restrict Dashboard, Events, Status of Health, and Reports to assigned portal lanes.',
            es: 'Aplique direcciones ?view=<clave> para limitar Panel, Eventos, Estado de salud e Informes a los carriles asignados.',
            fr: 'Appliquez les URL ?view=<clé> pour restreindre Tableau de bord, Événements, État de santé et Rapports aux voies assignées.',
            el: 'Χρησιμοποιήστε διευθύνσεις ?view=<κλειδί> για περιορισμό του Πίνακα, των Συμβάντων, της Υγείας και των Αναφορών στις ανατεθειμένες λωρίδες.',
        },
    ),
    makeGuide(
        '11',
        '11-live-lane-video-and-charts',
        'C',
        '62s',
        '3584.1 KiB',
        {
            en: 'Inspect Live Lane Camera Stream & Gamma/Neutron Waveforms',
            es: 'Inspeccionar vídeo en vivo del carril y curvas gamma/neutrones',
            fr: 'Inspecter le flux caméra en direct et les courbes gamma/neutrons',
            el: 'Επιθεώρηση ζωντανού βίντεο λωρίδας & καμπυλών γάμμα/νετρονίων',
        },
        {
            en: 'Open Live Lane View from a lane tile to monitor low-latency camera video alongside synchronized gamma and neutron count-rate traces.',
            es: 'Abra la vista en vivo desde un carril para ver vídeo de baja latencia junto a trazas sincronizadas de conteo gamma y de neutrones.',
            fr: 'Ouvrez la vue en direct d’une voie pour suivre la vidéo caméra à faible latence avec les courbes synchronisées gamma et neutrons.',
            el: 'Ανοίξτε τη ζωντανή προβολή λωρίδας για παρακολούθηση βίντεο χαμηλής καθυστέρησης μαζί με συγχρονισμένες καμπύλες γάμμα και νετρονίων.',
        },
    ),
    makeGuide(
        '12',
        '12-event-log-filtering-and-adjudication-codes',
        'C',
        '56.5s',
        '4116.8 KiB',
        {
            en: 'Filter Event Log by Vehicle ID, Adjudication Code & Event UUID',
            es: 'Filtrar el registro de eventos por vehículo, código de adjudicación y UUID',
            fr: 'Filtrer le journal des événements par véhicule, code d’adjudication et UUID',
            el: 'Φιλτράρισμα ιστορικού συμβάντων ανά όχημα, κωδικό αξιολόγησης & UUID',
        },
        {
            en: 'Search historical occupancies by Vehicle / ISO 6346 Container ID, Event UUID, time window, and Adjudication Code (including 9998 & 9999).',
            es: 'Busque ocupaciones históricas por ID de vehículo / contenedor ISO 6346, UUID, ventana temporal y Código de adjudicación (9998 y 9999).',
            fr: 'Recherchez l’historique par ID de véhicule / conteneur ISO 6346, UUID, plage horaire et Code d’adjudication (dont 9998 et 9999).',
            el: 'Αναζητήστε διελεύσεις ανά ID οχήματος / εμπορευματοκιβωτίου ISO 6346, UUID, χρονικό παράθυρο και Κωδικό αξιολόγησης (9998 & 9999).',
        },
    ),
    makeGuide(
        '13',
        '13-event-details-adjudication-and-daily-file',
        'C',
        '39s',
        '2159.0 KiB',
        {
            en: 'Review Retained 5-Frame Media, Daily File Output & Adjudicate',
            es: 'Revisar los 5 fotogramas retenidos, el archivo diario y adjudicar',
            fr: 'Examiner les 5 images conservées, le fichier quotidien et adjuger',
            el: 'Έλεγχος διατηρούμενων 5 καρέ, ημερήσιου αρχείου & υποβολή αξιολόγησης',
        },
        {
            en: 'Inspect retained 5-frame JPEG evidence, radiation profiles, spectroscopic spectra, and raw RPM Daily File records, then submit an adjudication.',
            es: 'Inspeccione los 5 fotogramas JPEG retenidos, perfiles de radiación, espectros y registros del archivo diario RPM antes de adjudicar.',
            fr: 'Inspectez les 5 images JPEG conservées, les profils radiologiques, les spectres et le fichier quotidien RPM, puis soumettez l’adjudication.',
            el: 'Επιθεωρήστε τα 5 διατηρούμενα καρέ JPEG, τις καμπύλες ακτινοβολίας, τα φάσματα και το ημερήσιο αρχείο RPM και υποβάλετε αξιολόγηση.',
        },
    ),
    makeGuide(
        '14',
        '14-airgapped-alarm-qr-transfer',
        'C',
        '27s',
        '1628.5 KiB',
        {
            en: 'Export Signed Alarm QR & Verify Offline on Air-Gapped Transfer',
            es: 'Exportar código QR firmado y verificar alarmas sin conexión',
            fr: 'Exporter un QR d’alarme signé et le vérifier hors ligne',
            el: 'Εξαγωγή υπογεγραμμένου QR συναγερμού & επαλήθευση εκτός δικτύου',
        },
        {
            en: 'Export a compact alarm QR code or .oscar-alarm.json bundle and verify its cryptographic integrity and count curves on an air-gapped workstation.',
            es: 'Exporte un código QR compacto o paquete .oscar-alarm.json y verifique su integridad y curvas de conteo en una estación sin conexión.',
            fr: 'Exportez un code QR compact ou fichier .oscar-alarm.json et vérifiez son intégrité et ses courbes sur un poste isolé hors réseau.',
            el: 'Εξαγάγετε κωδικό QR ή αρχείο .oscar-alarm.json και επαληθεύστε την ακεραιότητα και τις καμπύλες μετρήσεων σε απομονωμένο σταθμό.',
        },
    ),
    makeGuide(
        '15',
        '15-status-of-health-and-site-map',
        'C',
        '29.5s',
        '2176.5 KiB',
        {
            en: 'Monitor RPM/Camera Status of Health & Georeferenced Site Map',
            es: 'Supervisar el Estado de salud de RPM/cámaras y el Mapa del sitio',
            fr: 'Surveiller l’État de santé RPM/caméras et la Carte du site',
            el: 'Παρακολούθηση Κατάστασης υγείας RPM/καμερών & Χάρτη εγκατάστασης',
        },
        {
            en: 'Check live RPM and camera connectivity, Gamma/Neutron/Tamper/Extended Occupancy fault indicators, and georeferenced lane markers.',
            es: 'Compruebe la conectividad en vivo de RPM y cámaras, indicadores de fallos/manipulación y marcadores de carril en el mapa del sitio.',
            fr: 'Vérifiez la connectivité en direct des RPM et caméras, les indicateurs de défaut/sabotage et les marqueurs sur la carte géoréférencée.',
            el: 'Ελέγξτε τη ζωντανή σύνδεση πυλών RPM και καμερών, τις ενδείξεις βλαβών/παραβίασης και τους δείκτες λωρίδων στον χάρτη.',
        },
    ),
    makeGuide(
        '16',
        '16-national-statistics-and-reports',
        'C',
        '34.5s',
        '900.9 KiB',
        {
            en: 'Analyze National View Statistics & Generate Multi-Format Reports',
            es: 'Analizar estadísticas nacionales y generar informes multiformato',
            fr: 'Analyser les statistiques nationales et générer des rapports multiformats',
            el: 'Ανάλυση εθνικών στατιστικών & δημιουργία αναφορών πολλαπλών μορφών',
        },
        {
            en: 'Compare multi-node statistics in National View and generate PDF, CSV, JSON, and Excel (.xlsx) operational and adjudication reports.',
            es: 'Compare estadísticas multinodo en Vista Nacional y genere informes operativos y de adjudicación en PDF, CSV, JSON y Excel (.xlsx).',
            fr: 'Comparez les statistiques multi-nœuds dans la Vue Nationale et générez des rapports en PDF, CSV, JSON et Excel (.xlsx).',
            el: 'Συγκρίνετε στατιστικά πολλαπλών κόμβων στην Εθνική προβολή και δημιουργήστε αναφορές PDF, CSV, JSON και Excel (.xlsx).',
        },
    ),
    makeGuide(
        '17',
        '17-vehicle-ocr-and-adjudication',
        'C',
        '48.5s',
        '2912.5 KiB',
        {
            en: 'Configure Vehicle OCR, Compare Multi-Pass Transits & Adjudicate',
            es: 'Configurar OCR de vehículos, comparar múltiples pasadas y adjudicar',
            fr: 'Configurer l’OCR véhicules, comparer les passages multiples et adjuger',
            el: 'Ρύθμιση OCR οχημάτων, σύγκριση πολλαπλών διελεύσεων & αξιολόγηση',
        },
        {
            en: 'Enable per-lane container/plate OCR, review crop thumbnails and Vehicle ID auto-fill, compare multi-pass transits, and generate Vehicle Incident Reports.',
            es: 'Active el OCR de contenedores y matrículas, revise recortes y autocompletado, compare múltiples pasadas y genere informes de incidente.',
            fr: 'Activez l’OCR conteneurs/plaques, inspectez les vignettes et le préremplissage, comparez les passages multiples et générez le rapport d’incident.',
            el: 'Ενεργοποιήστε το OCR εμπορευματοκιβωτίων/πινακίδων, ελέγξτε τις μικρογραφίες, συγκρίνετε πολλαπλές διελεύσεις και εξαγάγετε αναφορά συμβάντος οχήματος.',
        },
    ),
    makeGuide(
        '18',
        '18-operator-help-and-support-bundle',
        'C',
        '37.5s',
        '3333.3 KiB',
        {
            en: 'Use Flight Recorder, Help (?) & Redacted Support Bundles (UI & CLI)',
            es: 'Usar grabadora de diagnóstico, Ayuda (?) y paquetes de soporte redactados',
            fr: 'Utiliser l’enregistreur de diagnostic, l’Aide (?) et les archives masquées',
            el: 'Χρήση καταγραφέα διαγνωστικών, Βοήθειας (?) & πακέτων υποστήριξης',
        },
        {
            en: 'Open Help (?) to export the 400-event browser Flight Recorder + rolling server logs, run oscar.sh / oscar.bat support-bundle offline, and verify [REDACTED] scrubbing.',
            es: 'Abra Ayuda (?) para exportar los 400 eventos de diagnóstico + registros del servidor, ejecute support-bundle por CLI sin conexión y valide el masquage [REDACTED].',
            fr: 'Ouvrez l’Aide (?) pour exporter les 400 événements clients + journaux serveur, exécutez support-bundle hors ligne en CLI et vérifiez le masquage [REDACTED].',
            el: 'Ανοίξτε τη Βοήθεια (?) για εξαγωγή των 400 συμβάντων + αρχείων διακομιστή, εκτελέστε support-bundle μέσω CLI εκτός δικτύου και ελέγξτε την απόκρυψη [REDACTED].',
        },
    ),
    makeGuide(
        '19',
        '19-viewer-users-passkeys-and-access',
        'C',
        '39.5s',
        '2798.3 KiB',
        {
            en: 'Manage Users, Bulk QR Invites, Offline Passkeys & Federation Tokens',
            es: 'Gestionar usuarios, invitaciones QR masivas, Passkeys y tokens de federación',
            fr: 'Gérer les utilisateurs, invitations QR groupées, Passkeys et jetons de fédération',
            el: 'Διαχείριση χρηστών, μαζικών προσκλήσεων QR, Passkeys & διακριτικών ομοσπονδίας',
        },
        {
            en: 'Enroll offline Passkeys, bulk-upload a CSV user list to generate ready-to-send startup messages and 1-tap setup QR codes, mint Federation Tokens, and download the hardware recovery checklist.',
            es: 'Registre Passkeys sin conexión, cargue una lista CSV de usuarios para generar mensajes de inicio y códigos QR de un toque, cree tokens de federación y descargue la guía de recuperación.',
            fr: 'Enregistrez des Passkeys hors ligne, importez une liste CSV d’utilisateurs pour générer messages de démarrage et codes QR en un geste, créez des jetons de fédération et téléchargez la liste de reprise.',
            el: 'Καταχωρίστε Passkeys εκτός δικτύου, μεταφορτώστε λίστα CSV χρηστών για αυτόματα μηνύματα εκκίνησης και κωδικούς QR, εκδώστε διακριτικά ομοσπονδίας και λάβετε τη λίστα ανάκτησης υλικού.',
        },
    ),
    makeGuide(
        '20',
        '20-multi-node-federation-vehicle-search-and-report',
        'C',
        '90s',
        '4423.5 KiB',
        {
            en: 'Federate Multi-Site Nodes, Search Vehicles Across Portals & Generate Reports',
            es: 'Federar nodos multisede, buscar vehículos entre portales y generar informes',
            fr: 'Fédérer plusieurs sites, rechercher des véhicules multi-nœuds et générer des rapports',
            el: 'Ομοσπονδοποίηση κόμβων, αναζήτηση οχημάτων σε πολλαπλές πύλες & ενιαίες αναφορές',
        },
        {
            en: 'Mint scoped oscar_fed_* service tokens, connect remote HTTPS portals on Servers, correlate vehicle passes across nodes, and export unified multi-node Vehicle Incident Reports.',
            es: 'Cree tokens de servicio oscar_fed_*, conecte portales remotos HTTPS en Servidores, correlacione pasadas entre nodos y exporte informes de incidente multinodo.',
            fr: 'Créez des jetons oscar_fed_*, connectez des portails distants HTTPS dans Serveurs, corrélez les passages multi-sites et exportez des rapports d’incident unifiés.',
            el: 'Εκδώστε διακριτικά oscar_fed_*, συνδέστε απομακρυσμένους κόμβους HTTPS, συσχετίστε διελεύσεις οχημάτων μεταξύ σταθμών και εξαγάγετε ενιαίες αναφορές συμβάντος.',
        },
    ),
    makeGuide(
        '21',
        '21-federated-sso-passkey-onboarding-and-revocation',
        'C',
        '39.5s',
        '1790.5 KiB',
        {
            en: 'Onboard Authentik SSO Passkey Users & Revoke Access Across All Layers',
            es: 'Incorporar usuarios SSO Passkey en Authentik y revocar acceso completo',
            fr: 'Intégrer des utilisateurs SSO Passkey dans Authentik et révoquer tout accès',
            el: 'Εγγραφή χρηστών SSO Passkey στο Authentik & πλήρης ανάκληση πρόσβασης',
        },
        {
            en: 'Create centralized Authentik users, assign oscar-admins/operators/viewers groups, issue 1-tap SSO Passkey setup links, and instantly revoke access across Authentik, Caddy + Headscale Zero-Trust, and OSCAR.',
            es: 'Cree usuarios centralizados en Authentik, asigne grupos oscar-*, envíe enlaces de Passkey de un toque y revoque al instante el acceso en Authentik, Caddy + Headscale Zero-Trust y OSCAR.',
            fr: 'Créez des comptes Authentik centralisés, attribuez les groupes oscar-*, générez des liens Passkey en un clic et révoquez totalement les accès.',
            el: 'Δημιουργήστε κεντρικούς χρήστες Authentik, αναθέστε ομάδες oscar-*, εκδώστε συνδέσμους Passkey ενός αγγίγματος και ανακαλέστε πλήρως την πρόσβαση.',
        },
    ),
    makeGuide(
        '22',
        '22-regression-suite-setup-and-certification',
        'A',
        '42.5s',
        '1748.3 KiB',
        {
            en: 'Install, Configure & Run the End-to-End OSCAR Regression Suite',
            es: 'Instalar, configurar y ejecutar la suite de regresión integral de OSCAR',
            fr: 'Installer, configurer et exécuter la suite de régression complète OSCAR',
            el: 'Εγκατάσταση, ρύθμιση & εκτέλεση της σουίτας παλινδρόμησης OSCAR',
        },
        {
            en: 'Install ORNL/oscar-regression, configure .env safety interlocks, run smoke, full, 3.11.0-release, restore-drill, and ui-endurance profiles across 23 scenarios, and inspect summary.md.',
            es: 'Instale ORNL/oscar-regression, configure bloqueos de seguridad en .env, ejecute perfiles smoke, full, 3.11.0-release, restore-drill y ui-endurance y revise summary.md.',
            fr: 'Installez ORNL/oscar-regression, configurez les verrous .env, lancez les profils smoke, full, 3.11.0-release, restore-drill et ui-endurance et inspectez summary.md.',
            el: 'Εγκαταστήστε το ORNL/oscar-regression, ρυθμίστε δικλείδες ασφαλείας .env, εκτελέστε τα προφίλ smoke, full, 3.11.0-release, restore-drill και ui-endurance και ελέγξτε το summary.md.',
        },
    ),
    makeGuide(
        '23',
        '23-windows-wsl2-host-readiness-and-ocr-scaling',
        'A',
        '55s',
        '13167.7 KiB',
        {
            en: 'Prepare Windows 11 WSL 2 Hosts & Right-Size 100% Per-Lane OCR',
            es: 'Preparar hosts Windows 11 WSL 2 y dimensionar el OCR al 100% por carril',
            fr: 'Préparer Windows 11 WSL 2 et dimensionner l’OCR 100 % par voie',
            el: 'Προετοιμασία Windows 11 WSL 2 & βέλτιστη κλιμάκωση 100% OCR ανά λωρίδα',
        },
        {
            en: 'Run oscar.bat prepare-host, attach outbound Zero-Trust tunnels, and size 100% Container/Plate OCR cleanly (6 lanes on Windows 11 WSL 2 vs. 50 lanes on Ubuntu 24.04 bare-metal).',
            es: 'Ejecute oscar.bat prepare-host, conecte túneles Zero-Trust salientes y dimensione el OCR al 100% sin ráfagas TCP (6 carriles en Windows 11 WSL 2 frente a 50 en Ubuntu 24.04).',
            fr: 'Exécutez oscar.bat prepare-host, connectez le tunnel Zero-Trust sortant et dimensionnez l’OCR 100 % sans gigue TCP (6 voies sous Windows 11 WSL 2 contre 50 sous Ubuntu 24.04).',
            el: 'Εκτελέστε το oscar.bat prepare-host, συνδέστε εξερχόμενη σήραγγα Zero-Trust και κλιμακώστε το 100% OCR χωρίς συσσώρευση δειγμάτων (6 λωρίδες σε Windows 11 WSL 2 έναντι 50 σε Ubuntu 24.04).',
        },
    ),
    makeGuide(
        '24',
        '24-continual-and-occasional-usb-backups',
        'C',
        '43.5s',
        '1570.8 KiB',
        {
            en: 'Manage Continual & Occasional USB NVMe Backups & Safe Field Eject',
            es: 'Gestionar copias USB NVMe continuas y ocasionales y expulsión segura',
            fr: 'Gérer les sauvegardes USB NVMe continues et occasionnelles et l’éjection sécurisée',
            el: 'Διαχείριση συνεχών & περιστασιακών αντιγράφων USB NVMe & ασφαλής εξαγωγή',
        },
        {
            en: 'Open USB Backups (/usb-backups) to configure Continual or Occasional 0.0 s downtime sync on an NTFS USB 3.x NVMe SSD, download backup-key.txt, and safely eject for laptop offload.',
            es: 'Abra Copias USB (/usb-backups) para configurar sincronización continua u ocasional sin interrupción (0.0 s) en SSD USB 3.x NVMe NTFS, descargar backup-key.txt y expulsar con seguridad.',
            fr: 'Ouvrez Sauvegardes USB (/usb-backups) pour configurer la synchronisation continue ou occasionnelle sans coupure (0,0 s) sur SSD USB 3.x NVMe NTFS, télécharger backup-key.txt et éjecter proprement.',
            el: 'Ανοίξτε Αντίγραφα USB (/usb-backups) για ρύθμιση συνεχούς ή περιστασιακού συγχρονισμού μηδενικής διακοπής (0,0 s) σε SSD USB 3.x NVMe NTFS, λήψη του backup-key.txt και ασφαλή εξαγωγή.',
        },
    ),
    makeGuide(
        '25',
        '25-pluggable-runtime-extensions-and-pmtiles',
        'C',
        '48s',
        '2039.9 KiB',
        {
            en: 'Swap Pluggable OCR Packs & Air-Gapped Regional .pmtiles Basemaps',
            es: 'Intercambiar paquetes OCR y mapas regionales .pmtiles sin conexión',
            fr: 'Remplacer à chaud les packs OCR et fonds de carte régionaux .pmtiles hors ligne',
            el: 'Εναλλαγή πακέτων OCR & τοπικών χαρτών .pmtiles εκτός δικτύου',
        },
        {
            en: 'Open Runtime Extensions (/extensions) to hot-swap Unicode regional OCR plate-rule packs and PMTiles v3 (.pmtiles) basemaps, render lanes offline on Map (/map), and restore shipped defaults.',
            es: 'Abra Extensiones (/extensions) para cambiar reglas OCR regionales Unicode y mapas PMTiles v3 (.pmtiles), visualizar carriles sin conexión en Mapa (/map) y restaurar valores integrados.',
            fr: 'Ouvrez Extensions (/extensions) pour charger des règles OCR Unicode et des cartes PMTiles v3 (.pmtiles), afficher les voies hors ligne sur Carte (/map) et rétablir les défauts intégrés.',
            el: 'Ανοίξτε Επεκτάσεις (/extensions) για φόρτωση κανόνων OCR Unicode και χαρτών PMTiles v3 (.pmtiles), προβολή λωρίδων εκτός σύνδεσης στον Χάρτη (/map) και επαναφορά προεπιλογών.',
        },
    ),
    makeGuide(
        '26',
        '26-ubuntu-hotel-staging-and-airgapped-cutover',
        'A',
        '33.5s',
        '1007.3 KiB',
        {
            en: 'Stage Ubuntu 24.04 Off-Site & Cut Over to Air-Gapped Portal Subnets',
            es: 'Preparar Ubuntu 24.04 fuera de sitio y migrar a subredes de portal aisladas',
            fr: 'Préparer Ubuntu 24.04 hors site et basculer sur le sous-réseau isolé du portail',
            el: 'Προετοιμασία Ubuntu 24.04 εκτός σταθμού & μετάβαση σε απομονωμένο υποδίκτυο πύλης',
        },
        {
            en: 'Identify physical NICs, pre-stage static Netplan YAML without dropping SSH, expand Ubuntu 100 GiB LVM root and initialize OSCAR offline, then cut over on-site and discover RPMs/cameras.',
            es: 'Identifique interfaces físicas, preconfigure Netplan estático sin cortar SSH, expanda el volumen LVM de 100 GiB e inicialice OSCAR sin conexión, y aplique la red en sitio.',
            fr: 'Identifiez les ports réseau, pré-stagez Netplan statique sans couper SSH, étendez le volume LVM de 100 Gio et initialisez OSCAR hors ligne, puis basculez sur site.',
            el: 'Αναγνωρίστε θύρες δικτύου, προετοιμάστε στατικό Netplan χωρίς διακοπή SSH, επεκτείνετε τον τόμο LVM 100 GiB και αρχικοποιήστε το OSCAR εκτός δικτύου πριν την εγκατάσταση πεδίου.',
        },
    ),
    makeGuide(
        '27',
        '27-cargo-uff-smb-and-xray-inspection',
        'C',
        '55s',
        '3599.7 KiB',
        {
            en: 'Connect Cargo UFF SMB Shares, Search by UUID & Inspect 16-Bit Radiographs',
            es: 'Conectar recursos SMB UFF de carga, buscar por UUID e inspeccionar rayos X 16 bits',
            fr: 'Connecter un partage SMB UFF fret, chercher par UUID et inspecter les rayons X 16 bits',
            el: 'Σύνδεση SMB UFF φορτίου, αναζήτηση μέσω UUID & επιθεώρηση ακτινογραφιών 16-bit',
        },
        {
            en: 'Connect a read-only SMBv2/SMBv3 Cargo NII share in Runtime Extensions (/extensions), look up unlabelled WCO UFF 2.0/3.0 scans by UUID or fuzzy container OCR, inspect 16-bit TIFF radiographs with HEMD Z-bands, and link scans to adjudications.',
            es: 'Conecte un recurso SMBv2/SMBv3 de solo lectura en Extensiones (/extensions), busque paquetes WCO UFF 2.0/3.0 por UUID u OCR difuso, inspeccione radiografías TIFF de 16 bits con bandas Z HEMD y vincúlelas a la adjudicación.',
            fr: 'Connectez un partage SMBv2/SMBv3 en lecture seule dans Extensions (/extensions), recherchez les archives OMD UFF 2.0/3.0 par UUID ou OCR tolérant, inspectez les radiographies TIFF 16 bits avec bandes Z HEMD et liez-les à l’adjudication.',
            el: 'Συνδέστε κοινόχρηστο πόρο SMBv2/SMBv3 μόνο ανάγνωσης στις Επεκτάσεις (/extensions), αναζητήστε πακέτα WCO UFF 2.0/3.0 μέσω UUID ή ασαφούς OCR, επιθεωρήστε ακτινογραφίες TIFF 16-bit με ζώνες Z HEMD και συνδέστε τα στην αξιολόγηση.',
        },
    ),
    makeGuide(
        '28',
        '28-hands-on-training-sandbox',
        'C',
        '79s',
        '3193.2 KiB',
        {
            en: 'Practice Safely in the Ephemeral Hands-On Training Sandbox & Guided Academy',
            es: 'Practicar de forma segura en el entorno efímero de formación y academia guiada',
            fr: 'S’entraîner sans risque dans le bac à sable éphémère de formation et l’académie guidée',
            el: 'Ασφαλής πρακτική εξάσκηση στο προσωρινό περιβάλλον εκπαίδευσης & καθοδηγούμενη ακαδημία',
        },
        {
            en: 'Launch the isolated oscar-sandbox (:8444) with zero production DB or Parquet impact, walk through Operator, Supervisor, and Split-Pane Administrator labs with live loopback Rapiscan + RTSP + OCR + Cargo UFF, and export a 1-page PDF Completion Record.',
            es: 'Inicie el entorno aislado oscar-sandbox (:8444) sin afectar PostgreSQL ni Parquet reales, complete ejercicios de Operador, Supervisor y Administrador con Rapiscan + RTSP + OCR + UFF locales y descargue el PDF de finalización.',
            fr: 'Lancez le bac à sable isolé oscar-sandbox (:8444) sans impact sur PostgreSQL ou Parquet réels, suivez les ateliers Opérateur, Superviseur et Administrateur avec Rapiscan + RTSP + OCR + UFF locaux et téléchargez le PDF de réussite.',
            el: 'Εκκινήστε το απομονωμένο oscar-sandbox (:8444) χωρίς επίδραση στην παραγωγική ΒΔ ή στα αρχεία Parquet, ολοκληρώστε ασκήσεις Χειριστή, Επόπτη και Διαχειριστή και λάβετε το PDF ολοκλήρωσης.',
        },
    ),
    makeGuide(
        '29',
        '29-lane-webrelay-lights-and-sound',
        'C',
        '44s',
        '2607.8 KiB',
        {
            en: 'Configure & Control Per-Lane Physical RPM Lights & Sound (WebRelay-Quad)',
            es: 'Configurar y controlar luces y sonido físicos del RPM por carril (WebRelay-Quad)',
            fr: 'Configurer et commander les feux et la sirène physiques du RPM par voie (WebRelay-Quad)',
            el: 'Διαμόρφωση & έλεγχος φυσικών φώτων και ήχου RPM ανά λωρίδα (WebRelay-Quad)',
        },
        {
            en: 'Enable per-lane ControlByWeb WebRelay-Quad HTTP/XML control in Status of Health (/health) or SensorHub Admin, verify AUTO occupancy/EML gatekeeping (Code 9999 & Code 9998 suppression), and test live Gamma + Sound and Neutron Light pulses.',
            es: 'Active el control HTTP/XML ControlByWeb WebRelay-Quad por carril en Estado de funcionamiento (/health) o SensorHub Admin, verifique el modo AUTO (supresión Código 9999 y 9998) y pruebe pulsos en vivo de luz gamma + sirena y luz de neutrones.',
            fr: 'Activez le contrôle HTTP/XML ControlByWeb WebRelay-Quad par voie dans État de fonctionnement (/health) ou SensorHub Admin, vérifiez le mode AUTO (masquage Code 9999 et 9998) et testez les impulsions gamma + sirène et feu neutron.',
            el: 'Ενεργοποιήστε τον έλεγχο HTTP/XML ControlByWeb WebRelay-Quad ανά λωρίδα στην Κατάσταση λειτουργίας (/health) ή στο SensorHub Admin, επαληθεύστε τη λειτουργία AUTO (καταστολή Κωδικού 9999 & 9998) και δοκιμάστε παλμούς γάμμα + σειρήνας και φωτός νετρονίων.',
        },
    ),
    makeGuide(
        '30',
        '30-zero-login-github-system-update',
        'C',
        '38s',
        '1118.9 KiB',
        {
            en: 'Update OSCAR From the GUI Without a GitHub Login (GitHub & Offline .zip)',
            es: 'Actualizar OSCAR desde la GUI sin cuenta de GitHub (GitHub y .zip sin conexión)',
            fr: 'Mettre à jour OSCAR depuis l’interface sans compte GitHub (GitHub et .zip hors ligne)',
            el: 'Ενημέρωση OSCAR από το GUI χωρίς σύνδεση GitHub (GitHub & .zip εκτός σύνδεσης)',
        },
        {
            en: 'Open Users & Access -> System Update (/users?tab=update) to check official ORNL/oscar GitHub Releases anonymously without any GitHub login or token, verify the SHA-256 digest, install into a clean sibling directory with automatic rollback, or upload an air-gapped .zip bundle.',
            es: 'Abra Usuarios y acceso -> Actualización del sistema (/users?tab=update) para consultar versiones oficiales de ORNL/oscar sin cuenta ni token de GitHub, verificar el resumen SHA-256, actualizar con respaldo automático o cargar un paquete .zip sin conexión.',
            fr: 'Ouvrez Utilisateurs et accès -> Mise à jour système (/users?tab=update) pour interroger les versions officielles ORNL/oscar sans compte ni jeton GitHub, vérifier le condensé SHA-256, mettre à niveau avec repli automatique ou téléverser une archive .zip hors ligne.',
            el: 'Ανοίξτε Χρήστες & Πρόσβαση -> Ενημέρωση συστήματος (/users?tab=update) για ανώνυμο έλεγχο εκδόσεων ORNL/oscar χωρίς σύνδεση GitHub, επαλήθευση SHA-256, εγκατάσταση με αυτόματη επαναφορά ή μεταφόρτωση πακέτου .zip εκτός σύνδεσης.',
        },
    ),
    makeGuide(
        '31',
        '31-bare-metal-autoinstall-usb-creator',
        'A',
        '67s',
        '1739.4 KiB',
        {
            en: 'Build an Air-Gapped Ubuntu 24.04/26.04 LTS Autoinstall USB Drive (GUI, TUI & CLI)',
            es: 'Crear una unidad USB de autoinstalación Ubuntu 24.04/26.04 LTS sin conexión (GUI, TUI y CLI)',
            fr: 'Créer une clé USB d’installation automatique Ubuntu 24.04/26.04 LTS hors ligne (GUI, TUI et CLI)',
            el: 'Δημιουργία USB αυτόματης εγκατάστασης Ubuntu 24.04/26.04 LTS εκτός δικτύου (GUI, TUI & CLI)',
        },
        {
            en: 'Use the standalone oscar-4.0.0-autoinstall-usb-creator.zip on Windows 11 or Ubuntu—via Desktop GUI, interactive terminal TUI, or CLI—to combine an Ubuntu 24.04 or 26.04 LTS Server ISO, oscar-4.0.0-ubuntu-x86_64-offline-full.zip, a PBKDF2-hashed initial OSCAR web admin password, lanes.csv with unattended first-boot setup, and a printable local Technician Handover One-Sheet PDF (never written to USB).',
            es: 'Use oscar-4.0.0-autoinstall-usb-creator.zip en Windows 11 o Ubuntu —mediante GUI de escritorio, TUI interactiva o CLI— para combinar el ISO de Ubuntu 24.04 o 26.04 LTS, offline-full.zip, contraseña web inicial admin con hash PBKDF2, lanes.csv con auto-inicialización y un PDF local imprimible de hoja técnica de entrega (nunca guardado en el USB).',
            fr: 'Utilisez oscar-4.0.0-autoinstall-usb-creator.zip sous Windows 11 ou Ubuntu — via GUI de bureau, TUI interactive ou CLI — pour assembler l’ISO Ubuntu 24.04 ou 26.04 LTS, offline-full.zip, mot de passe web admin PBKDF2, lanes.csv avec initialisation automatique et une fiche technique PDF imprimable locale (jamais écrite sur la clé USB).',
            el: 'Χρησιμοποιήστε το oscar-4.0.0-autoinstall-usb-creator.zip σε Windows 11 ή Ubuntu — μέσω GUI, διαδραστικού TUI ή CLI — για συνδυασμό του ISO Ubuntu 24.04 ή 26.04 LTS, του offline-full.zip, κωδικού web admin PBKDF2, lanes.csv με αυτόματη αρχικοποίηση και εκτυπώσιμο τοπικό φύλλο παράδοσης τεχνικού PDF (ποτέ στο USB).',
        },
    ),
    makeGuide(
        '32',
        '32-custom-widget-dashboards',
        'C',
        '38.5s',
        '4743.3 KiB',
        {
            en: 'Build, Customize & Share Custom Widget Dashboards',
            es: 'Crear, personalizar y compartir paneles de widgets a medida',
            fr: 'Créer, personnaliser et partager des tableaux de bord à widgets sur mesure',
            el: 'Δημιουργία, προσαρμογή & κοινή χρήση προσαρμοσμένων πινάκων widgets',
        },
        {
            en: 'Open Custom Dashboards (/dashboards) to launch starter templates (Multi-Lane Wallboard or Alarm & Map Overview), arrange widgets within the <= 4 live-video and <= 6 live-chart guardrails, and export or import validated JSON layouts.',
            es: 'Abra Paneles personalizados (/dashboards) para iniciar plantillas rápidas (Muro multicarril o Resumen de alarmas y mapa), organizar widgets respetando los límites de <= 4 vídeos y <= 6 gráficos en vivo y exportar o importar diseños JSON validados.',
            fr: 'Ouvrez Tableaux de bord personnalisés (/dashboards) pour lancer des modèles prêts à l’emploi (Mur multivoie ou Synthèse alarmes et carte), agencer des widgets dans la limite de <= 4 vidéos et <= 6 graphiques en direct et exporter ou importer des mises en page JSON validées.',
            el: 'Ανοίξτε Προσαρμοσμένους πίνακες (/dashboards) για εκκίνηση προτύπων (Πίνακας πολλαπλών λωρίδων ή Σύνοψη συναγερμών & χάρτη), διάταξη widgets εντός των ορίων <= 4 ζωντανών βίντεο και <= 6 ζωντανών γραφημάτων και εξαγωγή ή εισαγωγή επικυρωμένων διατάξεων JSON.',
        },
    ),
    makeGuide(
        '33',
        '33-mobile-radiation-detectors',
        'C',
        '48s',
        '2331.7 KiB',
        {
            en: 'Configure & Monitor Mobile Radiation Detectors (RS-350 & Kromek D5)',
            es: 'Configurar y supervisar detectores móviles de radiación (RS-350 y Kromek D5)',
            fr: 'Configurer et superviser les détecteurs mobiles de rayonnement (RS-350 et Kromek D5)',
            el: 'Διαμόρφωση & παρακολούθηση κινητών ανιχνευτών ακτινοβολίας (RS-350 & Kromek D5)',
        },
        {
            en: 'Provision a Mobile Detector System (RS-350 Backpack or Kromek D5 walker) in SensorHub Admin, track live GPS breadcrumb trails and hotspot alarms on Map (/map), and inspect 1,024-channel gamma spectra and indoor fallback status in Lane View (/lane-view).',
            es: 'Configure un Sistema de detector móvil (mochila RS-350 o unidad portátil Kromek D5) en SensorHub Admin, siga trazas GPS en vivo y alarmas puntuales en Mapa (/map) e inspeccione espectros gamma de 1.024 canales y el modo interior sin GPS en Vista de carril (/lane-view).',
            fr: 'Configurez un Système de détecteur mobile (sac à dos RS-350 ou unité mobile Kromek D5) dans SensorHub Admin, suivez les traces GPS en direct et les alarmes sur Carte (/map) et inspectez les spectres gamma à 1 024 canaux et le repli intérieur sans GPS dans Vue de voie (/lane-view).',
            el: 'Διαμορφώστε Σύστημα κινητού ανιχνευτή (σακίδιο RS-350 ή φορητό Kromek D5) στο SensorHub Admin, παρακολουθήστε ζωντανά ίχνη GPS και συναγερμούς στον Χάρτη (/map) και επιθεωρήστε φάσματα γάμμα 1.024 καναλιών και την κατάσταση εσωτερικού χώρου στην Προβολή λωρίδας (/lane-view).',
        },
    ),
    makeGuide(
        '34',
        '34-start-training-sandbox-and-academy',
        'C',
        '46s',
        '3991.9 KiB',
        {
            en: 'Launch the Training Sandbox & Start Your First Guided Academy Lab',
            es: 'Iniciar el Entorno de Práctica y comenzar el primer laboratorio guiado',
            fr: 'Lancer le Bac à sable de formation et démarrer votre premier atelier guidé',
            el: 'Εκκίνηση Περιβάλλοντος Εκπαίδευσης & έναρξη του πρώτου καθοδηγούμενου εργαστηρίου',
        },
        {
            en: 'First-time quick start: open Help (?) → Manual & Video Guides, launch the isolated Hands-On Training Sandbox (:8444 or remote tunnel subdomain) with zero impact on live data, open Training Coach to review the 3 role tracks (23 labs) and Role Permissions, and practice safely in Lab 1.2 (Health & Faults).',
            es: 'Inicio rápido: abra Ayuda (?) → Manual y videoguías, inicie el Entorno práctico de formación (:8444 o subdominio de túnel remoto) sin impacto en datos reales, abra Guía de Práctica para revisar los 3 itinerarios (23 laboratorios) y Permisos por rol, y practique con seguridad en el Lab 1.2 (Salud y fallos).',
            fr: 'Démarrage rapide : ouvrez Aide (?) → Manuel et guides vidéo, lancez le Bac à sable de formation isolé (:8444 ou sous-domaine de tunnel distant) sans impact réel, ouvrez Coach Formation pour voir les 3 parcours (23 ateliers) et Droits par rôle, puis pratiquez en sécurité dans l’atelier 1.2 (Santé et défauts).',
            el: 'Γρήγορη εκκίνηση: ανοίξτε Βοήθεια (?) → Εγχειρίδιο & βιντεοοδηγοί, εκκινήστε το απομονωμένο Περιβάλλον Εκπαίδευσης (:8444 ή απομακρυσμένη σήραγγα) χωρίς επίδραση σε πραγματικά δεδομένα, ανοίξτε τον Οδηγό Εκπαίδευσης (3 διαδρομές, 23 εργαστήρια) και εξασκηθείτε με ασφάλεια στο Εργ. 1.2 (Υγεία & σφάλματα).',
        },
    ),
    makeGuide(
        '35',
        '35-federation-hub-setup-site-connect-and-patching',
        'A',
        '86s',
        '2241.1 KiB',
        {
            en: 'Deploy, Connect & Patch the Zero-Trust Federation Hub',
            es: 'Desplegar, conectar y actualizar el Hub Zero-Trust de Federación',
            fr: 'Déployer, connecter et mettre à jour le Hub Zero-Trust de fédération',
            el: 'Ανάπτυξη, σύνδεση & ενημέρωση του Zero-Trust Federation Hub',
        },
        {
            en: 'Deploy the Docker Compose Zero-Trust Hub (Headscale + Caddy + Authentik), register and connect an OSCAR site with a single-use WireGuard key, open the Hub Portal and OSCAR Sign-In & SSO Policy (X-Authentik-Username / X-Authentik-Groups), send a 2-step Passkey + Video #34 invite, and run periodic security patches.',
            es: 'Despliegue el Hub Zero-Trust en Docker Compose (Headscale + Caddy + Authentik), registre y conecte una sede OSCAR con clave WireGuard de un solo uso, abra el Portal Hub y la política SSO (X-Authentik-Username / X-Authentik-Groups), envíe invitaciones Passkey + Video #34 y aplique parches periódicos.',
            fr: 'Déployez le Hub Zero-Trust Docker Compose (Headscale + Caddy + Authentik), connectez un site OSCAR par clé WireGuard à usage unique, ouvrez le Portail Hub et la politique SSO (X-Authentik-Username / X-Authentik-Groups), envoyez une invitation Passkey + Vidéo #34 et appliquez les correctifs de sécurité.',
            el: 'Αναπτύξτε το Docker Compose Zero-Trust Hub (Headscale + Caddy + Authentik), συνδέστε μια εγκατάσταση OSCAR με κλειδί WireGuard μίας χρήσης, ανοίξτε την Πύλη Hub και την πολιτική SSO (X-Authentik-Username / X-Authentik-Groups), στείλτε πρόσκληση Passkey + Βίντεο #34 και εφαρμόστε περιοδικές ενημερώσεις ασφαλείας.',
        },
    ),
    makeGuide(
        '36',
        '36-ups-monitoring-and-controlled-shutdown',
        'A',
        '57.5s',
        '2216.5 KiB',
        {
            en: 'Configure Native UPS Monitoring, Power-Loss Alerts & Graceful Controlled Shutdown',
            es: 'Configurar monitoreo UPS nativo, alertas de corte eléctrico y apagado controlado',
            fr: 'Configurer la surveillance onduleur (UPS), les alertes secteur et l’arrêt contrôlé',
            el: 'Διαμόρφωση εγγενούς παρακολούθησης UPS, ειδοποιήσεων ρεύματος & ελεγχόμενου τερματισμού',
        },
        {
            en: 'Enable OSCAR’s native host UPS monitor (NUT, apcupsd, USB HID sysfs, or Windows Win32_Battery) with read-only container telemetry, dry-run the PostgreSQL CHECKPOINT-protected ordered shutdown sequence, and verify live /health status and global power-loss alert banners across OSCAR Viewer.',
            es: 'Active el monitor UPS nativo en el host (NUT, apcupsd, USB HID sysfs o Windows Win32_Battery) con telemetría de solo lectura en contenedor, pruebe con --dry-run el apagado ordenado protegido con PostgreSQL CHECKPOINT y verifique /health y los avisos globales de corte eléctrico en OSCAR Viewer.',
            fr: 'Activez le moniteur onduleur (UPS) natif sur l’hôte (NUT, apcupsd, USB HID sysfs ou Windows Win32_Battery) avec télémétrie conteneur en lecture seule, simulez (--dry-run) l’arrêt ordonné protégé par PostgreSQL CHECKPOINT et vérifiez /health ainsi que les bandeaux d’alerte secteur globaux dans OSCAR Viewer.',
            el: 'Ενεργοποιήστε την εγγενή παρακολούθηση UPS στον κεντρικό υπολογιστή (NUT, apcupsd, USB HID sysfs ή Windows Win32_Battery) με τηλεμετρία μόνο ανάγνωσης, δοκιμάστε με --dry-run τον ομαλό τερματισμό με PostgreSQL CHECKPOINT και επαληθεύστε την οθόνη /health και τις καθολικές ειδοποιήσεις διακοπής ρεύματος.',
        },
    ),
    makeGuide(
        '37',
        '37-predictive-subsystem-health',
        'C',
        '71s',
        '5693.2 KiB',
        {
            en: 'Triage Predictive Subsystem Health, Post-Maintenance Verification & Fleet Matrix',
            es: 'Evaluar salud predictiva de subsistemas, verificación posmantenimiento y matriz de flota',
            fr: 'Trier la santé prédictive des sous-systèmes, la vérification post-maintenance et la matrice de flotte',
            el: 'Αξιολόγηση προγνωστικής υγείας υποσυστημάτων, επαλήθευσης μετά τη συντήρηση & πίνακα στόλου',
        },
        {
            en: 'Use the 4-tab Status of Health console (/health) to filter Live Lanes, triage plain-language localized Maintenance Issues individually or in bulk, inspect automated 7-day Post-Maintenance Before/After Verification outcome chips and metric deltas, export signed NMT Maintenance Handoff QR/JSON/CSV packages, scan the 14-day Fleet Health Matrix, verify Host Hardware telemetry and all 20 built-in Assessment Rules, and review per-lane 10-year Seasonal & Year-over-Year Stability trends on /lane-view.',
            es: 'Use la consola de Estado de salud de 4 pestañas (/health) para filtrar carriles en vivo, triar incidencias en lenguaje claro de forma individual o masiva, revisar los resultados automáticos de Verificación posmantenimiento Antes/Después de 7 días, exportar entregas NMT firmadas en QR/JSON/CSV, explorar la Matriz de flota de 14 días, verificar hardware y las 20 Reglas de evaluación, y consultar tendencias estacionales e interanuales de 10 años en /lane-view.',
            fr: 'Utilisez la console État de santé à 4 onglets (/health) pour filtrer les voies en direct, traiter les avis en langage clair individuellement ou en masse, consulter les pastilles automatiques de Vérification post-maintenance Avant / Après sur 7 jours, exporter des transferts NMT signés en QR/JSON/CSV, parcourir la Matrice de flotte sur 14 jours, vérifier le matériel et les 20 Règles d’évaluation, et suivre la stabilité saisonnière et interannuelle sur 10 ans dans /lane-view.',
            el: 'Χρησιμοποιήστε την κονσόλα Κατάστασης υγείας 4 καρτελών (/health) για φιλτράρισμα ζωντανών λωρίδων, μεμονωμένη ή μαζική διαλογή ζητημάτων σε απλή γλώσσα, έλεγχο αυτοματοποιημένων αποτελεσμάτων Επαλήθευσης Πριν/Μετά τη συντήρηση 7 ημερών, εξαγωγή υπογεγραμμένων πακέτων παράδοσης NMT (QR/JSON/CSV), σάρωση του Πίνακα στόλου 14 ημερών, επαλήθευση υλικού και των 20 Κανόνων αξιολόγησης, και τάσεις 10ετούς εποχικής & ετήσιας σταθερότητας στην /lane-view.',
        },
    ),
    makeGuide(
        '38',
        '38-operator-assessment-and-bulk-oversight',
        'C',
        '44s',
        '2385.1 KiB',
        {
            en: 'Audit Operator Assessment, Bulk Adjudication Guardrails & Oversight Reports',
            es: 'Auditar evaluación de operadores, controles de adjudicación masiva e informes de supervisión',
            fr: 'Auditer l’évaluation des opérateurs, les garde-fous d’adjudication groupée et les rapports de suivi',
            el: 'Έλεγχος αξιολόγησης χειριστών, ορίων μαζικής αξιολόγησης & αναφορών εποπτείας',
        },
        {
            en: 'Use the administrator Operator Oversight console (/national-view?tab=oversight and /users?tab=oversight) to audit per-operator triage latency, dwell times, bulk-adjudication ratios, rapid-burst clusters, Neutron bulk-clearance guardrails, monthly rollup backfill status, and streaming OPERATOR_ASSESSMENT audit reports in PDF, CSV, JSON, and Excel.',
            es: 'Use la consola administrativa de Supervisión de operadores (/national-view?tab=oversight y /users?tab=oversight) para auditar latencia de triaje por operador, tiempos de revisión, proporción de adjudicación masiva, ráfagas rápidas, controles de confirmación de neutrones, estado de agregación mensual e informes en flujo OPERATOR_ASSESSMENT en PDF, CSV, JSON y Excel.',
            fr: 'Utilisez la console d’administration Suivi des opérateurs (/national-view?tab=oversight et /users?tab=oversight) pour auditer la latence de tri par opérateur, les temps d’examen, les ratios d’adjudication groupée, les rafales rapides, les garde-fous de confirmation neutronique, le remplissage mensuel et les rapports en continu OPERATOR_ASSESSMENT en PDF, CSV, JSON et Excel.',
            el: 'Χρησιμοποιήστε την κονσόλα διαχειριστή Εποπτείας χειριστών (/national-view?tab=oversight και /users?tab=oversight) για έλεγχο καθυστέρησης διαλογής ανά χειριστή, χρόνων εξέτασης, ποσοστών μαζικής αξιολόγησης, ταχείων συστάδων, ορίων επιβεβαίωσης νετρονίων, κατάστασης μηνιαίων συνόψεων και αναφορών ροής OPERATOR_ASSESSMENT σε PDF, CSV, JSON και Excel.',
        },
    ),
    makeGuide(
        '39',
        '39-multi-year-operational-analytics-and-fleet-benchmarking',
        'C',
        '51.5s',
        '2939 KiB',
        {
            en: 'Analyze Multi-Year Operational Analytics, Uptime SLAs & Cross-Site Fleet Benchmarks',
            es: 'Analizar analítica operativa multianual, SLA de disponibilidad y comparativas de flota entre sitios',
            fr: 'Analyser l’analyse opérationnelle pluriannuelle, les SLA de disponibilité et les comparatifs inter-sites',
            el: 'Ανάλυση πολυετούς λειτουργικής ανάλυσης, SLA διαθεσιμότητας & διατοπικών συγκρίσεων στόλου',
        },
        {
            en: 'Use Operational Analytics (?tab=analytics) and Fleet Benchmark (?tab=benchmark) in National View (/national-view) to inspect sub-50 ms 10-year traffic and alarm-rate trends, 24×7 shift-staffing heatmaps, per-lane RPM and camera uptime SLAs, privacy-gated offline multi-site reliability aggregation, and live federated site reliability roll-ups.',
            es: 'Use Analítica operativa (?tab=analytics) y Comparativa de flota (?tab=benchmark) en Vista nacional (/national-view) para consultar en menos de 50 ms tendencias de tráfico y alarmas a 10 años, mapas de calor de turnos 24×7, SLA de disponibilidad de RPM y cámaras por carril, agregación de fiabilidad entre sitios con control de privacidad y resúmenes federados en vivo.',
            fr: 'Utilisez Analyse opérationnelle (?tab=analytics) et Comparatif de flotte (?tab=benchmark) dans Vue nationale (/national-view) pour consulter en moins de 50 ms les tendances trafic et alarmes sur 10 ans, les cartes thermiques d’équipes 24×7, les SLA de disponibilité RPM et caméras par voie, l’agrégation hors ligne sous contrôle de confidentialité et les synthèses fédérées en direct.',
            el: 'Χρησιμοποιήστε τη Λειτουργική ανάλυση (?tab=analytics) και τη Σύγκριση στόλου (?tab=benchmark) στην Εθνική προβολή (/national-view) για τάσεις κυκλοφορίας και συναγερμών 10 ετών σε < 50 ms, θερμικούς χάρτες βαρδιών 24×7, SLA διαθεσιμότητας RPM και καμερών ανά λωρίδα, συγκέντρωση αξιοπιστίας πολλών εγκαταστάσεων με έλεγχο απορρήτου και ζωντανές ομοσπονδιακές συνόψεις.',
        },
    ),
    makeGuide(
        '40',
        '40-visual-diagnostic-rule-editor-and-host-admin-console',
        'C',
        '57s',
        '3197.6 KiB',
        {
            en: 'Tune Predictive Maintenance Rules Visually & Run Zero-SSH Host Administration',
            es: 'Ajustar visualmente las reglas de mantenimiento predictivo y ejecutar administración del host sin SSH',
            fr: 'Ajuster visuellement les règles de maintenance prédictive et administrer l’hôte sans SSH',
            el: 'Οπτική ρύθμιση κανόνων προβλεπτικής συντήρησης & διαχείριση κεντρικού υπολογιστή χωρίς SSH',
        },
        {
            en: 'Use the Visual Predictive Maintenance Rule & Threshold Editor (/extensions?tab=diagnostics) to search, toggle, and tune bounded numeric parameters across all 20 built-in diagnostic rules without hand-editing JSON, then open the detached Zero-SSH Host Administration Console (/health?tab=infrastructure) to confirm zero-docker.sock security, inspect allowlisted host operations, and audit recent task history.',
            es: 'Use el Editor visual de reglas y umbrales de mantenimiento predictivo (/extensions?tab=diagnostics) para buscar, activar y ajustar parámetros numéricos acotados en las 20 reglas integradas sin editar JSON manualmente, y abra la Consola de administración del host sin SSH (/health?tab=infrastructure) para verificar el aislamiento sin docker.sock, ejecutar operaciones permitidas y auditar el historial de tareas.',
            fr: 'Utilisez l’Éditeur visuel des règles et seuils de maintenance prédictive (/extensions?tab=diagnostics) pour rechercher, activer et ajuster les paramètres numériques bornés des 20 règles intégrées sans éditer de JSON à la main, puis ouvrez la Console d’administration hôte sans SSH (/health?tab=infrastructure) pour vérifier l’isolation sans docker.sock, lancer les opérations autorisées et consulter l’historique des tâches.',
            el: 'Χρησιμοποιήστε τον Οπτικό επεξεργαστή κανόνων & ορίων προβλεπτικής συντήρησης (/extensions?tab=diagnostics) για αναζήτηση, ενεργοποίηση και ρύθμιση αριθμητικών παραμέτρων και στους 20 ενσωματωμένους κανόνες χωρίς χειροκίνητο JSON, και ανοίξτε την απομονωμένη Κονσόλα διαχείρισης χωρίς SSH (/health?tab=infrastructure) για επαλήθευση αρχιτεκτονικής χωρίς docker.sock, έλεγχο επιτρεπόμενων λειτουργιών και ιστορικό εργασιών.',
        },
    ),
];

const GUIDE_BY_SLUG = new Map<string, VideoGuideEntry>(
    VIDEO_GUIDES_CATALOG.map((guide) => [guide.slug, guide]),
);

export function getVideoGuideBySlug(slug: string): VideoGuideEntry | undefined {
    return GUIDE_BY_SLUG.get(slug);
}

export function resolveVideoGuidesBySlugs(slugs: readonly string[]): VideoGuideEntry[] {
    const resolved: VideoGuideEntry[] = [];
    for (const slug of slugs) {
        const entry = GUIDE_BY_SLUG.get(slug);
        if (entry) resolved.push(entry);
    }
    return resolved;
}

const ROUTE_VIDEO_GUIDE_SLUGS: Record<string, readonly string[]> = {
    '/': ['09-dashboard-monitoring-and-quick-adjudication', '34-start-training-sandbox-and-academy', '10-operational-views-scoping'],
    '/quick-view': ['09-dashboard-monitoring-and-quick-adjudication', '10-operational-views-scoping'],
    '/dashboards': ['32-custom-widget-dashboards', '39-multi-year-operational-analytics-and-fleet-benchmarking', '09-dashboard-monitoring-and-quick-adjudication', '10-operational-views-scoping'],
    '/lane-view': ['11-live-lane-video-and-charts', '37-predictive-subsystem-health', '33-mobile-radiation-detectors', '29-lane-webrelay-lights-and-sound'],
    '/event-log': ['12-event-log-filtering-and-adjudication-codes', '17-vehicle-ocr-and-adjudication', '27-cargo-uff-smb-and-xray-inspection'],
    '/event-details': ['13-event-details-adjudication-and-daily-file', '17-vehicle-ocr-and-adjudication', '27-cargo-uff-smb-and-xray-inspection'],
    '/event-preview': ['13-event-details-adjudication-and-daily-file', '17-vehicle-ocr-and-adjudication', '27-cargo-uff-smb-and-xray-inspection'],
    '/alarm-transfer': ['14-airgapped-alarm-qr-transfer'],
    '/health': ['37-predictive-subsystem-health', '40-visual-diagnostic-rule-editor-and-host-admin-console', '15-status-of-health-and-site-map', '36-ups-monitoring-and-controlled-shutdown', '29-lane-webrelay-lights-and-sound'],
    '/map': ['33-mobile-radiation-detectors', '25-pluggable-runtime-extensions-and-pmtiles', '15-status-of-health-and-site-map', '06-admin-manual-lane-and-site-diagram'],
    '/national-view': ['39-multi-year-operational-analytics-and-fleet-benchmarking', '38-operator-assessment-and-bulk-oversight', '20-multi-node-federation-vehicle-search-and-report', '16-national-statistics-and-reports'],
    '/report': ['20-multi-node-federation-vehicle-search-and-report', '16-national-statistics-and-reports', '38-operator-assessment-and-bulk-oversight', '39-multi-year-operational-analytics-and-fleet-benchmarking', '17-vehicle-ocr-and-adjudication'],
    '/users': ['38-operator-assessment-and-bulk-oversight', '35-federation-hub-setup-site-connect-and-patching', '30-zero-login-github-system-update', '19-viewer-users-passkeys-and-access', '34-start-training-sandbox-and-academy', '21-federated-sso-passkey-onboarding-and-revocation', '08-viewer-signin-language-and-nodes'],
    '/servers': ['35-federation-hub-setup-site-connect-and-patching', '20-multi-node-federation-vehicle-search-and-report', '08-viewer-signin-language-and-nodes', '19-viewer-users-passkeys-and-access'],
    '/usb-backups': ['24-continual-and-occasional-usb-backups', '03-archive-and-snapshot-backup'],
    '/extensions': ['40-visual-diagnostic-rule-editor-and-host-admin-console', '25-pluggable-runtime-extensions-and-pmtiles', '27-cargo-uff-smb-and-xray-inspection', '07-admin-eml-plugin-setup'],
};

export function normalizeConsolePathname(pathname?: string | null): string {
    if (!pathname) return '/';
    const withoutQuery = pathname.split('?')[0]?.split('#')[0] ?? '/';
    const trimmed = withoutQuery.replace(/\/+$/, '');
    return trimmed.length > 0 ? trimmed : '/';
}

export function getContextualVideoGuidesForPath(pathname?: string | null): VideoGuideEntry[] {
    const normalized = normalizeConsolePathname(pathname);
    const slugs = ROUTE_VIDEO_GUIDE_SLUGS[normalized] ?? ['18-operator-help-and-support-bundle'];
    return resolveVideoGuidesBySlugs(slugs);
}

export const CONSOLE_PAGE_CARD_GUIDE_SLUGS: readonly (readonly string[])[] = [
    ['09-dashboard-monitoring-and-quick-adjudication', '32-custom-widget-dashboards', '10-operational-views-scoping', '11-live-lane-video-and-charts'],
    ['12-event-log-filtering-and-adjudication-codes', '13-event-details-adjudication-and-daily-file', '17-vehicle-ocr-and-adjudication', '27-cargo-uff-smb-and-xray-inspection'],
    ['37-predictive-subsystem-health', '40-visual-diagnostic-rule-editor-and-host-admin-console', '15-status-of-health-and-site-map', '36-ups-monitoring-and-controlled-shutdown', '29-lane-webrelay-lights-and-sound'],
    ['33-mobile-radiation-detectors', '25-pluggable-runtime-extensions-and-pmtiles', '15-status-of-health-and-site-map', '06-admin-manual-lane-and-site-diagram'],
    ['39-multi-year-operational-analytics-and-fleet-benchmarking', '38-operator-assessment-and-bulk-oversight', '16-national-statistics-and-reports'],
    ['16-national-statistics-and-reports', '38-operator-assessment-and-bulk-oversight', '39-multi-year-operational-analytics-and-fleet-benchmarking'],
    ['14-airgapped-alarm-qr-transfer'],
    ['38-operator-assessment-and-bulk-oversight', '30-zero-login-github-system-update', '19-viewer-users-passkeys-and-access', '08-viewer-signin-language-and-nodes'],
    ['08-viewer-signin-language-and-nodes', '19-viewer-users-passkeys-and-access'],
    ['24-continual-and-occasional-usb-backups', '03-archive-and-snapshot-backup'],
    ['40-visual-diagnostic-rule-editor-and-host-admin-console', '25-pluggable-runtime-extensions-and-pmtiles', '27-cargo-uff-smb-and-xray-inspection', '07-admin-eml-plugin-setup'],
];

export const REPORT_CARD_GUIDE_SLUGS: readonly (readonly string[])[] = [
    ['16-national-statistics-and-reports'],
    ['16-national-statistics-and-reports'],
    ['16-national-statistics-and-reports'],
    ['16-national-statistics-and-reports'],
    ['16-national-statistics-and-reports'],
    ['17-vehicle-ocr-and-adjudication', '16-national-statistics-and-reports'],
    ['37-predictive-subsystem-health'],
    ['39-multi-year-operational-analytics-and-fleet-benchmarking'],
    ['38-operator-assessment-and-bulk-oversight'],
];

export const GLOSSARY_INDEX_GUIDE_SLUGS: Readonly<Record<number, readonly string[]>> = {
    4: ['07-admin-eml-plugin-setup'],
    7: ['13-event-details-adjudication-and-daily-file'],
    9: ['10-operational-views-scoping'],
    10: ['13-event-details-adjudication-and-daily-file'],
    11: ['03-archive-and-snapshot-backup'],
    12: ['17-vehicle-ocr-and-adjudication'],
    13: ['19-viewer-users-passkeys-and-access', '08-viewer-signin-language-and-nodes'],
    14: ['19-viewer-users-passkeys-and-access', '08-viewer-signin-language-and-nodes'],
    15: ['40-visual-diagnostic-rule-editor-and-host-admin-console', '25-pluggable-runtime-extensions-and-pmtiles', '27-cargo-uff-smb-and-xray-inspection', '07-admin-eml-plugin-setup'],
    16: ['24-continual-and-occasional-usb-backups', '03-archive-and-snapshot-backup'],
    17: ['27-cargo-uff-smb-and-xray-inspection'],
    18: ['34-start-training-sandbox-and-academy', '28-hands-on-training-sandbox'],
    19: ['29-lane-webrelay-lights-and-sound'],
    21: ['32-custom-widget-dashboards'],
    22: ['33-mobile-radiation-detectors'],
    23: ['36-ups-monitoring-and-controlled-shutdown'],
    24: ['37-predictive-subsystem-health', '15-status-of-health-and-site-map'],
    25: ['09-dashboard-monitoring-and-quick-adjudication'],
    26: ['37-predictive-subsystem-health'],
    27: ['37-predictive-subsystem-health', '40-visual-diagnostic-rule-editor-and-host-admin-console'],
    28: ['37-predictive-subsystem-health'],
    29: ['39-multi-year-operational-analytics-and-fleet-benchmarking', '37-predictive-subsystem-health'],
    30: ['37-predictive-subsystem-health'],
    31: ['38-operator-assessment-and-bulk-oversight'],
    32: ['39-multi-year-operational-analytics-and-fleet-benchmarking'],
    33: ['37-predictive-subsystem-health'],
    34: ['39-multi-year-operational-analytics-and-fleet-benchmarking'],
    35: ['40-visual-diagnostic-rule-editor-and-host-admin-console'],
    36: ['40-visual-diagnostic-rule-editor-and-host-admin-console'],
};

export const VIDEO_GUIDE_UI_STRINGS: Record<Locale, VideoGuideUiStrings> = {
    en: {
        contextualStripLabel: 'Video guides for this page:',
        watchButtonLabel: (badge, durationLabel) => `Watch #${badge} (${durationLabel})`,
        watchButtonAriaLabel: (visibleLabel, guideTitle, contextTitle) =>
            contextTitle ? `${visibleLabel} — ${guideTitle} (${contextTitle})` : `${visibleLabel} — ${guideTitle}`,
        closeVideoLabel: 'Close video',
        captionsNote: '1080p H.264 · synchronized closed captions (.vtt) in 4 languages (English, Español, Français, Ελληνικά) included; zero data loaded until played.',
        localCatalogCardTitle: 'Built-In How-To Video Guides (`/video-guides/index.html`)',
        localCatalogCardDesc: '40 compressed 1080p workflow screen recordings (< 2 min each, ~105 MiB total) bundled directly inside OSCAR for offline and air-gapped workstations, with synchronized closed captions.',
        openLocalCatalogButtonLabel: 'Open Local Video Guide Page',
        openGithubCatalogButtonLabel: 'ORNL/oscar-video-guides (GitHub)',
        inAppCatalogHeading: 'Browse & Play All 40 Workflow Video Guides Inline',
        inAppCatalogHint: 'Expand a track below and select any workflow to play it directly inside this dialog.',
        tracks: {
            A: 'Track A — CLI Deployment, Zero-Trust Hub, UPS Protection, Field Staging, Storage & Regression (01–03, 22–23, 26, 31, 35–36)',
            B: 'Track B — SensorHub Admin Configuration (04–07)',
            C: 'Track C — OSCAR Viewer Console, Predictive Health, Operator Oversight, Multi-Year Analytics, Fleet Benchmarks, Visual Rules, Zero-SSH Host Admin, Dashboards, Mobile Detectors, USB Backups, Extensions, Cargo UFF, Sandbox & Federation (08–21, 24–25, 27–30, 32–34, 37–40)',
        },
    },
    es: {
        contextualStripLabel: 'Videoguías para esta página:',
        watchButtonLabel: (badge, durationLabel) => `Ver #${badge} (${durationLabel})`,
        watchButtonAriaLabel: (visibleLabel, guideTitle, contextTitle) =>
            contextTitle ? `${visibleLabel} — ${guideTitle} (${contextTitle})` : `${visibleLabel} — ${guideTitle}`,
        closeVideoLabel: 'Cerrar vídeo',
        captionsNote: '1080p H.264 · incluye subtítulos sincronizados (.vtt) en 4 idiomas (English, Español, Français, Ελληνικά); no descarga datos hasta reproducir.',
        localCatalogCardTitle: 'Videoguías prácticas integradas (`/video-guides/index.html`)',
        localCatalogCardDesc: '40 grabaciones cortas en 1080p (< 2 min cada una, ~105 MiB en total) integradas localmente en OSCAR para estaciones sin conexión o aisladas, con subtítulos sincronizados.',
        openLocalCatalogButtonLabel: 'Abrir catálogo local de videoguías',
        openGithubCatalogButtonLabel: 'ORNL/oscar-video-guides (GitHub)',
        inAppCatalogHeading: 'Explorar y reproducir las 40 videoguías aquí mismo',
        inAppCatalogHint: 'Despliegue una sección y pulse cualquier guía para reproducirla directamente en este cuadro de diálogo.',
        tracks: {
            A: 'Bloque A — Despliegue CLI, Hub Zero-Trust, protección UPS, preparación de campo, almacenamiento y regresión (01–03, 22–23, 26, 31, 35–36)',
            B: 'Bloque B — Configuración en SensorHub Admin (04–07)',
            C: 'Bloque C — Operaciones de consola, salud predictiva, supervisión de operadores, analítica multianual, comparativa de flota, reglas visuales, administración sin SSH, paneles, detectores móviles, copias USB, extensiones, UFF, práctica y federación (08–21, 24–25, 27–30, 32–34, 37–40)',
        },
    },
    fr: {
        contextualStripLabel: 'Guides vidéo pour cette page :',
        watchButtonLabel: (badge, durationLabel) => `Voir #${badge} (${durationLabel})`,
        watchButtonAriaLabel: (visibleLabel, guideTitle, contextTitle) =>
            contextTitle ? `${visibleLabel} — ${guideTitle} (${contextTitle})` : `${visibleLabel} — ${guideTitle}`,
        closeVideoLabel: 'Fermer la vidéo',
        captionsNote: '1080p H.264 · sous-titres synchronisés (.vtt) inclus en 4 langues (English, Español, Français, Ελληνικά) ; aucune donnée chargée avant lecture.',
        localCatalogCardTitle: 'Guides vidéo pratiques intégrés (`/video-guides/index.html`)',
        localCatalogCardDesc: '40 courtes captures 1080p (< 2 min chacune, ~105 Mio au total) embarquées localement dans OSCAR pour les postes hors ligne ou isolés, avec sous-titres synchronisés.',
        openLocalCatalogButtonLabel: 'Ouvrir la page locale des guides vidéo',
        openGithubCatalogButtonLabel: 'ORNL/oscar-video-guides (GitHub)',
        inAppCatalogHeading: 'Parcourir et lire les 40 guides vidéo intégrés',
        inAppCatalogHint: 'Dépliez une catégorie ci-dessous et sélectionnez un guide pour le lire directement dans cette fenêtre.',
        tracks: {
            A: 'Volet A — Déploiement CLI, Hub Zero-Trust, protection onduleur (UPS), préparation terrain, stockage et régression (01–03, 22–23, 26, 31, 35–36)',
            B: 'Volet B — Configuration dans SensorHub Admin (04–07)',
            C: 'Volet C — Opérations de console, santé prédictive, suivi opérateurs, analyse pluriannuelle, comparatif de flotte, règles visuelles, administration hôte sans SSH, tableaux de bord, détecteurs mobiles, sauvegardes USB, extensions, UFF, bac à sable et fédération (08–21, 24–25, 27–30, 32–34, 37–40)',
        },
    },
    el: {
        contextualStripLabel: 'Βιντεοοδηγοί για αυτή τη σελίδα:',
        watchButtonLabel: (badge, durationLabel) => `Προβολή #${badge} (${durationLabel})`,
        watchButtonAriaLabel: (visibleLabel, guideTitle, contextTitle) =>
            contextTitle ? `${visibleLabel} — ${guideTitle} (${contextTitle})` : `${visibleLabel} — ${guideTitle}`,
        closeVideoLabel: 'Κλείσιμο βίντεο',
        captionsNote: '1080p H.264 · περιλαμβάνει συγχρονισμένους υπότιτλους (.vtt) σε 4 γλώσσες (English, Español, Français, Ελληνικά)· μηδενική φόρτωση δεδομένων πριν την αναπαραγωγή.',
        localCatalogCardTitle: 'Ενσωματωμένοι βιντεοοδηγοί εργασιών (`/video-guides/index.html`)',
        localCatalogCardDesc: '40 συμπιεσμένα βίντεο 1080p (< 2 λεπ. έκαστο, ~105 MiB συνολικά) ενσωματωμένα τοπικά στο OSCAR για σταθμούς εκτός δικτύου, με συγχρονισμένους υπότιτλους.',
        openLocalCatalogButtonLabel: 'Άνοιγμα τοπικής σελίδας βιντεοοδηγών',
        openGithubCatalogButtonLabel: 'ORNL/oscar-video-guides (GitHub)',
        inAppCatalogHeading: 'Περιήγηση & αναπαραγωγή και των 40 βιντεοοδηγών εντός παραθύρου',
        inAppCatalogHint: 'Αναπτύξτε μια ενότητα παρακάτω και επιλέξτε οποιονδήποτε οδηγό για άμεση αναπαραγωγή.',
        tracks: {
            A: 'Ενότητα A — Εγκατάσταση CLI, Zero-Trust Hub, προστασία UPS, προετοιμασία πεδίου, αποθήκευση & παλινδρόμηση (01–03, 22–23, 26, 31, 35–36)',
            B: 'Ενότητα B — Διαμόρφωση στο SensorHub Admin (04–07)',
            C: 'Ενότητα C — Λειτουργίες κονσόλας, προγνωστική υγεία, εποπτεία χειριστών, πολυετής ανάλυση, σύγκριση στόλου, οπτικοί κανόνες, διαχείριση χωρίς SSH, πίνακες, κινητοί ανιχνευτές, αντίγραφα USB, επεκτάσεις, UFF, εκπαίδευση & ομοσπονδία (08–21, 24–25, 27–30, 32–34, 37–40)',
        },
    },
};
