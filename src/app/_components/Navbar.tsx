"use client";

import * as React from 'react';
import {useEffect, useState} from 'react';
import {CSSObject, styled, Theme, useTheme} from '@mui/material/styles';
import Box from '@mui/material/Box';
import MuiDrawer from '@mui/material/Drawer';
import MuiAppBar, {AppBarProps as MuiAppBarProps} from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import List from '@mui/material/List';
import CssBaseline from '@mui/material/CssBaseline';
import Typography from '@mui/material/Typography';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import MenuIcon from '@mui/icons-material/Menu';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import WarningRoundedIcon from '@mui/icons-material/WarningRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import CloudRoundedIcon from '@mui/icons-material/CloudRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import UsbRoundedIcon from '@mui/icons-material/UsbRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import NotificationsRoundedIcon from '@mui/icons-material/NotificationsRounded';
import NotificationsOffIcon from '@mui/icons-material/NotificationsOff';
import SettingsIcon from '@mui/icons-material/Settings';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import MediationIcon from '@mui/icons-material/Mediation';
import MonitorHeartRoundedIcon from '@mui/icons-material/MonitorHeartRounded';
import DashboardCustomizeRoundedIcon from '@mui/icons-material/DashboardCustomizeRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import {
    Alert,
    Badge,
    Button,
    Chip,
    FormControl,
    FormControlLabel,
    InputLabel,
    Menu,
    MenuItem,
    Select,
    SelectChangeEvent,
    Slider,
    Stack,
    Switch,
    Tooltip,
} from '@mui/material';
import Link from 'next/link';
import Download from "@mui/icons-material/Download";
import InsertChart from "@mui/icons-material/InsertChart";
import VolumeDown from "@mui/icons-material/VolumeDown";
import VolumeUp from "@mui/icons-material/VolumeUp";
import AlarmAudio, { applyAlarmAudioVolume } from "@/app/_components/AlarmAudio";
import {
    selectAlarmAudioVolume,
    selectAlarmBannerEnabled,
    selectContinuousAlarmAudio,
    selectVisualUnreadAlert,
    setAlarmAudioVolume,
    setAlarmBannerEnabled,
    setContinuousAlarmAudio,
    setVisualUnreadAlert,
} from "@/lib/state/OSCARClientSlice";
import {useDispatch, useSelector} from "react-redux";
import { useBreakpoint } from '../providers';
import LanguageSelector from './LanguageSelector';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { usePathname, useRouter } from 'next/navigation';
import {setEventPreview, setSelectedRowId} from "@/lib/state/EventPreviewSlice";
import {selectDashboardUnreadAlarmCount, setSelectedEvent} from "@/lib/state/EventDataSlice";
import {setEventData} from "@/lib/state/EventDetailsSlice";
import QrCodeScannerRoundedIcon from '@mui/icons-material/QrCodeScannerRounded';
import {DataSourceContext, ensureTrailingSlashRoute} from "@/app/contexts/DataSourceContext";
import {buildEventDetailsHref} from "@/lib/data/oscar/EventLookup";
import {
    ALL_LANES_SELECT_VALUE,
    resolveRouteForViewSwitch,
    resolveScopedViewDropdownState,
} from "@/lib/data/oscar/OperationalView";
import HelpDialog from "@/app/_components/HelpDialog";
import {
    OSCAR_OPEN_WHATS_NEW_EVENT,
    shouldShowWhatsNewBadge,
} from "@/lib/data/oscar/WhatsNewCatalog";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import SplitscreenRoundedIcon from "@mui/icons-material/SplitscreenRounded";
import GroupRoundedIcon from "@mui/icons-material/GroupRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import AdminPanelSettingsRoundedIcon from "@mui/icons-material/AdminPanelSettingsRounded";
import AdminWorkspace from "@/app/_components/admin/AdminWorkspace";
import TrainingCoachDock from "@/app/_components/sandbox/TrainingCoachDock";
import {TRAINING_COACH_UI} from "@/lib/data/oscar/TrainingCurriculum";
import {
    dispatchSandboxRefreshEvents,
    fetchSandboxActiveStatus,
    formatSandboxParticipantList,
    getOrCreateSandboxTabId,
    isDedicatedAcademySession,
    postSandboxPresenceHeartbeat,
    SandboxActiveStatus,
    SandboxTrackId,
    SandboxVerificationSnapshot,
} from "@/lib/data/oscar/TrainingSandboxApi";
import {RootState} from "@/lib/state/Store";
import GlobalAlarmStreamMonitor from "@/app/hooks/useGlobalAlarmStreamMonitor";
import {invalidateDiscoveryMetadataCache} from "@/lib/data/oscar/DiscoveryMetadataCache";
import {HeaderSlotProvider} from "@/app/_components/layout/HeaderSlot";
import AddPageDialog from "@/app/_components/layout/AddPageDialog";
import {getPageIcon} from "@/app/_components/layout/WidgetRegistry";
import {buildLayoutScopeKey, selectNavPages, setActiveLayoutScope} from "@/lib/state/PageLayoutSlice";
import {UpsGlobalAlertBanner} from "@/app/_components/health/UpsStatusPanel";
import GlobalActiveAlarmBanner from "@/app/_components/GlobalActiveAlarmBanner";
import {
    fetchUpsStatusSafe,
    isUpsAlertState,
    type UpsPowerStatus,
} from "@/lib/data/oscar/UpsStatusApi";

const drawerWidth = 276;
const drawerWidthMobile = 264;

const openedMixin = (theme: Theme): CSSObject => ({
    width: drawerWidth,
    transition: theme.transitions.create('width', {
        easing: theme.transitions.easing.sharp,
        duration: theme.transitions.duration.enteringScreen,
    }),
    overflowX: 'hidden',
});

const closedMixin = (theme: Theme): CSSObject => ({
    transition: theme.transitions.create('width', {
        easing: theme.transitions.easing.sharp,
        duration: theme.transitions.duration.leavingScreen,
    }),
    overflowX: 'hidden',
    width: `calc(${theme.spacing(7)} + 1px)`,
    [theme.breakpoints.up('sm')]: {
        width: `calc(${theme.spacing(8)} + 1px)`,
    },
});

// Used to place content below the app bar
const DrawerHeader = styled('div')(({theme}) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    padding: theme.spacing(0, 1),
    // necessary for content to be below app bar
    ...theme.mixins.toolbar,
}));

interface AppBarProps extends MuiAppBarProps {
    open?: boolean;
    isDesktop?: boolean;
}

const AppBar = styled(MuiAppBar, {
    shouldForwardProp: (prop) => prop !== 'open' && prop !== "isDesktop"
})<AppBarProps>(({theme, open, isDesktop}) => ({
    zIndex: theme.zIndex.drawer + 1,
    // Exit transition
    transition: theme.transitions.create(['width', 'margin'], {
        easing: theme.transitions.easing.sharp,
        duration: theme.transitions.duration.leavingScreen,
    }),
    ...((open && isDesktop) && {
        marginLeft: drawerWidth,
        width: `calc(100% - ${drawerWidth}px)`,
        // Entrance transition
        transition: theme.transitions.create(['width', 'margin'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
        }),
    }),
}));

const Drawer = styled(MuiDrawer, {shouldForwardProp: (prop) => prop !== 'open'})(
    ({theme, open}) => ({
        width: drawerWidth,
        flexShrink: 0,
        whiteSpace: 'nowrap',
        boxSizing: 'border-box',
        ...(open && {
            ...openedMixin(theme),
            '& .MuiDrawer-paper': openedMixin(theme),
        }),
        ...(!open && {
            ...closedMixin(theme),
            '& .MuiDrawer-paper': closedMixin(theme),
        }),
    }),
);

export default function Navbar({
    children,
    onAcademyRedirect,
}: {
    children: React.ReactNode;
    onAcademyRedirect?: (url: string) => void;
}) {
    const { isDesktop } = useBreakpoint();
    const theme = useTheme();

    const [settingsAnchorEl, setSettingsAnchorEl] = useState<null | HTMLElement>(null); // Anchor element for settings menu
    const settingsMenuOpen = Boolean(settingsAnchorEl); // Open state for settings menu
    const [helpDialogOpen, setHelpDialogOpen] = useState(false);
    const [helpInitialTab, setHelpInitialTab] = useState<number | undefined>(undefined);
    const [whatsNewUnread, setWhatsNewUnread] = useState(false);

    useEffect(() => {
        setWhatsNewUnread(shouldShowWhatsNewBadge());
        if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            if (params.get("whatsNew") === "1") {
                setHelpInitialTab(4);
                setHelpDialogOpen(true);
                params.delete("whatsNew");
                const nextSearch = params.toString();
                const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
                window.history.replaceState(null, "", nextUrl);
            }
        }
        const onOpenWhatsNew = () => {
            setHelpInitialTab(4);
            setHelpDialogOpen(true);
        };
        window.addEventListener(OSCAR_OPEN_WHATS_NEW_EVENT, onOpenWhatsNew);
        return () => window.removeEventListener(OSCAR_OPEN_WHATS_NEW_EVENT, onOpenWhatsNew);
    }, []);

    const [drawerOpen, setDrawerOpen] = useState(false);  // Open state for navigation drawer
    const { t, language } = useLanguage();
    const coachUi = TRAINING_COACH_UI[language] ?? TRAINING_COACH_UI.en;
    const [sandboxStatus, setSandboxStatus] = useState<SandboxActiveStatus>({ sandboxMode: false });
    const [coachOpen, setCoachOpen] = useState<boolean>(false);
    const [splitAdminOpen, setSplitAdminOpen] = useState<boolean>(false);

    const dispatch = useDispatch();
    const router = useRouter();
    const pathname = usePathname();
    const dataSourceCtx = React.useContext(DataSourceContext);
    const activeViewKey = dataSourceCtx?.activeViewKey ?? null;
    const viewError = dataSourceCtx?.viewError ?? null;
    const availableViews = dataSourceCtx?.availableViews ?? [];
    const totalCatalogLaneCount = dataSourceCtx?.totalCatalogLaneCount ?? 0;
    const setActiveView = dataSourceCtx?.setActiveView;
    const scopedHref = dataSourceCtx?.scopedHref ?? ensureTrailingSlashRoute;
    const currentSession = dataSourceCtx?.currentSession ?? null;
    const scopedViewLabelId = React.useId();
    const drawerScopedViewLabelId = React.useId();
    const scopedViewDropdown = React.useMemo(
        () => resolveScopedViewDropdownState({
            availableViews,
            allowedViews: currentSession?.allowedViews ?? [],
            activeViewKey,
            viewError,
        }),
        [activeViewKey, availableViews, currentSession?.allowedViews, viewError],
    );
    const scopedSelectValue = React.useMemo(() => {
        if (activeViewKey === null) {
            return scopedViewDropdown.includeAllLanes ? ALL_LANES_SELECT_VALUE : "";
        }
        return scopedViewDropdown.options.some((opt) => opt.key === activeViewKey)
            ? activeViewKey
            : "";
    }, [activeViewKey, scopedViewDropdown.includeAllLanes, scopedViewDropdown.options]);

    const handleScopedViewChange = React.useCallback(
        (event: SelectChangeEvent<string>) => {
            const raw = event.target.value;
            const nextKey = raw === ALL_LANES_SELECT_VALUE || raw === "" ? null : raw;
            const currentPath = pathname || (typeof window !== "undefined" ? window.location.pathname : "/");
            const currentSearch = typeof window !== "undefined" ? window.location.search : "";
            const nextRoute = resolveRouteForViewSwitch(currentPath, currentSearch, nextKey);
            setActiveView?.(nextKey);
            const nextPathname = nextRoute.split("?")[0];
            if (nextPathname !== currentPath) {
                router.push(nextRoute);
            }
        },
        [pathname, router, setActiveView],
    );
    const savedVolume = useSelector(selectAlarmAudioVolume);
    const alarmBannerEnabled = useSelector(selectAlarmBannerEnabled);
    const continuousAlarmAudio = useSelector(selectContinuousAlarmAudio);
    const visualUnreadAlert = useSelector(selectVisualUnreadAlert);
    const unreadAlarmCount = useSelector(selectDashboardUnreadAlarmCount);
    const configuredNodes = useSelector((state: RootState) => state.oshSlice?.nodes ?? []);
    const navPages = useSelector(selectNavPages);
    const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
    const [addPageDialogOpen, setAddPageDialogOpen] = useState(false);
    const [fallbackUsername, setFallbackUsername] = useState<string | null>(null);
    const [upsStatus, setUpsStatus] = useState<UpsPowerStatus | null>(null);
    const authenticatedUsername = currentSession?.username ?? fallbackUsername;

    useEffect(() => {
        dispatch(setActiveLayoutScope(buildLayoutScopeKey(authenticatedUsername, activeViewKey)));
    }, [dispatch, authenticatedUsername, activeViewKey]);

    useEffect(() => {
        if (currentSession?.username) return;
        const controller = new AbortController();
        fetch('/session', {
            credentials: 'include',
            headers: {'Accept': 'application/json'},
            signal: controller.signal,
        })
            .then((response) => response.ok ? response.json() : Promise.reject(new Error(`Session lookup returned ${response.status}`)))
            .then((session) => setFallbackUsername(typeof session.username === 'string' ? session.username : null))
            .catch((error) => {
                if (error.name !== 'AbortError')
                    console.warn('Unable to read the current OSCAR session', error);
            });
        return () => controller.abort();
    }, [currentSession?.username]);

    const prevSandboxVerificationRef = React.useRef<SandboxVerificationSnapshot | undefined>(
        undefined,
    );

    const applyNextSandboxStatus = React.useCallback((next: SandboxActiveStatus) => {
        const prevVer = prevSandboxVerificationRef.current;
        const nextVer = next.verification;
        if (next.sandboxMode && prevVer && nextVer) {
            const lanesChanged =
                prevVer.configuredLaneCount !== nextVer.configuredLaneCount ||
                prevVer.onlineLaneCount !== nextVer.onlineLaneCount ||
                prevVer.operationalViewCount !== nextVer.operationalViewCount ||
                (prevVer.operationalViews ?? []).join(",") !== (nextVer.operationalViews ?? []).join(",");
            const telemetryChanged =
                lanesChanged || prevVer.activeFaultOrTamper !== nextVer.activeFaultOrTamper;
            const eventsChanged =
                lanesChanged ||
                prevVer.totalOccupancies !== nextVer.totalOccupancies ||
                prevVer.operatorAdjudicatedCount !== nextVer.operatorAdjudicatedCount ||
                prevVer.emlCode9999Count !== nextVer.emlCode9999Count ||
                prevVer.extendedCode9998Count !== nextVer.extendedCode9998Count;
            if (lanesChanged || telemetryChanged || eventsChanged) {
                dispatchSandboxRefreshEvents({
                    lanes: lanesChanged,
                    telemetry: telemetryChanged,
                    events: eventsChanged,
                });
            }
        }
        prevSandboxVerificationRef.current = nextVer;
        setSandboxStatus((prev) => ({
            ...next,
            presence: next.presence !== undefined ? next.presence : prev.presence,
        }));
    }, []);

    const refreshSandboxStatus = React.useCallback(() => {
        fetchSandboxActiveStatus()
            .then((next) => applyNextSandboxStatus(next))
            .catch(() => {});
    }, [applyNextSandboxStatus]);

    useEffect(() => {
        let cancelled = false;
        let pollTimer: ReturnType<typeof setInterval> | null = null;
        const controller = new AbortController();

        fetchSandboxActiveStatus(controller.signal)
            .then((initial) => {
                if (cancelled) return;
                prevSandboxVerificationRef.current = initial.verification;
                setSandboxStatus(initial);
                if (initial.sandboxMode) {
                    setCoachOpen(true);
                    pollTimer = setInterval(() => {
                        if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                            return;
                        }
                        fetchSandboxActiveStatus()
                            .then((next) => {
                                if (!cancelled) applyNextSandboxStatus(next);
                            })
                            .catch(() => {});
                    }, 4_000);
                }
            })
            .catch(() => {});

        return () => {
            cancelled = true;
            controller.abort();
            if (pollTimer) clearInterval(pollTimer);
        };
    }, [applyNextSandboxStatus]);

    const sandboxActiveTrackRef = React.useRef<SandboxTrackId | undefined>(sandboxStatus.activeTrack);
    sandboxActiveTrackRef.current = sandboxStatus.activeTrack;
    const prevHeartbeatTrackRef = React.useRef<SandboxTrackId | undefined>(undefined);

    useEffect(() => {
        if (!sandboxStatus.sandboxMode) {
            prevHeartbeatTrackRef.current = undefined;
            return;
        }
        let cancelled = false;
        let leaveSent = false;
        const tabId = getOrCreateSandboxTabId();
        prevHeartbeatTrackRef.current = sandboxActiveTrackRef.current;

        const sendHeartbeat = () => {
            if (cancelled) return;
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                return;
            }
            leaveSent = false;
            void postSandboxPresenceHeartbeat(tabId, sandboxActiveTrackRef.current).then((snap) => {
                if (!cancelled && snap) {
                    setSandboxStatus((prev) => (prev.sandboxMode ? { ...prev, presence: snap } : prev));
                }
            });
        };

        const sendLeave = () => {
            if (leaveSent) return;
            leaveSent = true;
            void postSandboxPresenceHeartbeat(tabId, sandboxActiveTrackRef.current, true);
        };

        const onVisibilityChange = () => {
            if (typeof document !== "undefined" && document.visibilityState === "visible" && !cancelled) {
                sendHeartbeat();
            }
        };

        const onPageShow = (event: PageTransitionEvent) => {
            if (event.persisted && !cancelled) {
                sendHeartbeat();
            }
        };

        sendHeartbeat();
        const heartbeatTimer = setInterval(sendHeartbeat, 15_000);
        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", onVisibilityChange);
        }
        if (typeof window !== "undefined") {
            window.addEventListener("pagehide", sendLeave);
            window.addEventListener("pageshow", onPageShow);
        }

        return () => {
            cancelled = true;
            clearInterval(heartbeatTimer);
            if (typeof document !== "undefined") {
                document.removeEventListener("visibilitychange", onVisibilityChange);
            }
            if (typeof window !== "undefined") {
                window.removeEventListener("pagehide", sendLeave);
                window.removeEventListener("pageshow", onPageShow);
            }
            sendLeave();
        };
    }, [sandboxStatus.sandboxMode]);

    useEffect(() => {
        if (!sandboxStatus.sandboxMode) return;
        const nextTrack = sandboxStatus.activeTrack;
        const prevTrack = prevHeartbeatTrackRef.current;
        prevHeartbeatTrackRef.current = nextTrack;
        if (!nextTrack || !prevTrack || nextTrack === prevTrack) {
            return;
        }
        if (typeof document !== "undefined" && document.visibilityState === "hidden") {
            return;
        }
        let cancelled = false;
        const tabId = getOrCreateSandboxTabId();
        void postSandboxPresenceHeartbeat(tabId, nextTrack).then((snap) => {
            if (!cancelled && snap) {
                setSandboxStatus((prev) => (prev.sandboxMode ? { ...prev, presence: snap } : prev));
            }
        });
        return () => {
            cancelled = true;
        };
    }, [sandboxStatus.sandboxMode, sandboxStatus.activeTrack]);

    const isAcademySession = isDedicatedAcademySession(sandboxStatus);
    const presenceSnapshot = sandboxStatus.presence ?? null;
    const activePresenceBrowsers = presenceSnapshot?.activeBrowsers ?? 0;
    const activePresenceUsers = presenceSnapshot?.activeUsers ?? 0;
    const presenceParticipantList = React.useMemo(
        () => formatSandboxParticipantList(presenceSnapshot, coachUi.presenceMoreParticipants),
        [presenceSnapshot, coachUi],
    );
    const sandboxIndicatorTooltip = React.useMemo(() => {
        if (!isAcademySession && presenceSnapshot !== null && activePresenceBrowsers <= 1) {
            return `${coachUi.sandboxBannerNote} · ${coachUi.presenceSoloTooltip}`;
        }
        return coachUi.sandboxBannerNote;
    }, [isAcademySession, presenceSnapshot, activePresenceBrowsers, coachUi]);

    useEffect(() => {
        if (!authenticatedUsername) {
            setUpsStatus(null);
            return;
        }
        let cancelled = false;
        let timerId: ReturnType<typeof setTimeout> | null = null;
        let inFlightController: AbortController | null = null;
        let alertActive = false;

        const scheduleNext = () => {
            if (cancelled) return;
            if (timerId !== null) clearTimeout(timerId);
            timerId = setTimeout(() => {
                void pollOnce();
            }, alertActive ? 5_000 : 15_000);
        };

        const pollOnce = async () => {
            if (cancelled) return;
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                scheduleNext();
                return;
            }
            inFlightController?.abort();
            const controller = new AbortController();
            inFlightController = controller;
            const next = await fetchUpsStatusSafe({signal: controller.signal});
            if (cancelled || controller.signal.aborted) return;
            alertActive = isUpsAlertState(next);
            setUpsStatus(next);
            scheduleNext();
        };

        const onVisibilityChange = () => {
            if (typeof document !== "undefined" && document.visibilityState === "visible" && !cancelled) {
                if (timerId !== null) {
                    clearTimeout(timerId);
                    timerId = null;
                }
                void pollOnce();
            }
        };

        void pollOnce();
        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", onVisibilityChange);
        }

        return () => {
            cancelled = true;
            inFlightController?.abort();
            if (timerId !== null) clearTimeout(timerId);
            if (typeof document !== "undefined") {
                document.removeEventListener("visibilitychange", onVisibilityChange);
            }
        };
    }, [authenticatedUsername]);

    const handleLogout = async () => {
        invalidateDiscoveryMetadataCache();
        try {
            await fetch('/logout', {
                method: 'POST',
                credentials: 'include',
                headers: { 'X-Requested-With': 'XMLHttpRequest' },
            });
        } finally {
            window.location.assign('/login');
        }
    };

    const handleSettingsMenuOpen = (event: React.MouseEvent<HTMLButtonElement>) => {
        setSettingsAnchorEl(event.currentTarget);
    };

    const handleSettingsMenuClose = () => {
        setSettingsAnchorEl(null);
    };
    const [notificationsEnabled, setNotificationsEnabled] = useState<NotificationPermission>('default');

    useEffect(() => {
        console.log('[Navbar] Mounting');

        if ('Notification' in window) {
            setNotificationsEnabled(Notification.permission);
        }

        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js')
                .then((registration) => {
                    if (!registration) return;
                    console.log('[PWA] Service Worker registered:', registration.scope);
                })
                .catch((error) => {
                    console.error('[PWA] Service Worker registration failed:', error);
                });

            const handleServiceWorkerMessage = (event: MessageEvent) => {
                if (event.data?.type === 'VIEW_EVENTS') {
                    router.push(scopedHref('/event-log'));
                    return;
                }
                if (event.data?.type === 'VIEW_ALARM') {
                    const eventData = event.data.eventData;
                    if (eventData) {
                        dispatch(setEventPreview({ isOpen: true, eventData }));
                        dispatch(setSelectedRowId(eventData.id));
                        dispatch(setSelectedEvent(eventData));
                        dispatch(setEventData(eventData));
                    }
                    const eventId = event.data.eventId ?? eventData?.occupancyObsId;
                    const href = eventId
                        ? buildEventDetailsHref(eventId, event.data.nodeId)
                        : '/event-log';
                    router.push(scopedHref(href));
                }
            };

            navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
            return () => {
                navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
            };
        } else {
            console.warn('[PWA] Service Worker not supported');
        }
    }, [dispatch, router, scopedHref]);

    // fix where u can actually turn notifications off
    const handleNotifications = async () => {
        if (!('Notification' in window)) {
            alert(t('notificationsNotSupported'));
            return;
        }

        if (Notification.permission === 'granted') {
            return;
        }

        const permission = await Notification.requestPermission();
        setNotificationsEnabled(permission);

        if (permission === 'granted') {
            new Notification(t('notificationsEnabled'), {
                body: t('notificationsEnabledBody')
            });
        }
    }

    // Handle opening drawer
    const handleDrawerOpen = () => {
        setDrawerOpen(true);
    };

    // Handle closing drawer
    const handleDrawerClose = () => {
        setDrawerOpen(false);
    };

    useEffect(() => {
        const handleOpenDrawerEvent = () => {
            if (!isDesktop) {
                setDrawerOpen(true);
            }
        };
        window.addEventListener('oscar:open-nav-drawer', handleOpenDrawerEvent);
        return () => {
            window.removeEventListener('oscar:open-nav-drawer', handleOpenDrawerEvent);
        };
    }, [isDesktop]);

    const [volumeValue, setVolumeValue] = useState(savedVolume);

    useEffect(() => {
        setVolumeValue(savedVolume);
    }, [savedVolume]);

    const handleVolumeChange = (event: Event, newValue: number | number[]) => {
        const volume = newValue as number;
        setVolumeValue(volume);
        applyAlarmAudioVolume(volume);
        dispatch(setAlarmAudioVolume(volume));
    };

    // Menu items for drawer
    const menuItems = [
        {
            title: t('dashboard'),
            icon: <DashboardRoundedIcon/>,
            href: "/",
            testId: "nav-item-dashboard",
        },
        {
            title: t('events'),
            icon: <WarningRoundedIcon/>,
            href: "/event-log/",
            testId: "nav-item-events",
        },
        {
            title: t('stateOfHealth'),
            icon: <MonitorHeartRoundedIcon/>,
            href: "/health/",
            testId: "nav-item-health",
        },
        {
            title: t('map'),
            icon: <LocationOnRoundedIcon/>,
            href: "/map/",
            testId: "nav-item-map",
        },
        {
            title: t('national'),
            icon: <MediationIcon/>,
            href: "/national-view/",
            testId: "nav-item-national",
        },
        {
            title: t('reportGenerator'),
            icon: <InsertChart/>,
            href: "/report/",
            testId: "nav-item-report",
        },
        {
            title: t('alarmTransfer'),
            icon: <QrCodeScannerRoundedIcon/>,
            href: "/alarm-transfer/",
            testId: "nav-item-alarm-transfer",
        },
    ]

    // Settings items for drawer
    const settingsItems = [
        ...(currentSession?.isAdmin !== false
            ? [
                {
                    title: t('adminConsole'),
                    icon: <AdminPanelSettingsRoundedIcon/>,
                    href: "/admin/",
                    testId: "nav-item-admin",
                },
            ]
            : []),
        {
            title: t('usersAndAccess'),
            icon: <ManageAccountsRoundedIcon/>,
            href: "/users/",
            testId: "nav-item-users",
        },
        ...(currentSession?.isAdmin !== false
            ? [
                {
                    title: t('usbBackups'),
                    icon: <UsbRoundedIcon/>,
                    href: "/usb-backups/",
                    testId: "nav-item-usb-backups",
                },
                {
                    title: t('runtimeExtensions'),
                    icon: <ExtensionRoundedIcon/>,
                    href: "/extensions/",
                    testId: "nav-item-extensions",
                },
            ]
            : []),
        {
            title: t('servers'),
            icon: <CloudRoundedIcon/>,
            href: "/servers/",
            testId: "nav-item-servers",
        }
    ]

    // Drawer contents used for permanent and temporary variant
    const drawerContent = (
        <>
            <DrawerHeader>
                <IconButton
                    onClick={handleDrawerClose}
                    aria-label={t('closeDrawer')}
                    sx={{ minInlineSize: 44, minBlockSize: 44 }}
                >
                    {theme.direction === 'rtl'
                        ? <ChevronRightIcon aria-hidden="true"/>
                        : <ChevronLeftIcon aria-hidden="true"/>}
                </IconButton>
            </DrawerHeader>
            <Divider/>
            <List>
                {menuItems.map((item) => (
                    <Link href={scopedHref(item.href)} prefetch={false} passHref key={item.title} onClick={!isDesktop ? handleDrawerClose : null}>
                        <ListItem disablePadding sx={{display: 'block'}}>
                            <ListItemButton
                                data-testid={item.testId}
                                sx={{
                                    minHeight: 48,
                                    justifyContent: drawerOpen ? 'initial' : 'center',
                                    px: 2.5,
                                }}
                            >
                                <ListItemIcon
                                    sx={{
                                        minWidth: 0,
                                        mr: drawerOpen ? 2 : 'auto',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {item.icon}
                                </ListItemIcon>
                                <ListItemText primary={item.title} sx={{opacity: drawerOpen ? 1 : 0, display: drawerOpen ? 'block' : 'none'}}/>
                            </ListItemButton>
                        </ListItem>
                    </Link>
                ))}
            </List>
            <Divider/>
            <List>
                <ListItem
                    disablePadding
                    sx={{display: 'block'}}
                    secondaryAction={drawerOpen ? (
                        <Tooltip title={t('addPage')}>
                            <IconButton
                                edge="end"
                                size="small"
                                aria-label={t('addPage')}
                                data-testid="add-page-button"
                                onClick={() => setAddPageDialogOpen(true)}
                            >
                                <AddRoundedIcon fontSize="small"/>
                            </IconButton>
                        </Tooltip>
                    ) : undefined}
                >
                    <Link
                        href={scopedHref('/dashboards')}
                        prefetch={false}
                        passHref
                        onClick={!isDesktop ? handleDrawerClose : null}
                    >
                        <ListItemButton
                            data-testid="nav-item-custom-dashboards"
                            sx={{
                                minHeight: 48,
                                justifyContent: drawerOpen ? 'initial' : 'center',
                                px: 2.5,
                            }}
                        >
                            <ListItemIcon
                                sx={{
                                    minWidth: 0,
                                    mr: drawerOpen ? 2 : 'auto',
                                    justifyContent: 'center',
                                }}
                            >
                                <DashboardCustomizeRoundedIcon/>
                            </ListItemIcon>
                            <ListItemText
                                primary={t('customDashboards')}
                                sx={{opacity: drawerOpen ? 1 : 0, display: drawerOpen ? 'block' : 'none'}}
                            />
                        </ListItemButton>
                    </Link>
                </ListItem>
                {navPages.map((page) => (
                    <Link
                        href={scopedHref(`/dashboards/?id=${encodeURIComponent(page.id)}`)}
                        prefetch={false}
                        passHref
                        key={page.id}
                        onClick={!isDesktop ? handleDrawerClose : null}
                    >
                        <ListItem disablePadding sx={{display: 'block'}}>
                            <ListItemButton
                                data-testid={`nav-custom-page-${page.id}`}
                                sx={{
                                    minHeight: 40,
                                    justifyContent: drawerOpen ? 'initial' : 'center',
                                    pl: drawerOpen ? 4 : 2.5,
                                    pr: 2.5,
                                }}
                            >
                                <ListItemIcon
                                    sx={{
                                        minWidth: 0,
                                        mr: drawerOpen ? 1.5 : 'auto',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {getPageIcon(page.icon)}
                                </ListItemIcon>
                                <ListItemText
                                    primary={page.title}
                                    sx={{opacity: drawerOpen ? 1 : 0, display: drawerOpen ? 'block' : 'none'}}
                                    slotProps={{
                                        primary: {noWrap: true, variant: 'body2'}
                                    }}
                                />
                            </ListItemButton>
                        </ListItem>
                    </Link>
                ))}
            </List>
            <Divider/>
            <List>
                {settingsItems.map((item) => (
                    <Link href={scopedHref(item.href)} prefetch={false} passHref key={item.title} onClick={!isDesktop ? handleDrawerClose : null}>
                        <ListItem disablePadding sx={{display: 'block'}}>
                            <ListItemButton
                                data-testid={item.testId}
                                sx={{
                                    minHeight: 48,
                                    justifyContent: drawerOpen ? 'initial' : 'center',
                                    px: 2.5,
                                }}
                            >
                                <ListItemIcon
                                    sx={{
                                        minWidth: 0,
                                        mr: drawerOpen ? 2 : 'auto',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {item.icon}
                                </ListItemIcon>
                                <ListItemText primary={item.title} sx={{opacity: drawerOpen ? 1 : 0, display: drawerOpen ? 'block' : 'none'}}/>
                            </ListItemButton>
                        </ListItem>
                    </Link>
                ))}
            </List>
            <Divider/>
        </>
    )

    const settingsMenuHorizontal = theme.direction === 'rtl' ? 'left' : 'right';

    const mobileDrawerFooter = (
        <Box
            data-testid="mobile-drawer-footer"
            sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}
        >
            {scopedViewDropdown.mode === "badge" && activeViewKey && (
                <Chip
                    label={t('operationalViewValue', {view: activeViewKey})}
                    color="primary"
                    variant="outlined"
                    size="small"
                    data-testid="drawer-scoped-view-badge"
                    sx={{ alignSelf: 'flex-start', maxInlineSize: '100%' }}
                />
            )}
            {scopedViewDropdown.mode === "dropdown" && (
                <FormControl size="small" fullWidth>
                    <InputLabel id={drawerScopedViewLabelId}>{t('scopedViewMenuLabel')}</InputLabel>
                    <Select
                        labelId={drawerScopedViewLabelId}
                        label={t('scopedViewMenuLabel')}
                        value={scopedSelectValue}
                        displayEmpty={scopedSelectValue === "" && Boolean(activeViewKey)}
                        renderValue={
                            scopedSelectValue === "" && activeViewKey
                                ? () => activeViewKey
                                : undefined
                        }
                        onOpen={() => {
                            void dataSourceCtx?.refreshOperationalViews?.();
                        }}
                        onChange={(event) => {
                            handleScopedViewChange(event);
                            handleDrawerClose();
                        }}
                        data-testid="drawer-scoped-view-select"
                        sx={{ minBlockSize: 44 }}
                    >
                        {scopedViewDropdown.includeAllLanes && (
                            <MenuItem value={ALL_LANES_SELECT_VALUE} sx={{ minBlockSize: 44 }}>
                                {totalCatalogLaneCount > 0
                                    ? t('scopedViewAllLanesCount', {count: totalCatalogLaneCount})
                                    : t('scopedViewAllLanes')}
                            </MenuItem>
                        )}
                        {scopedViewDropdown.options.map((option) => (
                            <MenuItem key={option.key} value={option.key} sx={{ minBlockSize: 44 }}>
                                {typeof option.laneCount === "number"
                                    ? t('scopedViewOptionWithCount', {view: option.key, count: option.laneCount})
                                    : option.key}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
            )}
            {sandboxStatus.sandboxMode && (
                <Button
                    size="small"
                    fullWidth
                    variant={coachOpen ? "contained" : "outlined"}
                    color="warning"
                    startIcon={<SchoolRoundedIcon fontSize="small" aria-hidden="true" />}
                    onClick={() => {
                        handleDrawerClose();
                        setCoachOpen((prev) => !prev);
                    }}
                    data-testid="drawer-training-coach-toggle"
                    sx={{ justifyContent: 'flex-start', textTransform: 'none', fontWeight: 700, minBlockSize: 44 }}
                >
                    {coachUi.coachButtonLabel}
                </Button>
            )}
            {!sandboxStatus.sandboxMode && (
                <Button
                    size="small"
                    fullWidth
                    color={coachOpen ? "primary" : "inherit"}
                    variant={coachOpen ? "contained" : "outlined"}
                    startIcon={<SchoolRoundedIcon fontSize="small" aria-hidden="true" />}
                    aria-pressed={coachOpen}
                    onClick={() => {
                        handleDrawerClose();
                        setCoachOpen((prev) => !prev);
                    }}
                    data-testid="drawer-walkthrough-button"
                    sx={{ justifyContent: 'flex-start', textTransform: 'none', fontWeight: 600, minBlockSize: 44 }}
                >
                    {coachUi.walkthroughButtonLabel}
                </Button>
            )}
            <Box>
                <Typography
                    variant="caption"
                    sx={{
                        color: "text.secondary",
                        display: 'block',
                        mb: 0.5
                    }}>
                    {t('languageSelector')}
                </Typography>
                <LanguageSelector
                    variant="full"
                    testId="drawer-language-selector"
                    fullWidth
                    onLanguageSelected={handleDrawerClose}
                />
            </Box>
            {authenticatedUsername && (
                <Button
                    component={Link}
                    prefetch={false}
                    href={scopedHref('/users')}
                    onClick={handleDrawerClose}
                    color="inherit"
                    variant="outlined"
                    size="small"
                    fullWidth
                    startIcon={<ManageAccountsRoundedIcon fontSize="small" aria-hidden="true" />}
                    data-testid="drawer-user-account-btn"
                    sx={{ justifyContent: 'flex-start', textTransform: 'none', minBlockSize: 44 }}
                >
                    <Typography variant="body2" noWrap sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t('signedInAs', {username: currentSession?.displayName || authenticatedUsername})}
                    </Typography>
                </Button>
            )}
            <Button
                color="inherit"
                variant="outlined"
                size="small"
                fullWidth
                startIcon={<LogoutRoundedIcon fontSize="small" aria-hidden="true" />}
                onClick={() => {
                    handleDrawerClose();
                    void handleLogout();
                }}
                data-testid="drawer-logout-btn"
                sx={{ justifyContent: 'flex-start', minBlockSize: 44 }}
            >
                {t('logOut')}
            </Button>
        </Box>
    );

    return (
        <Box sx={{display: 'flex', minInlineSize: 0, maxInlineSize: '100%'}}>
            <CssBaseline/>
            <AppBar
                position="fixed"
                open={drawerOpen}
                elevation={0}
                sx={{
                    backgroundColor: "background.default",
                    color: "text.primary",
                    borderBottom: sandboxStatus.sandboxMode ? "2px solid #f59e0b" : "solid",
                    borderColor: sandboxStatus.sandboxMode ? "#f59e0b" : "action.selected",
                    displayPrint: "none",
                }}
                isDesktop={isDesktop}
            >
                <Toolbar sx={{ px: { xs: 1, sm: 2 }, minBlockSize: { xs: 56, sm: 64 } }}>
                    <IconButton
                        color="inherit"
                        aria-label={t('openDrawer')}
                        data-testid="navbar-drawer-toggle"
                        onClick={handleDrawerOpen}
                        sx={{
                            marginInlineEnd: sandboxStatus.sandboxMode
                                ? { xs: 0.5, sm: 1, lg: 1.5 }
                                : { xs: 0.5, sm: 2, md: 4 },
                            minInlineSize: 44,
                            minBlockSize: 44,
                            flexShrink: 0,
                            ...(drawerOpen && {display: 'none'}),
                        }}
                    >
                        <MenuIcon aria-hidden="true"/>
                    </IconButton>
                    <Stack
                        direction="row"
                        sx={{
                            alignItems: "center",
                            justifyContent: "space-between",
                            flex: '1 1 0%',
                            minInlineSize: 0,
                            gap: sandboxStatus.sandboxMode ? { xs: 0.5, sm: 0.75 } : { xs: 0.5, sm: 1 }
                        }}>
                        <Stack
                            direction="row"
                            spacing={sandboxStatus.sandboxMode ? { xs: 0.5, sm: 0.75 } : { xs: 0.5, sm: 1 }}
                            sx={{
                                alignItems: "center",
                                minInlineSize: 0,
                                flexShrink: 1
                            }}>
                            <Typography variant="h6" noWrap component="div" data-testid="navbar-app-title" sx={{flexShrink: 0}}>
                                {t('appTitle')}
                            </Typography>
                            {sandboxStatus.sandboxMode && (
                                <Tooltip title={sandboxIndicatorTooltip} arrow>
                                    <Chip
                                        size="small"
                                        color="warning"
                                        label={
                                            typeof sandboxStatus.remainingSeconds === "number"
                                                ? `${coachUi.sandboxBadge} · ${coachUi.ttlRemainingLabel(Math.max(1, Math.ceil(sandboxStatus.remainingSeconds / 60)))}`
                                                : coachUi.sandboxBadge
                                        }
                                        data-testid="navbar-sandbox-indicator"
                                        sx={{
                                            fontWeight: 800,
                                            flexShrink: 0,
                                            display: { xs: 'none', sm: 'inline-flex' },
                                            fontSize: { sm: '0.7rem', xl: '0.75rem' },
                                            "& .MuiChip-label": { px: { sm: 0.85, xl: 1.1 } },
                                        }}
                                    />
                                </Tooltip>
                            )}
                            {sandboxStatus.sandboxMode && !isAcademySession && activePresenceBrowsers >= 2 && (
                                <Tooltip
                                    title={coachUi.presenceSharedTooltip(presenceParticipantList)}
                                    arrow
                                >
                                    <Chip
                                        size="small"
                                        color="warning"
                                        variant="outlined"
                                        icon={<GroupRoundedIcon fontSize="small" />}
                                        label={
                                            activePresenceUsers >= 2
                                                ? coachUi.presenceBadgeBrowsersAndUsers(
                                                      activePresenceBrowsers,
                                                      activePresenceUsers,
                                                  )
                                                : coachUi.presenceBadgeBrowsersOnly(activePresenceBrowsers)
                                        }
                                        data-testid="navbar-sandbox-presence-badge"
                                        sx={{
                                            fontWeight: 700,
                                            flexShrink: 0,
                                            display: { xs: 'none', md: 'inline-flex' },
                                            fontSize: { md: '0.7rem', xl: '0.75rem' },
                                            "& .MuiChip-label": { px: { md: 0.75, xl: 1 } },
                                        }}
                                    />
                                </Tooltip>
                            )}
                            {sandboxStatus.sandboxMode && isAcademySession && (
                                <Tooltip
                                    title={coachUi.academyBadgeTooltip(
                                        sandboxStatus.academyOwner,
                                        sandboxStatus.idleTtlMinutes,
                                    )}
                                    arrow
                                >
                                    <Chip
                                        size="small"
                                        color="success"
                                        icon={<VerifiedUserRoundedIcon fontSize="small" />}
                                        label={
                                            activePresenceBrowsers >= 2
                                                ? `${coachUi.academyPersonalBadge} · ${coachUi.academyTabsCount(activePresenceBrowsers)}`
                                                : coachUi.academyPersonalBadge
                                        }
                                        data-testid="navbar-academy-session-badge"
                                        sx={{
                                            fontWeight: 800,
                                            flexShrink: 0,
                                            display: { xs: 'none', sm: 'inline-flex' },
                                            fontSize: { sm: '0.7rem', xl: '0.75rem' },
                                            "& .MuiChip-label": { px: { sm: 0.8, xl: 1.1 } },
                                        }}
                                    />
                                </Tooltip>
                            )}
                            {sandboxStatus.sandboxMode && (
                                <Button
                                    size="small"
                                    variant={coachOpen ? "contained" : "outlined"}
                                    color="warning"
                                    startIcon={<SchoolRoundedIcon fontSize="small" aria-hidden="true" />}
                                    onClick={() => setCoachOpen((prev) => !prev)}
                                    data-testid="navbar-training-coach-toggle"
                                    sx={{
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        flexShrink: 0,
                                        display: { xs: 'none', sm: 'inline-flex' },
                                        px: { sm: 0.9, xl: 1.25 },
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {coachUi.coachButtonLabel}
                                </Button>
                            )}
                        </Stack>
                        <Box
                            ref={setHeaderSlot}
                            data-testid="page-header-slot"
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                flex: '1 1 0%',
                                minInlineSize: 0,
                                overflow: 'hidden',
                            }}
                        />
                        {scopedViewDropdown.mode === "badge" && activeViewKey && (
                            <Chip
                                label={t('operationalViewValue', {view: activeViewKey})}
                                color="primary"
                                variant="outlined"
                                size="small"
                                data-testid="navbar-scoped-view-badge"
                                sx={{flexShrink: 0, display: { xs: 'none', sm: 'inline-flex' }}}
                            />
                        )}
                        {scopedViewDropdown.mode === "dropdown" && (
                            <FormControl
                                size="small"
                                sx={{
                                    display: { xs: 'none', md: 'inline-flex' },
                                    flexShrink: 0,
                                    minInlineSize: sandboxStatus.sandboxMode
                                        ? {md: 132, lg: 148, xl: 176}
                                        : {md: 168, lg: 184},
                                    maxInlineSize: sandboxStatus.sandboxMode
                                        ? {md: 164, lg: 196, xl: 240}
                                        : {md: 220, lg: 260},
                                }}
                            >
                                <InputLabel id={scopedViewLabelId}>{t('scopedViewMenuLabel')}</InputLabel>
                                <Select
                                    labelId={scopedViewLabelId}
                                    label={t('scopedViewMenuLabel')}
                                    value={scopedSelectValue}
                                    displayEmpty={scopedSelectValue === "" && Boolean(activeViewKey)}
                                    renderValue={
                                        scopedSelectValue === "" && activeViewKey
                                            ? () => activeViewKey
                                            : undefined
                                    }
                                    onOpen={() => {
                                        void dataSourceCtx?.refreshOperationalViews?.();
                                    }}
                                    onChange={handleScopedViewChange}
                                    data-testid="navbar-scoped-view-select"
                                    sx={{
                                        minBlockSize: "32px",
                                        "@media (pointer: coarse)": {minBlockSize: "44px"},
                                    }}
                                >
                                    {scopedViewDropdown.includeAllLanes && (
                                        <MenuItem value={ALL_LANES_SELECT_VALUE} data-testid="navbar-scoped-view-option-all">
                                            {totalCatalogLaneCount > 0
                                                ? t('scopedViewAllLanesCount', {count: totalCatalogLaneCount})
                                                : t('scopedViewAllLanes')}
                                        </MenuItem>
                                    )}
                                    {scopedViewDropdown.options.map((option) => (
                                        <MenuItem
                                            key={option.key}
                                            value={option.key}
                                            data-testid={`navbar-scoped-view-option-${option.key}`}
                                        >
                                            {typeof option.laneCount === "number"
                                                ? t('scopedViewOptionWithCount', {view: option.key, count: option.laneCount})
                                                : option.key}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        )}
                        <Stack
                            direction="row"
                            spacing={sandboxStatus.sandboxMode ? { xs: 0.25, sm: 0.5 } : { xs: 0.25, sm: 1 }}
                            sx={{
                                alignItems: "center",
                                flexShrink: 0
                            }}>
                            {authenticatedUsername && (
                                <Button
                                    component={Link}
                                    prefetch={false}
                                    href={scopedHref('/users')}
                                    color="inherit"
                                    size="small"
                                    startIcon={<ManageAccountsRoundedIcon fontSize="small" aria-hidden="true" />}
                                    data-testid="navbar-user-account-btn"
                                    sx={{
                                        display: { xs: 'none', sm: 'inline-flex' },
                                        textTransform: 'none',
                                        maxInlineSize: sandboxStatus.sandboxMode
                                            ? { sm: 120, md: 148, lg: 168, xl: 240 }
                                            : { sm: 160, md: 220, lg: 260 },
                                    }}
                                >
                                    <Typography variant="body2" noWrap sx={{overflow: 'hidden', textOverflow: 'ellipsis'}}>
                                        {t('signedInAs', {username: currentSession?.displayName || authenticatedUsername})}
                                    </Typography>
                                </Button>
                            )}
                            {currentSession?.isReadOnly && (
                                <Chip
                                    label={t('roleViewerBadge')}
                                    size="small"
                                    color="default"
                                    variant="outlined"
                                    sx={{display: {xs: 'none', md: 'inline-flex'}}}
                                />
                            )}
                            <Button
                                color="inherit"
                                size="small"
                                onClick={handleLogout}
                                sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
                            >
                                {t('logOut')}
                            </Button>
                            <LanguageSelector />
                            {!sandboxStatus.sandboxMode && (
                                <Tooltip title={coachUi.walkthroughButtonHint} arrow placement="top">
                                    <Button
                                        color={coachOpen ? "primary" : "inherit"}
                                        variant={coachOpen ? "contained" : "outlined"}
                                        size="small"
                                        startIcon={<SchoolRoundedIcon fontSize="small" aria-hidden="true" />}
                                        aria-pressed={coachOpen}
                                        aria-label={coachUi.walkthroughButtonLabel}
                                        data-testid="navbar-walkthrough-button"
                                        onClick={() => setCoachOpen((prev) => !prev)}
                                        sx={{
                                            display: { xs: 'none', sm: 'inline-flex' },
                                            textTransform: "none",
                                            fontWeight: 600,
                                            flexShrink: 0,
                                            minBlockSize: "34px",
                                            "@media (pointer: coarse)": { minBlockSize: "44px" },
                                            px: { xs: 1, lg: 1.25 },
                                            "& .MuiButton-startIcon": {
                                                marginInlineEnd: { xs: 0, lg: 0.75 },
                                                marginInlineStart: 0,
                                            },
                                        }}
                                    >
                                        <Box component="span" sx={{ display: { xs: "none", lg: "inline" } }}>
                                            {coachUi.walkthroughButtonLabel}
                                        </Box>
                                    </Button>
                                </Tooltip>
                            )}
                            <Tooltip title={t('operatorHelp')} arrow placement="top">
                                <IconButton
                                    color="inherit"
                                    aria-label={t('operatorHelp')}
                                    data-testid="navbar-help-button"
                                    onClick={() => {
                                        setHelpInitialTab(0);
                                        setHelpDialogOpen(true);
                                    }}
                                    sx={{ minInlineSize: 44, minBlockSize: 44 }}
                                >
                                    <Badge
                                        color="info"
                                        variant="dot"
                                        invisible={!whatsNewUnread}
                                        data-testid="navbar-help-whats-new-badge"
                                    >
                                        <HelpOutlineRoundedIcon aria-hidden="true" />
                                    </Badge>
                                </IconButton>
                            </Tooltip>
                            <Tooltip title={t('settings')} arrow placement="top">
                                <IconButton
                                    id="settings-button"
                                    color="inherit"
                                    aria-label={t('openSettings')}
                                    data-testid="navbar-settings-button"
                                    onClick={handleSettingsMenuOpen}
                                    sx={{ minInlineSize: 44, minBlockSize: 44 }}
                                >
                                    <Badge
                                        color="warning"
                                        badgeContent={(visualUnreadAlert || continuousAlarmAudio) ? unreadAlarmCount : 0}
                                        invisible={!(visualUnreadAlert || continuousAlarmAudio) || unreadAlarmCount <= 0}
                                        max={99}
                                    >
                                        <SettingsIcon aria-hidden="true" />
                                    </Badge>
                                </IconButton>
                            </Tooltip>
                        </Stack>
                    </Stack>
                </Toolbar>
            </AppBar>
            <HelpDialog
                open={helpDialogOpen}
                initialTab={helpInitialTab}
                whatsNewUnread={whatsNewUnread}
                onWhatsNewViewed={() => setWhatsNewUnread(false)}
                onClose={() => setHelpDialogOpen(false)}
                isAdmin={currentSession?.isAdmin !== false}
                onOpenGuidedWalkthrough={() => {
                    setHelpDialogOpen(false);
                    setCoachOpen(true);
                }}
                activePathname={pathname ?? undefined}
                nodes={configuredNodes}
                stateSummary={{
                    configuredNodeCount: configuredNodes.length,
                    activeViewKey: activeViewKey ?? null,
                    viewError: viewError ?? null,
                    unreadAlarmCount,
                    authenticatedUserPresent: Boolean(authenticatedUsername),
                }}
            />
            <Menu
                id="settings-menu"
                anchorEl={settingsAnchorEl}
                open={settingsMenuOpen}
                onClose={handleSettingsMenuClose}
                anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: settingsMenuHorizontal,
                }}
                transformOrigin={{
                    vertical: 'top',
                    horizontal: settingsMenuHorizontal,
                }}
                slotProps={{
                    paper: {
                        sx: { inlineSize: 320, maxInlineSize: 'calc(100dvw - 16px)' },
                    },
                    list: {
                        'aria-labelledby': 'settings-button',
                    },
                }}
            >
                <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
                    <Typography variant="h6">{ t('settings') }</Typography>
                </Box>
                <Box sx={{ p: 2 }}>
                    <Typography variant="subtitle2" gutterBottom>
                        { t('notificationPreferences') }
                    </Typography>
                    <Stack direction="column" spacing={1.5} sx={{ mt: 1.5}}>
                        <FormControlLabel
                            control={
                                <Switch
                                    checked={notificationsEnabled === 'granted'}
                                    onChange={handleNotifications}
                                    size="small"
                                    disabled={notificationsEnabled === 'granted'}
                                />
                            }
                            label={
                                <Box sx={{marginInlineStart: 2}}>
                                    <Typography variant="body2" sx={{
                                        fontWeight: 500
                                    }}>
                                        {t('browserNotificationPermission')}
                                    </Typography>
                                </Box>
                            }
                        />
                        <FormControlLabel
                            sx={{alignItems: 'flex-start', m: 0}}
                            control={
                                <Switch
                                    checked={alarmBannerEnabled}
                                    onChange={(_event, checked) => dispatch(setAlarmBannerEnabled(checked))}
                                    size="small"
                                    data-testid="toggle-alarm-banner"
                                    slotProps={{
                                        input: {'aria-label': t('alarmBannerSetting')}
                                    }}
                                />
                            }
                            label={
                                <Box sx={{marginInlineStart: 1.5}}>
                                    <Typography variant="body2" sx={{
                                        fontWeight: 500
                                    }}>
                                        {t('alarmBannerSetting')}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            display: 'block',
                                            whiteSpace: 'normal',
                                            lineHeight: 1.3
                                        }}>
                                        {t('alarmBannerSettingHint')}
                                    </Typography>
                                </Box>
                            }
                        />
                        <FormControlLabel
                            sx={{alignItems: 'flex-start', m: 0}}
                            control={
                                <Switch
                                    checked={visualUnreadAlert}
                                    onChange={(_event, checked) => dispatch(setVisualUnreadAlert(checked))}
                                    size="small"
                                    data-testid="toggle-visual-unread-alert"
                                    slotProps={{
                                        input: {'aria-label': t('visualUnreadAlert')}
                                    }}
                                />
                            }
                            label={
                                <Box sx={{marginInlineStart: 1.5}}>
                                    <Typography variant="body2" sx={{
                                        fontWeight: 500
                                    }}>
                                        {t('visualUnreadAlert')}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            display: 'block',
                                            whiteSpace: 'normal',
                                            lineHeight: 1.3
                                        }}>
                                        {t('visualUnreadAlertHint')}
                                    </Typography>
                                </Box>
                            }
                        />
                        <FormControlLabel
                            sx={{alignItems: 'flex-start', m: 0}}
                            control={
                                <Switch
                                    checked={continuousAlarmAudio}
                                    onChange={(_event, checked) => dispatch(setContinuousAlarmAudio(checked))}
                                    size="small"
                                    data-testid="toggle-continuous-alarm-audio"
                                    slotProps={{
                                        input: {'aria-label': t('continuousAlarmAudio')}
                                    }}
                                />
                            }
                            label={
                                <Box sx={{marginInlineStart: 1.5}}>
                                    <Typography variant="body2" sx={{
                                        fontWeight: 500
                                    }}>
                                        {t('continuousAlarmAudio')}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            display: 'block',
                                            whiteSpace: 'normal',
                                            lineHeight: 1.3
                                        }}>
                                        {t('continuousAlarmAudioHint')}
                                    </Typography>
                                </Box>
                            }
                        />
                    </Stack>
                </Box>
                <Divider />
                <Box sx={{ p: 2 }}>
                    <Typography variant="subtitle2" gutterBottom>
                        {t('alarmVolume')}
                    </Typography>
                    <Stack spacing={2} direction="row" sx={{ alignItems: 'center', mt: 1.5 }}>
                        <VolumeDown fontSize="small" color="action" aria-hidden="true"/>
                        <Slider
                            aria-label={t('alarmVolume')}
                            value={volumeValue}
                            onChange={handleVolumeChange}
                            valueLabelDisplay="auto"
                            min={0}
                            max={100}
                            size="small"
                        />
                        <VolumeUp fontSize="small" aria-hidden="true"/>
                    </Stack>
                </Box>
                <Divider />
                <Box sx={{ p: 2 }} onClick={(event) => event.stopPropagation()}>
                    <Typography variant="subtitle2" gutterBottom>
                        {t('languageSelector')}
                    </Typography>
                    <LanguageSelector
                        variant="full"
                        testId="settings-language-selector"
                        fullWidth
                    />
                </Box>
            </Menu>
            {isDesktop ? (
                /* Render permanent variant for DESKTOP */
                <Drawer variant="permanent" open={drawerOpen} sx={{ displayPrint: 'none' }}>
                    {drawerContent}
                </Drawer>
            ) : (
                /* Render temporary variant for MOBILE and TABLET */
                <MuiDrawer variant="temporary" open={drawerOpen} onClose={handleDrawerClose}
                    sx={{
                        displayPrint: 'none',
                        '& .MuiDrawer-paper': {
                            width: drawerWidthMobile,
                            maxInlineSize: 'calc(100dvw - 48px)',
                        },
                    }}
                >
                    {drawerContent}
                    {mobileDrawerFooter}
                </MuiDrawer>
            )}

            <Box sx={{display: "none"}}>
                <AlarmAudio/>
                <GlobalAlarmStreamMonitor pathname={pathname ?? undefined}/>
            </Box>
            <AddPageDialog open={addPageDialogOpen} onClose={() => setAddPageDialogOpen(false)}/>
            <HeaderSlotProvider node={headerSlot}>
            <Box
                component="main"
                sx={(theme) => ({
                    height: '100%',
                    flex: '1 1 0%',
                    minInlineSize: 0,
                    overflowX: 'clip',
                    '@media print': {
                        overflow: 'visible',
                        height: 'auto',
                    },
                    transition: theme.transitions.create(['margin'], {
                        easing: theme.transitions.easing.sharp,
                        duration: theme.transitions.duration.standard,
                    }),
                })}
            >
                <DrawerHeader sx={{ displayPrint: 'none' }}/>
                <Box sx={{ p: 2, minInlineSize: 0, boxSizing: 'border-box', '@media print': { p: 0 } }}>
                    <GlobalActiveAlarmBanner onNavigate={(href) => router.push(href)}/>
                    <UpsGlobalAlertBanner status={upsStatus}/>
                    {viewError && (
                        <Alert severity="error" sx={{mb: 2}}>
                            {viewError === "invalid"
                                ? t('operationalViewInvalid')
                                : viewError === "unauthorized"
                                    ? t('operationalViewUnauthorized', {view: activeViewKey ?? ''})
                                    : t('operationalViewEmpty', {view: activeViewKey ?? ''})}
                        </Alert>
                    )}
                    {sandboxStatus.sandboxMode && splitAdminOpen ? (
                        <div className="oscar-sandbox-admin-split-shell" data-testid="sandbox-split-admin-shell">
                            <Box
                                sx={{
                                    px: 2,
                                    py: 1,
                                    bgcolor: "#0f172a",
                                    color: "#f8fafc",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: 1,
                                    minInlineSize: 0,
                                }}
                            >
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    sx={{
                                        alignItems: "center",
                                        minInlineSize: 0
                                    }}>
                                    <SplitscreenRoundedIcon fontSize="small" sx={{color: "#fbbf24"}} />
                                    <Typography variant="body2" noWrap sx={{
                                        fontWeight: 700
                                    }}>
                                        {t('adminConsole')} (<code>/admin/</code>) — {coachUi.sandboxBadge}
                                    </Typography>
                                </Stack>
                                <Button
                                    size="small"
                                    variant="outlined"
                                    color="inherit"
                                    onClick={() => {
                                        setSplitAdminOpen(false);
                                        dispatchSandboxRefreshEvents({
                                            lanes: true,
                                            telemetry: true,
                                            events: true,
                                        });
                                        refreshSandboxStatus();
                                    }}
                                    data-testid="sandbox-close-split-admin-btn"
                                    sx={{textTransform: 'none', flexShrink: 0}}
                                >
                                    {coachUi.closeSplitAdminLabel}
                                </Button>
                            </Box>
                            <Box
                                sx={{
                                    flex: 1,
                                    minBlockSize: 0,
                                    overflowY: 'auto',
                                    p: 2,
                                    bgcolor: 'background.default',
                                }}
                                data-testid="sandbox-admin-native-container"
                            >
                                <AdminWorkspace
                                    embeddedInSandbox
                                    onDataChanged={() => {
                                        dispatchSandboxRefreshEvents({
                                            lanes: true,
                                            telemetry: true,
                                            events: true,
                                        });
                                        refreshSandboxStatus();
                                    }}
                                />
                            </Box>
                        </div>
                    ) : (
                        children
                    )}
                </Box>
            </Box>
            </HeaderSlotProvider>
            {coachOpen && (
                <TrainingCoachDock
                    status={sandboxStatus}
                    activePathname={pathname ?? "/"}
                    onStatusUpdated={applyNextSandboxStatus}
                    onRefreshRequested={refreshSandboxStatus}
                    onNavigateRoute={(route) => router.push(scopedHref(route))}
                    splitAdminOpen={splitAdminOpen}
                    onToggleSplitAdmin={setSplitAdminOpen}
                    onMinimize={() => setCoachOpen(false)}
                    onAcademyRedirect={onAcademyRedirect}
                />
            )}
        </Box>
    );
}
