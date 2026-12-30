/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from 'react';
import { Button, Dialog, DialogContent, DialogTitle, ThemeProvider } from '@mui/material';
import { getTheme } from '../../src/app/style/theme';
import OverflowTabs, { OverflowTabItem } from '../../src/app/_components/common/OverflowTabs';

const SAMPLE_TABS: OverflowTabItem<string>[] = [
    { value: 'overview', label: 'Overview & Status', testId: 'demo-tab-overview' },
    { value: 'alarms', label: 'Alarm Processing', testId: 'demo-tab-alarms' },
    { value: 'reports', label: 'Streaming Reports', testId: 'demo-tab-reports' },
    { value: 'diagnostics', label: 'Predictive Diagnostics', testId: 'demo-tab-diagnostics' },
    { value: 'federation', label: 'Multi-Site Federation', testId: 'demo-tab-federation' },
    { value: 'security', label: 'Security & Certificates', testId: 'demo-tab-security' },
];

describe('OverflowTabs shared component (modern-web-guidance: tabs Strategy 2 + menu)', () => {
    it('renders inside a MUI Dialog, opens popover above dialog, closes only the menu on Escape, and selects overflowed tabs cleanly', () => {
        cy.viewport(560, 720);

        const DialogHarness = () => {
            const [open, setOpen] = React.useState(true);
            const [tab, setTab] = React.useState('overview');

            return (
                <ThemeProvider theme={getTheme('dark')}>
                    <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
                        <DialogTitle data-testid="demo-dialog-title">Dialog Tabs Test</DialogTitle>
                        <OverflowTabs
                            items={SAMPLE_TABS}
                            value={tab}
                            onChange={setTab}
                            ariaLabel="Dialog sections"
                            moreButtonTestId="demo-more-btn"
                            moreMenuTestId="demo-more-menu"
                            moreItemTestIdPrefix="demo-more-item"
                            recheckKey={open}
                        />
                        <DialogContent>
                            <div data-testid="demo-active-panel">{tab}</div>
                            <Button data-testid="demo-after-btn">After Tabs</Button>
                        </DialogContent>
                    </Dialog>
                </ThemeProvider>
            );
        };

        cy.mount(<DialogHarness />);

        cy.get('[data-testid="demo-dialog-title"]').should('be.visible');
        cy.get('[data-testid="demo-more-btn"]')
            .should('be.visible')
            .and('contain.text', 'More (')
            .and('contain.text', '▾');
        cy.get('[data-testid="demo-tab-security"]').should('not.be.visible');

        // Keyboard ArrowDown opens overflow popover above MUI Dialog and enters first overflowed item
        cy.get('[data-testid="demo-more-btn"]').focus().type('{downarrow}');
        cy.get('[data-testid="demo-more-menu"]').should('be.visible');
        cy.focused().should('have.attr', 'data-testid').and('match', /^demo-more-item-/);

        // Escape must close ONLY the overflow popover and NOT dismiss the parent MUI Dialog
        cy.focused().type('{esc}');
        cy.get('[data-testid="demo-more-menu"]').should('not.be.visible');
        cy.get('[data-testid="demo-dialog-title"]').should('be.visible');
        cy.focused().should('have.attr', 'data-testid', 'demo-more-btn');

        // Re-open via click and activate the final overflowed tab ("Security & Certificates")
        cy.get('[data-testid="demo-more-btn"]').click();
        cy.get('[data-testid="demo-more-item-security"]').should('be.visible').click();
        cy.get('[data-testid="demo-active-panel"]').should('have.text', 'security');
        cy.get('[data-testid="demo-tab-security"]')
            .should('be.visible')
            .and('have.attr', 'aria-selected', 'true');
        cy.focused().should('have.attr', 'data-testid', 'demo-tab-security');
    });

    it('hides the overflow trigger on wide viewports and reveals it dynamically when resized narrow', () => {
        cy.viewport(1400, 720);

        const ResizeHarness = () => {
            const [tab, setTab] = React.useState('overview');
            return (
                <ThemeProvider theme={getTheme('light')}>
                    <OverflowTabs
                        items={SAMPLE_TABS}
                        value={tab}
                        onChange={setTab}
                        ariaLabel="Console sections"
                        moreButtonTestId="resize-more-btn"
                        moreMenuTestId="resize-more-menu"
                        moreItemTestIdPrefix="resize-more-item"
                    />
                </ThemeProvider>
            );
        };

        cy.mount(<ResizeHarness />);

        cy.get('[data-testid="demo-tab-security"]').should('be.visible');
        cy.get('[data-testid="resize-more-btn"]').should('not.be.visible').and('have.attr', 'hidden');

        // Shrink viewport -> trigger appears and lists clipped tabs
        cy.viewport(520, 720);
        cy.get('[data-testid="resize-more-btn"]').should('be.visible').click();
        cy.get('[data-testid="resize-more-item-security"]').should('be.visible');

        // Grow viewport back wide -> popover closes and trigger hides automatically
        cy.viewport(1400, 720);
        cy.get('[data-testid="resize-more-btn"]').should('not.be.visible').and('have.attr', 'hidden');
        cy.get('[data-testid="resize-more-menu"]').should('not.be.visible');
    });
});
