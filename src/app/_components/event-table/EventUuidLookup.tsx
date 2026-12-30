"use client";

import React, {FormEvent, useContext, useState} from "react";
import dynamic from "next/dynamic";
import {Button, Stack, TextField} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import {useRouter} from "next/navigation";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {INode} from "@/lib/data/osh/Node";
import {
    extractUffUuidFromOmniboxInput,
    fetchActiveCargoUffInfo,
    searchCargoUff,
} from "@/lib/data/oscar/CargoUffApi";
import {
    buildEventDetailsHref,
    EventLookupError,
    normalizeEventObservationId,
} from "@/lib/data/oscar/EventLookup";

const CargoUffViewerDialog = dynamic(
    () => import("@/app/_components/uff/CargoUffViewerDialog"),
    {ssr: false},
);

export interface EventUuidLookupProps {
    primaryNode?: INode | null;
    onOpenUffViewer?: (uffUuid: string) => void;
}

export default function EventUuidLookup({primaryNode = null, onOpenUffViewer}: EventUuidLookupProps = {}) {
    const router = useRouter();
    const {scopedHref} = useContext(DataSourceContext);
    const {t} = useLanguage();
    const [value, setValue] = useState("");
    const [error, setError] = useState(false);
    const [lookingUp, setLookingUp] = useState(false);
    const [localUffViewerUuid, setLocalUffViewerUuid] = useState<string | null>(null);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        const uffCandidate = extractUffUuidFromOmniboxInput(value);
        if (uffCandidate) {
            setLookingUp(true);
            try {
                const info = await fetchActiveCargoUffInfo(primaryNode);
                if (info.enabled) {
                    const uffRes = await searchCargoUff({uffId: uffCandidate, limit: 1}, primaryNode);
                    const matchedUuid = uffRes.matches?.[0]?.uffUuid;
                    if (matchedUuid) {
                        setError(false);
                        if (onOpenUffViewer) {
                            onOpenUffViewer(matchedUuid);
                        } else {
                            setLocalUffViewerUuid(matchedUuid);
                        }
                        return;
                    }
                }
            } catch {
                // Fall through to standard occupancy UUID lookup if Cargo UFF lookup fails
            } finally {
                setLookingUp(false);
            }
        }
        try {
            const eventId = normalizeEventObservationId(value);
            setError(false);
            router.push(scopedHref(buildEventDetailsHref(eventId)));
        } catch (reason) {
            if (reason instanceof EventLookupError) setError(true);
            else throw reason;
        }
    };

    return (
        <>
            <Stack
                component="form"
                onSubmit={(e) => void submit(e)}
                direction={{xs: "column", sm: "row"}}
                spacing={1}
                sx={{
                    alignItems: {sm: "flex-start"},
                    width: {xs: "100%", md: "auto"}
                }}>
                <TextField
                    data-testid="event-uuid-search-input"
                    size="small"
                    label={t("occupancyUuid")}
                    value={value}
                    onChange={event => {
                        setValue(event.target.value);
                        if (error) setError(false);
                    }}
                    error={error}
                    helperText={error ? t("occupancyUuidInvalid") : t("occupancyUuidSearchHelp")}
                    sx={{minWidth: {sm: 360}}}
                    slotProps={{
                        htmlInput: {maxLength: 128}
                    }}
                />
                <Button
                    data-testid="event-uuid-search-submit"
                    type="submit"
                    variant="contained"
                    disabled={lookingUp}
                    startIcon={<SearchRoundedIcon/>}
                    sx={{whiteSpace: "nowrap"}}
                >
                    {t("findEventByUuid")}
                </Button>
            </Stack>
            {localUffViewerUuid && (
                <CargoUffViewerDialog
                    open={Boolean(localUffViewerUuid)}
                    onClose={() => setLocalUffViewerUuid(null)}
                    uffUuid={localUffViewerUuid}
                    node={primaryNode}
                />
            )}
        </>
    );
}
