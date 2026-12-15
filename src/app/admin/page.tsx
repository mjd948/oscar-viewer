"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { useCallback, useContext } from 'react';
import AdminWorkspace from '@/app/_components/admin/AdminWorkspace';
import { DataSourceContext } from '@/app/contexts/DataSourceContext';

export default function AdminPage() {
    const dataSourceCtx = useContext(DataSourceContext);
    const handleDataChanged = useCallback(() => {
        void dataSourceCtx?.refreshDiscovery?.();
    }, [dataSourceCtx]);
    return <AdminWorkspace onDataChanged={handleDataChanged} />;
}
