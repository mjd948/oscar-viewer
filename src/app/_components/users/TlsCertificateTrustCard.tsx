'use client';

import React from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import type { Locale } from '@/app/contexts/LanguageContext';
import {
    fetchGatewayTlsStatusSafe,
    GatewayTlsStatus,
    getGatewayTlsCertificateDownloadUrl,
} from '@/lib/data/oscar/GatewayTlsApi';

interface OsTrustGuide {
    os: string;
    steps: string;
}

interface TlsTrustCopy {
    title: string;
    subtitle: string;
    downloadCaBtn: string;
    downloadLeafBtn: string;
    downloadChainBtn: string;
    badgeCaReady: string;
    badgeSelfSigned: string;
    fingerprintLabel: string;
    selfSignedMobileNote: string;
    tunnelTip: string;
    howToSummary: string;
    guides: OsTrustGuide[];
}

const COPY: Record<Locale, TlsTrustCopy> = {
    en: {
        title: 'HTTPS Certificate Trust (Required for Passkeys on Private LANs)',
        subtitle:
            'Browsers require a trusted HTTPS connection on a domain name (no browser warning bypass) before creating or using Passkeys. Download this server’s public certificate (.crt) and import it once on your device, then reopen your browser.',
        downloadCaBtn: 'Download HTTPS Root CA Certificate (.crt)',
        downloadLeafBtn: 'Download HTTPS Certificate (.crt)',
        downloadChainBtn: 'Download Full Chain (.crt)',
        badgeCaReady: 'Root CA (CA:TRUE) — Android, iOS & Desktop Ready',
        badgeSelfSigned: 'Self-Signed Server Certificate',
        fingerprintLabel: 'SHA-256 Fingerprint',
        selfSignedMobileNote:
            'Android and iOS only allow Passkeys with a Root CA (CA:TRUE) certificate signing a <= 825-day server leaf certificate (or a public Let’s Encrypt remote-access tunnel). Ask an administrator to import a site CA-signed certificate chain if enrolling Passkeys on mobile.',
        tunnelTip:
            'Using a Zero-Trust remote-access tunnel URL? It already uses a publicly trusted Let’s Encrypt certificate—no manual certificate import is needed.',
        howToSummary: 'How to install & trust this certificate (Android, iOS, Windows, macOS, Linux)',
        guides: [
            {
                os: 'Android (11–17 / Pixel & Samsung)',
                steps: 'Tap Download above to save oscar-ca-certificate.crt to Downloads. Open Settings → Security & privacy → Other settings (if shown) → More security & privacy → Encryption & credentials → Install a certificate → CA certificate (Samsung: Security and privacy → More security settings → Install from device storage → CA certificate) → tap Install anyway → unlock → select the .crt file. IMPORTANT: After installing, open Settings → Apps → Chrome → Force stop, then reopen OSCAR in a new tab and confirm the address bar no longer shows a warning icon (⚠️) before adding a Passkey.',
            },
            {
                os: 'iOS / iPadOS (iPhone & iPad)',
                steps: 'Download the .crt file in Safari and tap Allow. Open Settings → General → VPN & Device Management → tap the downloaded profile → Install. Then open Settings → General → About → Certificate Trust Settings and toggle full trust ON for the OSCAR Root CA.',
            },
            {
                os: 'Windows 11 / 10',
                steps: 'Double-click the downloaded .crt file → Install Certificate → Local Machine → Place all certificates in the following store → Trusted Root Certification Authorities (or run elevated PowerShell: certutil -addstore -f Root .\\oscar-ca-certificate.crt), then restart your browser.',
            },
            {
                os: 'macOS',
                steps: 'Double-click the .crt file to add it to the System keychain in Keychain Access, double-click the certificate → Trust → Always Trust (or run: sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain ./oscar-ca-certificate.crt), then restart your browser.',
            },
            {
                os: 'Linux / Ubuntu',
                steps: 'Copy the .crt file to /usr/local/share/ca-certificates/oscar-site.crt and run sudo update-ca-certificates. For Chrome/Chromium, also run: certutil -d "sql:$HOME/.pki/nssdb" -A -t "CT,C,C" -n "OSCAR Site" -i ./oscar-ca-certificate.crt, then restart your browser.',
            },
        ],
    },
    es: {
        title: 'Confianza del Certificado HTTPS (Requerido para Passkeys en LAN Privada)',
        subtitle:
            'Los navegadores requieren una conexión HTTPS confiable en un nombre de dominio (sin advertencias omitidas) antes de crear o usar Passkeys. Descargue el certificado público (.crt) de este servidor, impórtelo una vez en su dispositivo y reinicie el navegador.',
        downloadCaBtn: 'Descargar Certificado CA Raíz HTTPS (.crt)',
        downloadLeafBtn: 'Descargar Certificado HTTPS (.crt)',
        downloadChainBtn: 'Descargar Cadena Completa (.crt)',
        badgeCaReady: 'CA Raíz (CA:TRUE) — Listo para Android, iOS y Escritorio',
        badgeSelfSigned: 'Certificado Autofirmado del Servidor',
        fingerprintLabel: 'Huella SHA-256',
        selfSignedMobileNote:
            'Android e iOS solo permiten Passkeys con un certificado CA Raíz (CA:TRUE) que firme un certificado de servidor <= 825 días (o un túnel público Let’s Encrypt). Solicite a un administrador importar una cadena firmada por CA del sitio para dispositivos móviles.',
        tunnelTip:
            '¿Usa una URL de túnel Zero-Trust? Ya utiliza un certificado público Let’s Encrypt y no necesita importación manual.',
        howToSummary: 'Cómo instalar y confiar en este certificado (Android, iOS, Windows, macOS, Linux)',
        guides: [
            {
                os: 'Android (11–17 / Pixel y Samsung)',
                steps: 'Toque Descargar arriba para guardar oscar-ca-certificate.crt en Descargas. Abra Ajustes → Seguridad y privacidad → Otros ajustes (si aparece) → Más ajustes de seguridad y privacidad → Cifrado y credenciales → Instalar un certificado → Certificado de CA (Samsung: Instalar desde el almacenamiento → Certificado de CA) → Instalar de todos modos → desbloquee → elija el archivo .crt. IMPORTANTE: Tras instalarlo, abra Ajustes → Aplicaciones → Chrome → Forzar detención, vuelva a abrir OSCAR en una pestaña nueva y confirme que desapareció el icono de advertencia (⚠️) antes de añadir una Passkey.',
            },
            {
                os: 'iOS / iPadOS (iPhone y iPad)',
                steps: 'Descargue el archivo .crt en Safari y toque Permitir. Abra Ajustes → General → VPN y gestión de dispositivos → instale el perfil. Luego abra Ajustes → General → Información → Ajustes de confianza de certificados y active la confianza total para la CA Raíz de OSCAR.',
            },
            {
                os: 'Windows 11 / 10',
                steps: 'Haga doble clic en el archivo .crt → Instalar certificado → Equipo local → Colocar todos los certificados en el siguiente almacén → Entidades de certificación raíz de confianza (o PowerShell como administrador: certutil -addstore -f Root .\\oscar-ca-certificate.crt) y reinicie el navegador.',
            },
            {
                os: 'macOS',
                steps: 'Haga doble clic en el .crt para añadirlo al llavero Sistema en Acceso a Llaveros y márquelo como Confiar siempre (o ejecute: sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain ./oscar-ca-certificate.crt) y reinicie el navegador.',
            },
            {
                os: 'Linux / Ubuntu',
                steps: 'Copie el archivo .crt a /usr/local/share/ca-certificates/oscar-site.crt y ejecute sudo update-ca-certificates. Para Chrome/Chromium ejecute también: certutil -d "sql:$HOME/.pki/nssdb" -A -t "CT,C,C" -n "OSCAR Site" -i ./oscar-ca-certificate.crt y reinicie el navegador.',
            },
        ],
    },
    fr: {
        title: 'Confiance du Certificat HTTPS (Requis pour les Clés d’accès sur LAN Privé)',
        subtitle:
            'Les navigateurs exigent une connexion HTTPS approuvée sur un nom de domaine (sans avertissement ignoré) avant de créer ou d’utiliser une clé d’accès (Passkey). Téléchargez le certificat public (.crt) de ce serveur, importez-le une fois sur votre appareil, puis relancez le navigateur.',
        downloadCaBtn: 'Télécharger le Certificat CA Racine HTTPS (.crt)',
        downloadLeafBtn: 'Télécharger le Certificat HTTPS (.crt)',
        downloadChainBtn: 'Télécharger la Chaîne Complète (.crt)',
        badgeCaReady: 'CA Racine (CA:TRUE) — Prêt pour Android, iOS et Ordinateur',
        badgeSelfSigned: 'Certificat Serveur Auto-signé',
        fingerprintLabel: 'Empreinte SHA-256',
        selfSignedMobileNote:
            'Android et iOS n’autorisent les Passkeys qu’avec un certificat CA Racine (CA:TRUE) signant un certificat serveur <= 825 jours (ou un tunnel public Let’s Encrypt). Demandez à un administrateur d’importer une chaîne signée par CA locale pour les mobiles.',
        tunnelTip:
            'Vous utilisez un tunnel Zero-Trust ? Il utilise déjà un certificat public Let’s Encrypt — aucune importation manuelle requise.',
        howToSummary: 'Comment installer et approuver ce certificat (Android, iOS, Windows, macOS, Linux)',
        guides: [
            {
                os: 'Android (11–17 / Pixel et Samsung)',
                steps: 'Appuyez sur Télécharger ci-dessus pour enregistrer oscar-ca-certificate.crt dans Téléchargements. Ouvrez Paramètres → Sécurité et confidentialité → Autres paramètres (si affiché) → Plus de sécurité et de confidentialité → Chiffrement et identifiants → Installer un certificat → Certificat CA (Samsung : Installer depuis le stockage → Certificat CA) → Installer quand même → déverrouillez → choisissez le fichier .crt. IMPORTANT : Après l’installation, ouvrez Paramètres → Applications → Chrome → Forcer l’arrêt, rouvrez OSCAR dans un nouvel onglet et vérifiez que l’icône d’avertissement (⚠️) a disparu avant d’ajouter une Passkey.',
            },
            {
                os: 'iOS / iPadOS (iPhone et iPad)',
                steps: 'Téléchargez le .crt dans Safari puis appuyez sur Autoriser. Ouvrez Réglages → Général → VPN et gestion de l’appareil → installez le profil. Puis ouvrez Réglages → Général → Informations → Réglages des certificats de confiance et activez la confiance totale pour la CA Racine OSCAR.',
            },
            {
                os: 'Windows 11 / 10',
                steps: 'Double-cliquez sur le fichier .crt → Installer un certificat → Ordinateur local → Placer tous les certificats dans le magasin suivant → Autorités de certification racines de confiance (ou PowerShell administrateur : certutil -addstore -f Root .\\oscar-ca-certificate.crt), puis redémarrez le navigateur.',
            },
            {
                os: 'macOS',
                steps: 'Double-cliquez sur le .crt pour l’ajouter au trousseau Système dans Trousseaux d’accès puis réglez Se fier sur Toujours approuver (ou exécutez : sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain ./oscar-ca-certificate.crt), puis redémarrez le navigateur.',
            },
            {
                os: 'Linux / Ubuntu',
                steps: 'Copiez le fichier .crt vers /usr/local/share/ca-certificates/oscar-site.crt et exécutez sudo update-ca-certificates. Pour Chrome/Chromium, exécutez aussi : certutil -d "sql:$HOME/.pki/nssdb" -A -t "CT,C,C" -n "OSCAR Site" -i ./oscar-ca-certificate.crt, puis redémarrez le navigateur.',
            },
        ],
    },
    el: {
        title: 'Εμπιστοσύνη Πιστοποιητικού HTTPS (Απαραίτητο για Passkeys σε Ιδιωτικό LAN)',
        subtitle:
            'Τα προγράμματα περιήγησης απαιτούν αξιόπιστη σύνδεση HTTPS σε όνομα τομέα (χωρίς παράκαμψη προειδοποίησης) πριν από τη δημιουργία ή χρήση Passkeys. Κατεβάστε το δημόσιο πιστοποιητικό (.crt) του διακομιστή, εισάγετέ το μία φορά στη συσκευή σας και επανεκκινήστε τον browser.',
        downloadCaBtn: 'Λήψη Πιστοποιητικού Root CA HTTPS (.crt)',
        downloadLeafBtn: 'Λήψη Πιστοποιητικού HTTPS (.crt)',
        downloadChainBtn: 'Λήψη Πλήρους Αλυσίδας (.crt)',
        badgeCaReady: 'Root CA (CA:TRUE) — Έτοιμο για Android, iOS & Υπολογιστές',
        badgeSelfSigned: 'Αυτοϋπογεγραμμένο Πιστοποιητικό Διακομιστή',
        fingerprintLabel: 'Αποτύπωμα SHA-256',
        selfSignedMobileNote:
            'Android και iOS επιτρέπουν Passkeys μόνο με πιστοποιητικό Root CA (CA:TRUE) που υπογράφει πιστοποιητικό διακομιστή <= 825 ημερών (ή δημόσια σήραγγα Let’s Encrypt). Ζητήστε από διαχειριστή να εισάγει αλυσίδα υπογεγραμμένη από τοπική CA για κινητά.',
        tunnelTip:
            'Χρησιμοποιείτε URL σήραγγας Zero-Trust; Χρησιμοποιεί ήδη δημόσιο πιστοποιητικό Let’s Encrypt — δεν απαιτείται χειροκίνητη εγκατάσταση.',
        howToSummary: 'Οδηγίες εγκατάστασης & εμπιστοσύνης ανά λειτουργικό (Android, iOS, Windows, macOS, Linux)',
        guides: [
            {
                os: 'Android (11–17 / Pixel & Samsung)',
                steps: 'Πατήστε Λήψη παραπάνω για αποθήκευση του oscar-ca-certificate.crt στις Λήψεις. Ανοίξτε Ρυθμίσεις → Ασφάλεια & απόρρητο → Άλλες ρυθμίσεις (αν εμφανίζεται) → Περισσότερες ρυθμίσεις ασφάλειας & απορρήτου → Κρυπτογράφηση & διαπιστευτήρια → Εγκατάσταση πιστοποιητικού → Πιστοποιητικό CA (Samsung: Εγκατάσταση από χώρο αποθήκευσης → Πιστοποιητικό CA) → Εγκατάσταση ούτως ή άλλως → ξεκλειδώστε → επιλέξτε το .crt. ΣΗΜΑΝΤΙΚΟ: Μετά την εγκατάσταση, ανοίξτε Ρυθμίσεις → Εφαρμογές → Chrome → Αναγκαστική διακοπή, ανοίξτε ξανά το OSCAR σε νέα καρτέλα και βεβαιωθείτε ότι εξαφανίστηκε το εικονίδιο προειδοποίησης (⚠️) πριν προσθέσετε Passkey.',
            },
            {
                os: 'iOS / iPadOS (iPhone & iPad)',
                steps: 'Κατεβάστε το .crt στο Safari και πατήστε Να επιτρέπεται. Ανοίξτε Ρυθμίσεις → Γενικά → VPN & Διαχείριση συσκευής → εγκαταστήστε το προφίλ. Έπειτα ανοίξτε Ρυθμίσεις → Γενικά → Πληροφορίες → Ρυθμίσεις εμπιστοσύνης πιστοποιητικών και ενεργοποιήστε την πλήρη εμπιστοσύνη για το OSCAR Root CA.',
            },
            {
                os: 'Windows 11 / 10',
                steps: 'Κάντε διπλό κλικ στο αρχείο .crt → Εγκατάσταση πιστοποιητικού → Τοπικός υπολογιστής → Τοποθέτηση όλων των πιστοποιητικών στον ακόλουθο χώρο αποθήκευσης → Αξιόπιστες αρχές έκδοσης πιστοποιητικών ρίζας (ή PowerShell διαχειριστή: certutil -addstore -f Root .\\oscar-ca-certificate.crt) και επανεκκινήστε τον browser.',
            },
            {
                os: 'macOS',
                steps: 'Κάντε διπλό κλικ στο .crt για προσθήκη στην κλειδοθήκη System του Keychain Access και ορίστε Always Trust (ή εκτελέστε: sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain ./oscar-ca-certificate.crt) και επανεκκινήστε τον browser.',
            },
            {
                os: 'Linux / Ubuntu',
                steps: 'Αντιγράψτε το .crt στο /usr/local/share/ca-certificates/oscar-site.crt και εκτελέστε sudo update-ca-certificates. Για Chrome/Chromium εκτελέστε επίσης: certutil -d "sql:$HOME/.pki/nssdb" -A -t "CT,C,C" -n "OSCAR Site" -i ./oscar-ca-certificate.crt και επανεκκινήστε τον browser.',
            },
        ],
    },
};

export interface TlsCertificateTrustCardProps {
    locale: Locale;
    defaultExpanded?: boolean;
    compact?: boolean;
    testIdPrefix?: string;
}

export function TlsCertificateTrustCard({
    locale,
    defaultExpanded = false,
    compact = false,
    testIdPrefix = 'tls-cert-trust',
}: TlsCertificateTrustCardProps) {
    const copy = COPY[locale] || COPY.en;
    const [tlsStatus, setTlsStatus] = React.useState<GatewayTlsStatus | null>(null);

    React.useEffect(() => {
        const controller = new AbortController();
        fetchGatewayTlsStatusSafe({ signal: controller.signal })
            .then((res) => {
                if (res) {
                    setTlsStatus(res);
                }
            })
            .catch(() => {});
        return () => controller.abort();
    }, []);

    const isCa = Boolean(tlsStatus?.trustCertificateIsCa);
    const hasChain = (tlsStatus?.chainLength ?? 0) > 1;
    const downloadUrl = getGatewayTlsCertificateDownloadUrl('trust');
    const chainUrl = getGatewayTlsCertificateDownloadUrl('chain');
    const suggestedFilename = isCa ? 'oscar-ca-certificate.crt' : 'oscar-https-certificate.crt';

    return (
        <Paper
            variant="outlined"
            sx={{ p: compact ? 1.75 : 2, bgcolor: 'action.hover' }}
            data-testid={`${testIdPrefix}-card`}
        >
            <Stack spacing={1.25} alignItems="flex-start">
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <VerifiedUserRoundedIcon fontSize="small" color="primary" aria-hidden="true" />
                    <Typography variant="subtitle2" fontWeight={700}>
                        {copy.title}
                    </Typography>
                    {tlsStatus?.available && (
                        <Chip
                            size="small"
                            color={isCa ? 'success' : 'info'}
                            variant="outlined"
                            label={isCa ? copy.badgeCaReady : copy.badgeSelfSigned}
                            data-testid={`${testIdPrefix}-type-chip`}
                        />
                    )}
                </Stack>

                <Typography variant="body2" color="text.secondary">
                    {copy.subtitle}
                </Typography>

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
                    <Button
                        component="a"
                        href={downloadUrl}
                        download={suggestedFilename}
                        variant="outlined"
                        size="small"
                        startIcon={<DownloadRoundedIcon fontSize="small" aria-hidden="true" />}
                        data-testid={`${testIdPrefix}-download-btn`}
                        sx={{ textTransform: 'none', minHeight: 36 }}
                    >
                        {isCa ? copy.downloadCaBtn : copy.downloadLeafBtn}
                    </Button>
                    {hasChain && (
                        <Button
                            component="a"
                            href={chainUrl}
                            download="oscar-https-chain.crt"
                            variant="text"
                            size="small"
                            data-testid={`${testIdPrefix}-download-chain-btn`}
                            sx={{ textTransform: 'none', minHeight: 36 }}
                        >
                            {copy.downloadChainBtn}
                        </Button>
                    )}
                </Stack>

                {tlsStatus?.trustCertificateSha256 && (
                    <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}
                        data-testid={`${testIdPrefix}-fingerprint`}
                    >
                        {copy.fingerprintLabel}: {tlsStatus.trustCertificateSha256}
                    </Typography>
                )}

                {tlsStatus?.available && !isCa && (
                    <Alert severity="info" sx={{ width: '100%', py: 0.25 }} data-testid={`${testIdPrefix}-mobile-ca-note`}>
                        <Typography variant="caption">{copy.selfSignedMobileNote}</Typography>
                    </Alert>
                )}

                <Box
                    component="details"
                    open={defaultExpanded}
                    data-testid={`${testIdPrefix}-instructions`}
                    sx={{
                        width: '100%',
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 1,
                        bgcolor: 'background.paper',
                    }}
                >
                    <Box
                        component="summary"
                        sx={{
                            px: 1.5,
                            py: 1,
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: '0.85rem',
                            userSelect: 'none',
                        }}
                    >
                        {copy.howToSummary}
                    </Box>
                    <Stack spacing={1} sx={{ px: 1.5, pb: 1.5, pt: 0.5 }}>
                        {copy.guides.map((g) => (
                            <Box key={g.os}>
                                <Typography variant="caption" fontWeight={700} sx={{ display: 'block' }}>
                                    {g.os}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.45 }}>
                                    {g.steps}
                                </Typography>
                            </Box>
                        ))}
                        <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic', pt: 0.25 }}>
                            {copy.tunnelTip}
                        </Typography>
                    </Stack>
                </Box>
            </Stack>
        </Paper>
    );
}
