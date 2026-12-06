"use client";

/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React, {useContext, useMemo} from "react";
import {Box} from "@mui/material";
import {useSelector} from "react-redux";
import {selectNodes} from "@/lib/state/OSHSlice";
import {selectLaneMap} from "@/lib/state/OSCARLaneSlice";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import OperationalAnalyticsPanel from "@/app/_components/national/OperationalAnalyticsPanel";
import {WidgetProps} from "@/app/_components/layout/WidgetTypes";

/** Custom dashboard widget rendering Multi-Year Operational Analytics & Uptime SLAs (#159). */
export default function OperationalAnalyticsWidget(_props: WidgetProps) {
    const nodes = useSelector(selectNodes);
    const laneMap = useSelector(selectLaneMap);
    const {activeViewKey, scopedHref} = useContext(DataSourceContext);

    const laneUidsByNodeId = useMemo(() => {
        if (!activeViewKey) return undefined;
        const map = new Map<string, string[]>();
        for (const node of nodes ?? []) {
            const uids = Array.from(laneMap.values())
                .filter((lane) => lane.parentNode?.id === node.id)
                .map((lane) => lane.laneSystem?.properties?.properties?.uid)
                .filter((uid): uid is string => typeof uid === "string");
            if (uids.length > 0) {
                map.set(node.id, uids);
            }
        }
        return map;
    }, [activeViewKey, laneMap, nodes]);

    const reportHref = scopedHref
        ? scopedHref("/report?reportType=OPERATIONAL_ANALYTICS")
        : "/report?reportType=OPERATIONAL_ANALYTICS";

    return (
        <Box
            data-testid="widget-operational-analytics"
            sx={{
                height: "100%",
                overflowY: "auto",
                minInlineSize: 0,
                p: 1,
            }}
        >
            <OperationalAnalyticsPanel
                nodes={nodes}
                laneUidsByNodeId={laneUidsByNodeId}
                reportHref={reportHref}
                compact
            />
        </Box>
    );
}
