"use client";

import * as React from 'react';
import {useEffect, useState} from 'react';
import {SelectChangeEvent} from '@mui/material';
import {useDispatch, useSelector} from 'react-redux';
import {usePathname, useRouter} from 'next/navigation';
import {useBreakpoint} from '@/app/providers';
import {useLanguage} from '@/app/contexts/LanguageContext';
import {DataSourceContext, ensureTrailingSlashRoute} from '@/app/contexts/DataSourceContext';
import {applyAlarmAudioVolume} from '@/app/_components/AlarmAudio';
import {
    selectAlarmAudioVolume,
    selectAlarmBannerEnabled,
    selectContinuousAlarmAudio,
    selectVisualUnreadAlert,
    setAlarmAudioVolume,
    setAlarmBannerEnabled,
    setContinuousAlarmAudio,
    setVisualUnreadAlert,
} from '@/lib/state/OSCARClientSlice';
import {setEventPreview, setSelectedRowId} from '@/lib/state/EventPreviewSlice';
import {selectDashboardUnreadAlarmCount, setSelectedEvent} from '@/lib/state/EventDataSlice';
import {setEventData} from '@/lib/state/EventDetailsSlice';
import {buildLayoutScopeKey, selectNavPages, setActiveLayoutScope} from '@/lib/state/PageLayoutSlice';
import {RootState} from '@/lib/state/Store';
import {buildEventDetailsHref} from '@/lib/data/oscar/EventLookup';
import {
    ALL_LANES_SELECT_VALUE,
    resolveRouteForViewSwitch,
    resolveScopedViewDropdownState,
} from '@/lib/data/oscar/OperationalView';
import {
    OSCAR_OPEN_WHATS_NEW_EVENT,
    shouldShowWhatsNewBadge,
} from '@/lib/data/oscar/WhatsNewCatalog';
import {TRAINING_COACH_UI} from '@/lib/data/oscar/training/coachUi';
import {
    isTrainingPackLoaded,
    loadTrainingPack,
    subscribeLocaleLoader,
} from '@/lib/i18n/localeLoader';
import {
    dispatchSandboxRefreshEvents,
    fetchSandboxActiveStatus,
    formatSandboxParticipantList,
    getOrCreateSandboxTabId,
    isDedicatedAcademySession,
    OSCAR_SANDBOX_TELEMETRY_EVENT,
    postSandboxPresenceHeartbeat,
    SandboxActiveStatus,
    SandboxTrackId,
    SandboxVerificationSnapshot,
} from '@/lib/data/oscar/TrainingSandboxApi';
import {dispatchTrainingInteraction} from '@/lib/data/oscar/training/interactions';
import {invalidateDiscoveryMetadataCache} from '@/lib/data/oscar/DiscoveryMetadataCache';
import {
    fetchUpsStatusSafe,
    isUpsAlertState,
    OSCAR_UPS_STATUS_REFRESH_EVENT,
    type UpsPowerStatus,
} from '@/lib/data/oscar/UpsStatusApi';
import type {TrainingCoachDockProps} from '@/app/_components/sandbox/TrainingCoachDock';

let cachedTrainingCoachDock: React.ComponentType<TrainingCoachDockProps> | null = null;
let trainingCoachDockLoadPromise: Promise<React.ComponentType<TrainingCoachDockProps>> | null = null;

function loadTrainingCoachDock(locale: string): Promise<React.ComponentType<TrainingCoachDockProps>> {
    const packPromise = loadTrainingPack(locale).catch((): undefined => undefined);
    if (cachedTrainingCoachDock) {
        return packPromise.then(() => cachedTrainingCoachDock!);
    }
    if (!trainingCoachDockLoadPromise) {
        trainingCoachDockLoadPromise = import('@/app/_components/sandbox/TrainingCoachDock')
            .then((mod) => {
                cachedTrainingCoachDock = mod.default;
                return mod.default;
            })
            .catch((err) => {
                trainingCoachDockLoadPromise = null;
                throw err;
            });
    }
    return Promise.all([trainingCoachDockLoadPromise, packPromise]).then(([comp]) => comp);
}

export function useNavbarShellServices() {
    const {isDesktop} = useBreakpoint();
    const {t, language} = useLanguage();
    const [, setTrainingPackTick] = useState(0);
    useEffect(() => subscribeLocaleLoader(() => setTrainingPackTick((n) => n + 1)), []);
    const coachUi = TRAINING_COACH_UI[language] ?? TRAINING_COACH_UI.en;
    const dispatch = useDispatch();
    const router = useRouter();
    const pathname = usePathname();

    const [settingsAnchorEl, setSettingsAnchorEl] = useState<null | HTMLElement>(null);
    const settingsMenuOpen = Boolean(settingsAnchorEl);
    const [helpDialogOpen, setHelpDialogOpen] = useState(false);
    const [helpInitialTab, setHelpInitialTab] = useState<number | undefined>(undefined);
    const [whatsNewUnread, setWhatsNewUnread] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [sandboxStatus, setSandboxStatus] = useState<SandboxActiveStatus>({sandboxMode: false});
    const [coachOpen, setCoachOpen] = useState<boolean>(false);
    const [trainingCoachDockComponent, setTrainingCoachDockComponent] =
        useState<React.ComponentType<TrainingCoachDockProps> | null>(() => cachedTrainingCoachDock);
    const [splitAdminOpen, setSplitAdminOpen] = useState<boolean>(false);
    const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
    const [addPageDialogOpen, setAddPageDialogOpen] = useState(false);
    const [fallbackUsername, setFallbackUsername] = useState<string | null>(null);
    const [upsStatus, setUpsStatus] = useState<UpsPowerStatus | null>(null);
    const [notificationsEnabled, setNotificationsEnabled] = useState<NotificationPermission>('default');

    useEffect(() => {
        setWhatsNewUnread(shouldShowWhatsNewBadge());
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            if (params.get('whatsNew') === '1') {
                setHelpInitialTab(4);
                setHelpDialogOpen(true);
                params.delete('whatsNew');
                const nextSearch = params.toString();
                const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
                window.history.replaceState(null, '', nextUrl);
            }
        }
        const onOpenWhatsNew = () => {
            setHelpInitialTab(4);
            setHelpDialogOpen(true);
        };
        window.addEventListener(OSCAR_OPEN_WHATS_NEW_EVENT, onOpenWhatsNew);
        return () => window.removeEventListener(OSCAR_OPEN_WHATS_NEW_EVENT, onOpenWhatsNew);
    }, []);

    const dataSourceCtx = React.useContext(DataSourceContext);
    const activeViewKey = dataSourceCtx?.activeViewKey ?? null;
    const viewError = dataSourceCtx?.viewError ?? null;
    const availableViews = dataSourceCtx?.availableViews ?? [];
    const totalCatalogLaneCount = dataSourceCtx?.totalCatalogLaneCount ?? 0;
    const setActiveView = dataSourceCtx?.setActiveView;
    const scopedHref = dataSourceCtx?.scopedHref ?? ensureTrailingSlashRoute;
    const currentSession = dataSourceCtx?.currentSession ?? null;
    const refreshOperationalViews = dataSourceCtx?.refreshOperationalViews;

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
            return scopedViewDropdown.includeAllLanes ? ALL_LANES_SELECT_VALUE : '';
        }
        return scopedViewDropdown.options.some((opt) => opt.key === activeViewKey)
            ? activeViewKey
            : '';
    }, [activeViewKey, scopedViewDropdown.includeAllLanes, scopedViewDropdown.options]);

    const handleScopedViewChange = React.useCallback(
        (event: SelectChangeEvent<string>) => {
            const raw = event.target.value;
            const nextKey = raw === ALL_LANES_SELECT_VALUE || raw === '' ? null : raw;
            const currentPath = pathname || (typeof window !== 'undefined' ? window.location.pathname : '/');
            const currentSearch = typeof window !== 'undefined' ? window.location.search : '';
            const nextRoute = resolveRouteForViewSwitch(currentPath, currentSearch, nextKey);
            setActiveView?.(nextKey);
            dispatchTrainingInteraction({type: 'scoped-view-changed'});
            const nextPathname = nextRoute.split('?')[0];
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

    const prevSandboxVerificationRef = React.useRef<SandboxVerificationSnapshot | undefined>(undefined);

    const applyNextSandboxStatus = React.useCallback((next: SandboxActiveStatus) => {
        const prevVer = prevSandboxVerificationRef.current;
        const nextVer = next.verification;
        if (next.sandboxMode && prevVer && nextVer) {
            const lanesChanged =
                prevVer.configuredLaneCount !== nextVer.configuredLaneCount ||
                prevVer.onlineLaneCount !== nextVer.onlineLaneCount ||
                prevVer.operationalViewCount !== nextVer.operationalViewCount ||
                (prevVer.operationalViews ?? []).join(',') !== (nextVer.operationalViews ?? []).join(',');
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
            .then(async (initial) => {
                if (cancelled) return;
                let loadedCoachDock: React.ComponentType<TrainingCoachDockProps> | null = cachedTrainingCoachDock;
                if (initial.sandboxMode && (!loadedCoachDock || !isTrainingPackLoaded(language))) {
                    try {
                        loadedCoachDock = await loadTrainingCoachDock(language);
                    } catch {
                        loadedCoachDock = null;
                    }
                    if (cancelled) return;
                }
                prevSandboxVerificationRef.current = initial.verification;
                if (loadedCoachDock) {
                    setTrainingCoachDockComponent(() => loadedCoachDock);
                }
                setSandboxStatus(initial);
                if (initial.sandboxMode) {
                    setCoachOpen(true);
                    pollTimer = setInterval(() => {
                        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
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

    useEffect(() => {
        if (!coachOpen && !sandboxStatus.sandboxMode) return;
        let cancelled = false;
        if (!isTrainingPackLoaded(language)) {
            void loadTrainingPack(language);
        }
        if (coachOpen && !trainingCoachDockComponent) {
            loadTrainingCoachDock(language)
                .then((loaded) => {
                    if (!cancelled) {
                        setTrainingCoachDockComponent(() => loaded);
                    }
                })
                .catch(() => {});
        }
        return () => {
            cancelled = true;
        };
    }, [coachOpen, sandboxStatus.sandboxMode, trainingCoachDockComponent, language]);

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
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
                return;
            }
            leaveSent = false;
            void postSandboxPresenceHeartbeat(tabId, sandboxActiveTrackRef.current).then((snap) => {
                if (!cancelled && snap) {
                    setSandboxStatus((prev) => (prev.sandboxMode ? {...prev, presence: snap} : prev));
                }
            });
        };

        const sendLeave = () => {
            if (leaveSent) return;
            leaveSent = true;
            void postSandboxPresenceHeartbeat(tabId, sandboxActiveTrackRef.current, true);
        };

        const onVisibilityChange = () => {
            if (typeof document !== 'undefined' && document.visibilityState === 'visible' && !cancelled) {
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
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', onVisibilityChange);
        }
        if (typeof window !== 'undefined') {
            window.addEventListener('pagehide', sendLeave);
            window.addEventListener('pageshow', onPageShow);
        }

        return () => {
            cancelled = true;
            clearInterval(heartbeatTimer);
            if (typeof document !== 'undefined') {
                document.removeEventListener('visibilitychange', onVisibilityChange);
            }
            if (typeof window !== 'undefined') {
                window.removeEventListener('pagehide', sendLeave);
                window.removeEventListener('pageshow', onPageShow);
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
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
            return;
        }
        let cancelled = false;
        const tabId = getOrCreateSandboxTabId();
        void postSandboxPresenceHeartbeat(tabId, nextTrack).then((snap) => {
            if (!cancelled && snap) {
                setSandboxStatus((prev) => (prev.sandboxMode ? {...prev, presence: snap} : prev));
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

    const refreshUpsStatusNowRef = React.useRef<() => void>(() => {});
    const refreshUpsStatusNow = React.useCallback(() => {
        refreshUpsStatusNowRef.current();
    }, []);

    useEffect(() => {
        if (!authenticatedUsername) {
            setUpsStatus(null);
            refreshUpsStatusNowRef.current = () => {};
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
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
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

        const triggerImmediatePoll = () => {
            if (cancelled) return;
            if (timerId !== null) {
                clearTimeout(timerId);
                timerId = null;
            }
            void pollOnce();
        };
        refreshUpsStatusNowRef.current = triggerImmediatePoll;

        const onVisibilityChange = () => {
            if (typeof document !== 'undefined' && document.visibilityState === 'visible' && !cancelled) {
                triggerImmediatePoll();
            }
        };

        void pollOnce();
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', onVisibilityChange);
        }
        if (typeof window !== 'undefined') {
            window.addEventListener(OSCAR_SANDBOX_TELEMETRY_EVENT, triggerImmediatePoll);
            window.addEventListener(OSCAR_UPS_STATUS_REFRESH_EVENT, triggerImmediatePoll);
        }

        return () => {
            cancelled = true;
            refreshUpsStatusNowRef.current = () => {};
            inFlightController?.abort();
            if (timerId !== null) clearTimeout(timerId);
            if (typeof document !== 'undefined') {
                document.removeEventListener('visibilitychange', onVisibilityChange);
            }
            if (typeof window !== 'undefined') {
                window.removeEventListener(OSCAR_SANDBOX_TELEMETRY_EVENT, triggerImmediatePoll);
                window.removeEventListener(OSCAR_UPS_STATUS_REFRESH_EVENT, triggerImmediatePoll);
            }
        };
    }, [authenticatedUsername]);

    const handleLogout = async () => {
        invalidateDiscoveryMetadataCache();
        try {
            await fetch('/logout', {
                method: 'POST',
                credentials: 'include',
                headers: {'X-Requested-With': 'XMLHttpRequest'},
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
                        dispatch(setEventPreview({isOpen: true, eventData}));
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
                body: t('notificationsEnabledBody'),
            });
        }
    };

    const handleDrawerOpen = () => setDrawerOpen(true);
    const handleDrawerClose = () => setDrawerOpen(false);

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
    const lastNonZeroVolumeRef = React.useRef<number>(savedVolume > 0 ? savedVolume : 30);
    useEffect(() => {
        setVolumeValue(savedVolume);
        if (savedVolume > 0) {
            lastNonZeroVolumeRef.current = savedVolume;
        }
    }, [savedVolume]);

    const handleVolumeChange = (_event: Event, newValue: number | number[]) => {
        const volume = newValue as number;
        if (volume > 0) {
            lastNonZeroVolumeRef.current = volume;
        }
        setVolumeValue(volume);
        applyAlarmAudioVolume(volume);
        dispatch(setAlarmAudioVolume(volume));
    };

    const handleToggleAlarmAudioMute = React.useCallback(() => {
        const nextVolume = volumeValue > 0
            ? 0
            : (lastNonZeroVolumeRef.current > 0 ? lastNonZeroVolumeRef.current : 30);
        if (volumeValue > 0) {
            lastNonZeroVolumeRef.current = volumeValue;
        }
        setVolumeValue(nextVolume);
        applyAlarmAudioVolume(nextVolume);
        dispatch(setAlarmAudioVolume(nextVolume));
    }, [dispatch, volumeValue]);

    return {
        isDesktop,
        t,
        coachUi,
        router,
        pathname,
        scopedHref,
        activeViewKey,
        viewError,
        totalCatalogLaneCount,
        currentSession,
        authenticatedUsername,
        refreshOperationalViews,
        scopedViewDropdown,
        scopedSelectValue,
        handleScopedViewChange,
        drawerOpen,
        handleDrawerOpen,
        handleDrawerClose,
        settingsAnchorEl,
        settingsMenuOpen,
        handleSettingsMenuOpen,
        handleSettingsMenuClose,
        helpDialogOpen,
        setHelpDialogOpen,
        helpInitialTab,
        setHelpInitialTab,
        whatsNewUnread,
        setWhatsNewUnread,
        sandboxStatus,
        coachOpen,
        setCoachOpen,
        trainingCoachDockComponent,
        splitAdminOpen,
        setSplitAdminOpen,
        applyNextSandboxStatus,
        refreshSandboxStatus,
        isAcademySession,
        activePresenceBrowsers,
        activePresenceUsers,
        presenceParticipantList,
        sandboxIndicatorTooltip,
        upsStatus,
        refreshUpsStatusNow,
        globalUpsBannerActive: isUpsAlertState(upsStatus),
        notificationsEnabled,
        handleNotifications,
        handleLogout,
        alarmBannerEnabled,
        setAlarmBannerEnabled: (checked: boolean) => dispatch(setAlarmBannerEnabled(checked)),
        visualUnreadAlert,
        setVisualUnreadAlert: (checked: boolean) => dispatch(setVisualUnreadAlert(checked)),
        continuousAlarmAudio,
        setContinuousAlarmAudio: (checked: boolean) => dispatch(setContinuousAlarmAudio(checked)),
        unreadAlarmCount,
        volumeValue,
        handleVolumeChange,
        handleToggleAlarmAudioMute,
        configuredNodes,
        navPages,
        headerSlot,
        setHeaderSlot,
        addPageDialogOpen,
        setAddPageDialogOpen,
    };
}
