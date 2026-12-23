/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {
    buildLaneActionNotice,
    buildMobileActionNotice,
    isLaneTransitional,
    resolveCameraConnectionChip,
    resolveDeviceConnectionChip,
    resolveLaneEffectiveState,
    resolveMobileEffectiveState,
} from '../../src/app/_components/admin/panels/adminDeviceStatusHelpers';
import type {
    AdminLaneCameraSummary,
    AdminLaneSummary,
    AdminMobileDetectorSummary,
} from '../../src/lib/data/oscar/AdminApi';

const COPY: Record<string, string> = {};

function makeCamera(overrides: Partial<AdminLaneCameraSummary> = {}): AdminLaneCameraSummary {
    return {
        index: 0,
        type: 'CUSTOM',
        configClass: 'com.botts.impl.system.lane.config.CustomCameraConfig',
        remoteHost: '192.0.2.200:554',
        streamPath: '/cam0',
        lowBitrateStreamPath: '',
        bufferSize: 5,
        username: 'cam',
        hasPassword: false,
        ...overrides,
    };
}

function makeLane(overrides: Partial<AdminLaneSummary> = {}): AdminLaneSummary {
    return {
        id: 'lane-1',
        name: 'Lane 01',
        uniqueID: 'urn:osh:system:lane:01',
        moduleClass: 'com.botts.impl.system.lane.LaneSystem',
        configClass: 'com.botts.impl.system.lane.config.LaneConfig',
        category: 'lanes',
        state: 'STARTED',
        started: true,
        initialized: true,
        autoStart: true,
        lastError: null,
        hasReadme: false,
        isProtectedSecurityModule: false,
        isProtectedCoreModule: false,
        canStop: true,
        canDelete: true,
        localizedTypeName: 'Lane System',
        localizedDescription: '',
        operationalViewKeys: [],
        extendedOccupancyThresholdMinutes: 1,
        autoDelete: true,
        location: null,
        rpm: {
            type: 'RAPISCAN',
            configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
            remoteHost: '192.0.2.101',
            remotePort: 1601,
            state: 'STARTED',
            started: true,
            connected: true,
            lastError: null,
        },
        cameras: [],
        ocrConfig: { enabled: false },
        webRelay: {
            enabled: false,
            mode: 'AUTO',
            primaryHost: '',
            primaryPort: 80,
            ancillaryEnabled: false,
            ancillaryHost: '',
            ancillaryPort: 80,
            hasPassword: false,
            alarmPulseSeconds: 5,
            suppressExtendedOccupancyGamma: true,
            soundOnNeutronAlarm: false,
        },
        config: {},
        ...overrides,
    };
}

function makeMobile(
    overrides: Partial<AdminMobileDetectorSummary> = {}
): AdminMobileDetectorSummary {
    return {
        id: 'mob-1',
        name: 'RS-350 01',
        uniqueID: 'urn:osh:system:lane:mob-1',
        moduleClass: 'com.botts.impl.system.lane.mobile.MobileDetectorSystem',
        configClass: 'com.botts.impl.system.lane.mobile.config.MobileDetectorConfig',
        category: 'mobile',
        state: 'STARTED',
        started: true,
        initialized: true,
        autoStart: true,
        lastError: null,
        hasReadme: false,
        isProtectedSecurityModule: false,
        isProtectedCoreModule: false,
        canStop: true,
        canDelete: true,
        localizedTypeName: 'Mobile Detector',
        localizedDescription: '',
        operationalViewKeys: [],
        detector: {
            type: 'RS350',
            configClass: 'com.botts.impl.system.lane.config.RS350RPMConfig',
            remoteHost: '192.0.2.88',
            remotePort: 8000,
            state: 'STARTED',
            started: true,
            connected: true,
            lastError: null,
        },
        config: {},
        ...overrides,
    };
}

describe('adminDeviceStatusHelpers (ORNL/oscar#319 P2-1)', () => {
    it('returns success notice for Stop actions even when failing lane or detector carries lastError', () => {
        const failingLane = makeLane({
            state: 'STOPPED',
            started: false,
            rpm: {
                type: 'RAPISCAN',
                configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                remoteHost: '192.0.2.101',
                remotePort: 1601,
                state: 'LOADED',
                started: false,
                connected: false,
                lastError: 'Connection refused: 192.0.2.101:1601',
            },
            cameras: [makeCamera({ state: 'STOPPED', connected: false, lastError: 'RTSP 503' })],
        });

        const stopLaneNotice = buildLaneActionNotice(
            failingLane,
            failingLane,
            'Lane stopped.',
            COPY,
            true
        );
        expect(stopLaneNotice).to.deep.equal({
            severity: 'success',
            message: 'Lane stopped.',
        });

        const startLaneNotice = buildLaneActionNotice(
            failingLane,
            failingLane,
            'Lane started.',
            COPY,
            false
        );
        expect(startLaneNotice.severity).to.equal('warning');
        expect(startLaneNotice.message).to.contain('Connection refused');

        const failingMobile = makeMobile({
            state: 'STOPPED',
            started: false,
            detector: {
                type: 'RS350',
                configClass: 'com.botts.impl.system.lane.config.RS350RPMConfig',
                remoteHost: '192.0.2.88',
                remotePort: 8000,
                state: 'LOADED',
                started: false,
                connected: false,
                lastError: 'No route to host',
            },
        });

        const stopMobileNotice = buildMobileActionNotice(
            failingMobile,
            failingMobile,
            'Detector stopped.',
            COPY,
            true
        );
        expect(stopMobileNotice).to.deep.equal({
            severity: 'success',
            message: 'Detector stopped.',
        });
    });

    it('detects transitional camera states in isLaneTransitional even when lane and RPM are STARTED', () => {
        const laneWithInitCam = makeLane({
            cameras: [makeCamera({ state: 'INITIALIZING', connected: false })],
        });
        const laneWithStartingCam = makeLane({
            cameras: [makeCamera({ state: 'STARTING', connected: false })],
        });
        const settledLane = makeLane({
            cameras: [makeCamera({ state: 'STARTED', connected: true })],
        });

        expect(isLaneTransitional(laneWithInitCam)).to.equal(true);
        expect(isLaneTransitional(laneWithStartingCam)).to.equal(true);
        expect(isLaneTransitional(settledLane)).to.equal(false);
    });

    it('gives transitional camera states precedence over stale errors in resolveCameraConnectionChip', () => {
        const initWithStaleErr = makeCamera({
            state: 'INITIALIZING',
            connected: false,
            lastError: 'Previous RTSP timeout',
        });
        const startingWithStaleErr = makeCamera({
            state: 'STARTING',
            connected: undefined,
            lastError: 'Previous RTSP timeout',
        });

        expect(resolveCameraConnectionChip(initWithStaleErr, true, COPY)).to.deep.equal({
            label: 'Connecting...',
            color: 'info',
        });
        expect(resolveCameraConnectionChip(startingWithStaleErr, true, COPY)).to.deep.equal({
            label: 'Connecting...',
            color: 'info',
        });
    });

    it('suppresses Degraded/Error states on stopped lanes, cameras, and mobile detectors', () => {
        const stoppedCam = makeCamera({
            state: 'STOPPED',
            connected: false,
            lastError: 'Stale RTSP error',
        });
        expect(resolveCameraConnectionChip(stoppedCam, false, COPY)).to.deep.equal({
            label: 'Offline',
            color: 'default',
        });
        expect(resolveCameraConnectionChip(stoppedCam, true, COPY)).to.deep.equal({
            label: 'Offline',
            color: 'default',
        });

        const stoppedLane = makeLane({
            state: 'STOPPED',
            started: false,
            rpm: {
                type: 'RAPISCAN',
                configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                remoteHost: '192.0.2.101',
                remotePort: 1601,
                state: 'STOPPED',
                started: false,
                connected: false,
                lastError: 'Stale RPM error',
            },
            cameras: [stoppedCam],
        });
        expect(resolveLaneEffectiveState(stoppedLane, COPY)).to.deep.equal({
            label: 'STOPPED',
            color: 'default',
            errorCaption: null,
            statusCaption: null,
        });
        expect(resolveDeviceConnectionChip(stoppedLane.rpm, false, COPY)).to.deep.equal({
            label: 'Offline',
            color: 'default',
        });

        // Real SensorHub state after stopping a lane whose RPM failed doInit():
        // parent lane is STOPPED while child RPM remains LOADED with lastError.
        const loadedFailedRpm = {
            ...stoppedLane.rpm,
            state: 'LOADED',
            lastError: 'Connection refused: 192.0.2.101:1601',
        };
        expect(resolveDeviceConnectionChip(loadedFailedRpm, false, COPY, 'STOPPED')).to.deep.equal({
            label: 'Offline',
            color: 'default',
        });
        // Same LOADED RPM with error on a STARTED lane MUST still show red Connection failed
        expect(resolveDeviceConnectionChip(loadedFailedRpm, true, COPY, 'STARTED')).to.deep.equal({
            label: 'Connection failed',
            color: 'error',
        });

        // A LOADED camera WITH an explicit module currentError on a running lane MUST NOT be hidden
        const loadedInitErrCam = makeCamera({
            state: 'LOADED',
            connected: false,
            lastError: 'Invalid RTSP stream URL',
        });
        expect(resolveCameraConnectionChip(loadedInitErrCam, true, COPY)).to.deep.equal({
            label: 'Error',
            color: 'error',
        });
        const runningLaneWithLoadedCamErr = makeLane({
            cameras: [loadedInitErrCam],
        });
        expect(resolveLaneEffectiveState(runningLaneWithLoadedCamErr, COPY)).to.deep.equal({
            label: 'Degraded',
            color: 'warning',
            errorCaption: 'Invalid RTSP stream URL',
            statusCaption: null,
        });

        // A lane with a transitional INITIALIZING camera carrying a stale error shows initializing notice
        const laneWithTransCamStaleErr = makeLane({
            cameras: [
                makeCamera({
                    state: 'INITIALIZING',
                    connected: false,
                    lastError: 'Previous RTSP timeout',
                }),
            ],
        });
        const initNotice = buildLaneActionNotice(
            laneWithTransCamStaleErr,
            laneWithTransCamStaleErr,
            'Lane saved.',
            COPY,
            false
        );
        expect(initNotice.severity).to.equal('warning');
        expect(initNotice.message).to.contain('still initializing');

        const stoppedMobile = makeMobile({
            state: 'STOPPED',
            started: false,
            detector: {
                type: 'RS350',
                configClass: 'com.botts.impl.system.lane.config.RS350RPMConfig',
                remoteHost: '192.0.2.88',
                remotePort: 8000,
                state: 'LOADED',
                started: false,
                connected: false,
                lastError: 'No route to host',
            },
        });
        expect(resolveMobileEffectiveState(stoppedMobile, COPY)).to.deep.equal({
            label: 'STOPPED',
            color: 'default',
            errorCaption: null,
            statusCaption: null,
        });
        expect(
            resolveDeviceConnectionChip(stoppedMobile.detector, false, COPY, 'STOPPED')
        ).to.deep.equal({
            label: 'Offline',
            color: 'default',
        });
    });
});
