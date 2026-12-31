/*
 * Copyright (c) 2024.  Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useCallback, useEffect, useRef, useState} from "react";
import {Box, Button, IconButton, Stack, Tooltip, Typography} from "@mui/material";
import NavigateBeforeIcon from "@mui/icons-material/NavigateBefore";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import PauseRoundedIcon from "@mui/icons-material/PauseRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import ForwardRoundedIcon from "@mui/icons-material/ForwardRounded";
import SkipPreviousRoundedIcon from "@mui/icons-material/SkipPreviousRounded";
import SkipNextRoundedIcon from "@mui/icons-material/SkipNextRounded";
import '../../../Styles.css';
import {useLanguage} from '@/app/contexts/LanguageContext';
import {attemptMediaPlayback} from "@/lib/media/MediaPlayback";

const VIDEO_FRAME_STEP_SECONDS = 1 / 30;

function formatTransportSeconds(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00.0";
    const totalTenths = Math.round(seconds * 10);
    const mins = Math.floor(totalTenths / 600);
    const secs = Math.floor((totalTenths % 600) / 10);
    const tenths = totalTenths % 10;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}


export class LaneVideoPlaybackProps {
    selectedNode: any
    videos: string[]
    modeType: string;
    startTime?: string;
    endTime?: string;
    isPlaying?: boolean;
    syncTime: number;
    onVideoTimeUpdate?: (timeMs: number) => void;
    onSelectedVideoIdxChange?: (index: number) => void;
}

export default function LaneVideoPlayback({selectedNode, videos, modeType, startTime, endTime, isPlaying, syncTime, onVideoTimeUpdate, onSelectedVideoIdxChange}: LaneVideoPlaybackProps) {
    const {t} = useLanguage();
    const [videoHeight, setVideoHeight] = useState("320px");
    const videoRefs = useRef<HTMLVideoElement[]>([]);
    const [videoDuration, setVideoDuration] = useState<number>(0);
    const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
    const [localPlaying, setLocalPlaying] = useState<boolean>(false);
    const [isUpdatingFromSlider, setIsUpdatingFromSlider] = useState(false);
    const [selVideoIdx, setSelVidIdx] = useState<number>(0);


    useEffect(() => {
        if ( modeType === 'details' || modeType === 'detail' ){
            setVideoHeight("500px")
        } else if ( modeType=== 'preview' ){
            setVideoHeight("300px")
        }
    }, [modeType, videos, selectedNode]);

    useEffect(() => {
        setVideoDuration(0);
        setCurrentTimeSec(0);
        setLocalPlaying(false);
    }, [selVideoIdx, videos]);

    useEffect(() => {
        videoRefs.current.forEach(video => {
            if ( video ) {
                if ( isPlaying ) {
                    void attemptMediaPlayback(video).then(result => {
                        if (result.status === "failed") {
                            console.error("Unable to play event video", result.error);
                        }
                    });
                } else {
                    video.pause();
                }
            }
        });
    }, [isPlaying]);


    useEffect(() => {
        if ( !syncTime || !startTime || !endTime ) return;

        syncVideoToEventTime(syncTime);

    }, [syncTime]);

    const syncVideoToEventTime = (eventTimeMs: number) => {
        const eventStartMs = new Date(startTime).getTime();
        const eventEndMs = new Date(endTime).getTime();
        const eventDurationMs = eventEndMs - eventStartMs;

        const fraction = ( eventTimeMs - eventStartMs ) / eventDurationMs;

        videoRefs.current.forEach(video => {
            if ( video && video.duration ) {
                const targetTime = fraction * video.duration;
                if ( Math.abs( video.currentTime - targetTime ) > 0.25 ) {
                    video.currentTime = Math.max(0, Math.min(targetTime, video.duration));
                }
            }
        });
    }

    const lastUpdateRef = useRef<number>(0);

    const notifyVideoEventTime = useCallback((video: HTMLVideoElement, immediate = false) => {
        if (!startTime || !endTime || isUpdatingFromSlider) return;

        const eventStartMs = new Date(startTime).getTime();
        const eventEndMs = new Date(endTime).getTime();
        const eventDurationMs = eventEndMs - eventStartMs;

        if (video.duration && video.currentTime >= 0) {
            const videoFraction = video.currentTime / video.duration;
            const eventTimeMs = eventStartMs + videoFraction * eventDurationMs;

            const now = Date.now();
            if (immediate || now - lastUpdateRef.current > 100) {
                onVideoTimeUpdate?.(eventTimeMs);
                lastUpdateRef.current = now;
            }
        }
    }, [endTime, isUpdatingFromSlider, onVideoTimeUpdate, startTime]);

    const handleTimeUpdate = (video: HTMLVideoElement) => {
        setCurrentTimeSec(Number.isFinite(video.currentTime) ? video.currentTime : 0);
        if (Number.isFinite(video.duration) && video.duration > 0) {
            setVideoDuration(video.duration);
        }
        notifyVideoEventTime(video, false);
    };
    const handleLoadedMetadata = (video: HTMLVideoElement) => {
        if (Number.isFinite(video.duration) && video.duration > 0) {
            setVideoDuration(video.duration);
        }
        setCurrentTimeSec(Number.isFinite(video.currentTime) ? video.currentTime : 0);
        setLocalPlaying(!video.paused && !video.ended);
    };

    const getActiveVideo = (): HTMLVideoElement | undefined => videoRefs.current[selVideoIdx];

    const handleTogglePlayPause = () => {
        const video = getActiveVideo();
        if (!video) return;
        if (video.paused || video.ended) {
            void attemptMediaPlayback(video).then(result => {
                if (result.status === "failed") {
                    console.error("Unable to play event video", result.error);
                }
            });
        } else {
            video.pause();
        }
    };

    const handleStepBy = (deltaSec: number, pauseFirst = false) => {
        const video = getActiveVideo();
        if (!video) return;
        if (pauseFirst && !video.paused) {
            video.pause();
        }
        const maxDuration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Number.POSITIVE_INFINITY;
        const nextTime = Math.max(0, Math.min(maxDuration, (video.currentTime || 0) + deltaSec));
        video.currentTime = nextTime;
        setCurrentTimeSec(nextTime);
        notifyVideoEventTime(video, true);
    };

    const handleVideoRef = useCallback((element: HTMLVideoElement | null, index: number) => {
        if ( element ) {
            videoRefs.current[index] = element;
            element.muted = true;
            element.loop = false;
        }
    }, []);

    const handleNextPage = () => {
        setSelVidIdx((prevPage) => {
            let next = prevPage + 1;
            const max = videos.length - 1;
            const newPage = next <= max ? next : prevPage;
            onSelectedVideoIdxChange(newPage);
            return newPage;
        })
    };

    const handlePrevPage = () => {
        setSelVidIdx((prevPage) => {
           let page = prevPage > 0 ? prevPage - 1 : 0;
            onSelectedVideoIdxChange(page);
            return page;
        })
    };

    const startIdx = selVideoIdx * 1;
    const endIdx = startIdx + 1;
    const visibleVideo = videos?.slice(startIdx, endIdx);


    return (
        <Box sx={{
            display: "flex",
            flexWrap: "nowrap",
            justifyContent: "center",
            alignItems: "center",
            width: "100%",
            overflow: "hidden",
        }}>
            {videos?.length > 0 && selectedNode ? (
                <div style={{display: "flex", alignItems: "center", width: "100%"}}>
                    <IconButton
                        aria-label={t('previousVideo')}
                        onClick={handlePrevPage}
                        sx={{ mx: { xs: 0.5, sm: 2 }, flexShrink: 0, cursor: 'pointer' }}
                        disabled={selVideoIdx === 0}
                    >
                        <NavigateBeforeIcon/>
                    </IconButton>

                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        {visibleVideo.map((video) => {
                            return (
                                <video
                                    key={`video-${selVideoIdx}`}
                                    ref={(el) => handleVideoRef(el, selVideoIdx)}
                                    onLoadedMetadata={(event) => handleLoadedMetadata(event.currentTarget)}
                                    onTimeUpdate={(event) => handleTimeUpdate(event.currentTarget)}
                                    onSeeked={(event) => handleTimeUpdate(event.currentTarget)}
                                    onPlay={() => setLocalPlaying(true)}
                                    onPause={() => setLocalPlaying(false)}
                                    onEnded={() => setLocalPlaying(false)}
                                    width="100%"
                                    height={videoHeight}
                                    style={{ display: "block", maxHeight: videoHeight, objectFit: "contain" }}
                                    controls
                                    muted
                                    playsInline
                                >
                                    <source src={`https://${selectedNode.address}:${selectedNode.port}${selectedNode.oshPathRoot}/buckets/${video.trim()}`} type="video/mp4" />
                                    {t('videoNotSupported')}
                                </video>
                            );
                        })}
                        <Stack
                            direction="row"
                            spacing={0.5}
                            useFlexGap
                            data-testid="video-transport-bar"
                            sx={{
                                mt: 0.75,
                                px: 0.75,
                                py: 0.5,
                                alignItems: "center",
                                justifyContent: "space-between",
                                flexWrap: "wrap",
                                borderRadius: 1,
                                border: "1px solid",
                                borderColor: "divider",
                                bgcolor: "action.hover",
                            }}
                        >
                            <Stack direction="row" spacing={0.5} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                                <Tooltip title={localPlaying ? t('pause') : t('play')}>
                                    <IconButton
                                        size="small"
                                        aria-label={localPlaying ? t('pause') : t('play')}
                                        onClick={handleTogglePlayPause}
                                        data-testid="video-transport-play-pause"
                                    >
                                        {localPlaying ? <PauseRoundedIcon fontSize="small"/> : <PlayArrowRoundedIcon fontSize="small"/>}
                                    </IconButton>
                                </Tooltip>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<ReplayRoundedIcon fontSize="small" aria-hidden="true"/>}
                                    aria-label={t('videoStepBack1s')}
                                    onClick={() => handleStepBy(-1)}
                                    data-testid="video-transport-step-back-1s"
                                    sx={{ minWidth: 0, px: 0.75, py: 0.15, fontSize: "0.75rem", textTransform: "none" }}
                                >
                                    -1s
                                </Button>
                                <Tooltip title={t('videoStepBackFrame')}>
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        startIcon={<SkipPreviousRoundedIcon fontSize="small" aria-hidden="true"/>}
                                        aria-label={t('videoStepBackFrame')}
                                        onClick={() => handleStepBy(-VIDEO_FRAME_STEP_SECONDS, true)}
                                        data-testid="video-transport-step-back-frame"
                                        sx={{ minWidth: 0, px: 0.75, py: 0.15, fontSize: "0.75rem", textTransform: "none" }}
                                    >
                                        -1f
                                    </Button>
                                </Tooltip>
                                <Tooltip title={t('videoStepForwardFrame')}>
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        endIcon={<SkipNextRoundedIcon fontSize="small" aria-hidden="true"/>}
                                        aria-label={t('videoStepForwardFrame')}
                                        onClick={() => handleStepBy(VIDEO_FRAME_STEP_SECONDS, true)}
                                        data-testid="video-transport-step-fwd-frame"
                                        sx={{ minWidth: 0, px: 0.75, py: 0.15, fontSize: "0.75rem", textTransform: "none" }}
                                    >
                                        +1f
                                    </Button>
                                </Tooltip>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    endIcon={<ForwardRoundedIcon fontSize="small" aria-hidden="true"/>}
                                    aria-label={t('videoStepForward1s')}
                                    onClick={() => handleStepBy(1)}
                                    data-testid="video-transport-step-fwd-1s"
                                    sx={{ minWidth: 0, px: 0.75, py: 0.15, fontSize: "0.75rem", textTransform: "none" }}
                                >
                                    +1s
                                </Button>
                            </Stack>
                            <Typography
                                variant="caption"
                                data-testid="video-transport-time"
                                sx={{ fontFamily: "monospace", fontVariantNumeric: "tabular-nums", color: "text.secondary" }}
                            >
                                {formatTransportSeconds(currentTimeSec)} / {formatTransportSeconds(videoDuration)}
                            </Typography>
                        </Stack>
                    </Box>

                    <IconButton
                        aria-label={t('nextVideo')}
                        data-testid="next-camera-btn"
                        onClick={handleNextPage}
                        sx={{ mx: { xs: 0.5, sm: 2 }, flexShrink: 0, cursor: 'pointer' }}
                        disabled={selVideoIdx >= videos.length - 1}
                    >
                        <NavigateNextIcon data-testid="NavigateNextIcon" aria-hidden="true" />
                    </IconButton>
                </div>
                )
                : (
                    <Box sx={{display: 'flex', justifyContent: 'center', alignItems: 'center', textAlign: 'center'}}>
                        <Typography>{t('noVideoAvailable')}</Typography>
                    </Box>
                )}
        </Box>

    )
}
