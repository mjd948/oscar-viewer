"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { IconButton, TextField, TextFieldProps, Typography, useTheme } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';

const AdminDialogContainerContext = createContext<HTMLElement | null>(null);

/**
 * Returns the active native top-layer {@code <dialog>} element when rendered
 * inside an {@link AdminDialog}, or {@code null} outside a dialog. Pass this to
 * MUI {@code slotProps={{ select: { MenuProps: { container: dialogContainer ?? undefined } } }}}
 * so dropdown popovers mount inside the browser top layer above the dialog
 * backdrop without being clipped by scrollable modal bodies.
 */
export function useAdminDialogContainer(): HTMLElement | null {
    return useContext(AdminDialogContainerContext);
}

/**
 * Merges the active top-layer {@code <dialog>} container into MUI v9
 * {@code TextField} {@code slotProps.select.MenuProps} while preserving all
 * sibling slot props (such as {@code htmlInput} test IDs or custom menu props).
 */
export function mergeAdminDialogSelectSlotProps(
    slotProps: TextFieldProps['slotProps'],
    dialogContainer: HTMLElement | null,
): TextFieldProps['slotProps'] {
    if (!dialogContainer) {
        return slotProps;
    }
    const existingSelect = slotProps?.select;
    if (typeof existingSelect === 'function') {
        return {
            ...slotProps,
            select: (ownerState) => {
                const resolved = existingSelect(ownerState);
                return {
                    ...resolved,
                    MenuProps: {
                        ...resolved?.MenuProps,
                        container: resolved?.MenuProps?.container ?? dialogContainer,
                    },
                };
            },
        };
    }
    return {
        ...slotProps,
        select: {
            ...existingSelect,
            MenuProps: {
                ...existingSelect?.MenuProps,
                container: existingSelect?.MenuProps?.container ?? dialogContainer,
            },
        },
    };
}

/**
 * Drop-in replacement for MUI {@code <TextField select>} inside an {@link AdminDialog}
 * that mounts the Popover menu into the active top-layer {@code <dialog>} container.
 */
export function AdminDialogSelect({ slotProps, ...rest }: TextFieldProps) {
    const dialogContainer = useAdminDialogContainer();
    return (
        <TextField
            select
            {...rest}
            slotProps={mergeAdminDialogSelectSlotProps(slotProps, dialogContainer)}
        />
    );
}

export interface AdminDialogProps {
    open: boolean;
    title: string;
    onClose: () => void;
    dirty?: boolean;
    confirmDiscardMessage?: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
    testId?: string;
    closeAriaLabel?: string;
}

function useIsCoachDocked(): boolean {
    const [docked, setDocked] = useState<boolean>(() =>
        typeof document !== 'undefined' && document.documentElement.dataset.oscarCoachDocked === 'true',
    );
    useEffect(() => {
        if (typeof document === 'undefined') return;
        const root = document.documentElement;
        const sync = () => setDocked(root.dataset.oscarCoachDocked === 'true');
        sync();
        if (typeof MutationObserver === 'undefined') return;
        const observer = new MutationObserver(sync);
        observer.observe(root, { attributes: true, attributeFilter: ['data-oscar-coach-docked'] });
        return () => observer.disconnect();
    }, []);
    return docked;
}

/**
 * Accessible native HTML {@code <dialog>} shell following Modern Web Guidance:
 * top-layer {@code showModal()} in normal/production sessions, and non-modal
 * workspace-scoped {@code show()} when the desktop Training Coach is docked
 * side-by-side so the Coach remains fully interactive and undimmed.
 */
export default function AdminDialog({
    open,
    title,
    onClose,
    dirty = false,
    confirmDiscardMessage,
    children,
    footer,
    testId,
    closeAriaLabel = 'Close dialog',
}: AdminDialogProps) {
    const [dialogEl, setDialogEl] = useState<HTMLDialogElement | null>(null);
    const mouseDownTargetRef = useRef<EventTarget | null>(null);
    const dialogCallbackRef = useCallback((node: HTMLDialogElement | null) => {
        setDialogEl(node);
    }, []);
    const titleId = useId();
    const theme = useTheme();
    const coachDocked = useIsCoachDocked();

    const requestClose = useCallback(() => {
        if (dirty && confirmDiscardMessage && typeof window !== 'undefined') {
            if (!window.confirm(confirmDiscardMessage)) {
                return;
            }
        }
        onClose();
    }, [confirmDiscardMessage, dirty, onClose]);

    useEffect(() => {
        const el = dialogEl;
        if (!el) return;
        if (open) {
            if (coachDocked) {
                if (el.open) {
                    el.close();
                }
                try {
                    el.show();
                } catch {
                    el.setAttribute('open', '');
                }
            } else {
                if (el.open) {
                    el.close();
                }
                try {
                    el.showModal();
                } catch {
                    el.setAttribute('open', '');
                }
            }
        } else if (el.open) {
            el.close();
        }
    }, [open, dialogEl, coachDocked]);

    useEffect(() => {
        if (!open || !coachDocked || typeof window === 'undefined') return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            if (dialogEl?.querySelector('.MuiPopover-root')) {
                return;
            }
            event.preventDefault();
            requestClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, coachDocked, dialogEl, requestClose]);

    const handleCancel = (event: React.SyntheticEvent<HTMLDialogElement>) => {
        event.preventDefault();
        // If a nested MUI Select/Popover menu is open inside this top-layer <dialog>,
        // let Escape close only the dropdown menu without dismissing the parent modal.
        if (dialogEl?.querySelector('.MuiPopover-root')) {
            return;
        }
        requestClose();
    };

    const handleBackdropMouseDown = (event: React.MouseEvent<HTMLDialogElement>) => {
        mouseDownTargetRef.current = event.target;
    };

    const handleBackdropClick = (event: React.MouseEvent<HTMLDialogElement>) => {
        const startedOnBackdrop = mouseDownTargetRef.current === dialogEl;
        mouseDownTargetRef.current = null;
        if (!startedOnBackdrop || event.target !== dialogEl || dirty) {
            return;
        }
        // Only dismiss when the pointer landed outside the dialog content box (on ::backdrop),
        // never when a child control (such as a MUI Select opening a Popover on mousedown)
        // shifts mouseup onto a sibling backdrop and causes the browser to dispatch click on <dialog>.
        const rect = dialogEl.getBoundingClientRect();
        const outsideBox =
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom;
        if (outsideBox) {
            onClose();
        }
    };

    if (!open) {
        return null;
    }

    const dialogStyle = {
        ...(coachDocked
            ? {}
            : {
                  position: 'fixed',
                  inset: 0,
                  margin: 'auto',
              }),
        '--oscar-admin-dialog-bg': theme.palette.background.paper,
        '--oscar-admin-dialog-fg': theme.palette.text.primary,
    } as React.CSSProperties;

    return (
        <>
            {coachDocked && (
                <div
                    className="oscar-admin-dialog-docked-backdrop"
                    data-testid={testId ? `${testId}-docked-backdrop` : 'admin-dialog-docked-backdrop'}
                    aria-hidden="true"
                    onClick={() => {
                        if (!dirty) {
                            onClose();
                        }
                    }}
                />
            )}
            <dialog
                ref={dialogCallbackRef}
                className={coachDocked ? 'oscar-admin-dialog is-coach-docked' : 'oscar-admin-dialog'}
                aria-labelledby={titleId}
                data-testid={testId}
                data-coach-docked={coachDocked ? 'true' : undefined}
                style={dialogStyle}
                onCancel={handleCancel}
                onMouseDown={handleBackdropMouseDown}
                onClick={handleBackdropClick}
            >
                <AdminDialogContainerContext.Provider value={dialogEl}>
                    <div className="oscar-admin-dialog-inner">
                        <div className="oscar-admin-dialog-header">
                            <Typography id={titleId} variant="h6" component="h2" sx={{
                                fontWeight: 700
                            }}>
                                {title}
                            </Typography>
                            <IconButton
                                type="button"
                                size="small"
                                onClick={requestClose}
                                aria-label={closeAriaLabel}
                                sx={{ minInlineSize: 40, minBlockSize: 40 }}
                            >
                                <CloseRoundedIcon fontSize="small" aria-hidden="true" />
                            </IconButton>
                        </div>
                        <div className="oscar-admin-dialog-body">{children}</div>
                        {footer && <div className="oscar-admin-dialog-footer">{footer}</div>}
                    </div>
                </AdminDialogContainerContext.Provider>
            </dialog>
        </>
    );
}
