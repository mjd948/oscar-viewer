export interface NotificationPayload {
    title: string
    body: string
    icon?: string
    badge?: string
    image?: string
    tag?: string
    data?: any
    actions?: NotificationAction[],
    requireInteraction?: boolean
    silent?: boolean
}

export interface  NotificationAction {
    action: string
    title: string
    icon?: string
}

const MAX_ACTIVE_ALARM_NOTIFICATIONS = 25;

export class NotificationService {

    private registration: ServiceWorkerRegistration | null = null;
    private missingRegistrationLogged = false;
    private permissionDeniedLogged = false;

    async init(registration: ServiceWorkerRegistration): Promise<void> {
        this.registration = registration
        this.missingRegistrationLogged = false
    }

    async showNotification(payload: NotificationPayload): Promise<void> {
        if (!this.registration) {
            if (!this.missingRegistrationLogged) {
                this.missingRegistrationLogged = true
                console.warn('[PWA] Service Worker not registered')
            }
            return;
        }

        const permission = await this.requestPermission()

        if (permission !== 'granted') {
            if (!this.permissionDeniedLogged) {
                this.permissionDeniedLogged = true
                console.warn('[PWA] Notification permissions not granted')
            }
            return;
        }
        this.permissionDeniedLogged = false

        // Keep unattended 24/7 wallboards strictly bounded so Service Worker
        // notification queues cannot accumulate thousands of historical alarms.
        if (payload.tag?.startsWith('alarm-notification-') && typeof this.registration.getNotifications === 'function') {
            try {
                const existing = await this.registration.getNotifications();
                const alarmNotifs = existing.filter(
                    (n) => typeof n.tag === 'string' && n.tag.startsWith('alarm-notification-') && n.tag !== payload.tag,
                );
                if (alarmNotifs.length >= MAX_ACTIVE_ALARM_NOTIFICATIONS) {
                    const timestampOf = (notif: Notification): number => {
                        const raw = (notif as unknown as {timestamp?: unknown}).timestamp;
                        if (typeof raw === 'number' && Number.isFinite(raw)) {
                            return raw;
                        }
                        const data = (notif as unknown as {data?: {eventData?: {endTime?: unknown; startTime?: unknown}}}).data;
                        const iso = typeof data?.eventData?.endTime === 'string' && data.eventData.endTime
                            ? data.eventData.endTime
                            : typeof data?.eventData?.startTime === 'string'
                                ? data.eventData.startTime
                                : '';
                        const parsed = iso ? Date.parse(iso) : Number.NaN;
                        return Number.isFinite(parsed) ? parsed : 0;
                    };
                    alarmNotifs.sort((a, b) => timestampOf(a) - timestampOf(b));
                    const excess = alarmNotifs.length - MAX_ACTIVE_ALARM_NOTIFICATIONS + 1;
                    for (let i = 0; i < excess; i += 1) {
                        alarmNotifs[i].close();
                    }
                }
            } catch {
                // Best-effort pruning; still deliver the new notification.
            }
        }

        const options = {
            actions: payload.actions,
            badge: payload.badge,
            body: payload.body,
            data: payload.data,
            icon: payload.icon,
            requireInteraction: payload.requireInteraction,
            silent: payload.silent,
            tag: payload.tag,
            timestamp: Date.now()
        }

        await this.registration.showNotification(payload.title, options)
    }

    isSupported(): boolean {
        return (
            'Notification' in window &&
            'serviceWorker' in navigator
        )
    }

    async requestPermission(): Promise<NotificationPermission>{
        if (!('Notification' in window)) {
            throw new Error('This browser does not support notifications')
        }
        let permission = Notification.permission

        if (permission === 'default') {
            permission = await Notification.requestPermission()
        }

        return permission
    }

    hasPermission(): boolean {
        return Notification.permission === 'granted'
    }

    isReady(): boolean {
        return this.registration !== null
    }
}

export const NotificationTemplates = {
    newAlarm: (
        eventData: any,
        labels: {title: string; body: string; viewAlarm: string; events: string; dismiss: string},
        viewKey?: string | null,
        nodeId?: string | null,
    ): NotificationPayload => {
        const eventId = typeof eventData?.occupancyObsId === 'string'
            ? eventData.occupancyObsId.trim()
            : '';
        const notificationIdentity = eventData?.id !== undefined && eventData?.id !== null
            ? `${nodeId ?? 'node'}-${eventData.id}`
            : 'unknown';

        return {
            title: labels.title,
            body: labels.body,
            icon: '/icons/icon-192x192.png',
            actions: [
                eventId
                    ? {action: 'view-alarm', title: labels.viewAlarm}
                    : {action: 'view-events', title: labels.events},
                {action: 'dismiss', title: labels.dismiss},
            ],
            badge: '/icons/icon-128x128.png',
            // The immediate fallback and its durable-ID replacement share a
            // tag, while simultaneous alarms retain independent notifications.
            tag: `alarm-notification-${notificationIdentity}`,
            data: eventData ? {
                // EventTableData.id is only a transient UI hash. The occupancy
                // observation ID is the durable Connected Systems resource ID.
                ...(eventId ? {eventId} : {}),
                ...(nodeId ? {nodeId} : {}),
                eventData: JSON.parse(JSON.stringify(eventData)),
                ...(viewKey ? {viewKey} : {}),
            } : undefined,
        };
    },
}
