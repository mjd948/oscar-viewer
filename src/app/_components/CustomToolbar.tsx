"use client";

import React, { useId, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  type ButtonProps,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
} from "@mui/material";
import {
  ColumnsPanelTrigger,
  FilterPanelTrigger,
  type GridDensity,
  gridDensitySelector,
  type GridSlotProps,
  Toolbar,
  ToolbarButton,
  ToolbarRoot,
  useGridApiContext,
  useGridSelector,
} from "@mui/x-data-grid";
import ViewColumnOutlinedIcon from "@mui/icons-material/ViewColumnOutlined";
import FilterListRoundedIcon from "@mui/icons-material/FilterListRounded";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import BookmarksOutlinedIcon from "@mui/icons-material/BookmarksOutlined";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import DoneAllOutlinedIcon from "@mui/icons-material/DoneAllOutlined";
import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import MarkEmailReadOutlinedIcon from "@mui/icons-material/MarkEmailReadOutlined";
import MarkEmailUnreadOutlinedIcon from "@mui/icons-material/MarkEmailUnreadOutlined";
import PriorityHighRoundedIcon from "@mui/icons-material/PriorityHighRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import DensityMediumRoundedIcon from "@mui/icons-material/DensityMediumRounded";
import DensitySmallRoundedIcon from "@mui/icons-material/DensitySmallRounded";
import DensityLargeRoundedIcon from "@mui/icons-material/DensityLargeRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { AlarmTimeWindowPreset } from "@/lib/data/oscar/EventTableRequests";

export interface ToolbarTimeWindowOption {
  value: AlarmTimeWindowPreset;
  label: string;
}

export interface CustomToolbarProps {
  activeFilterCount?: number;
  hideClientFilterButton?: boolean;
  selectedCount?: number;
  rowCount?: number;
  allFilteredSelected?: boolean;
  unreadOnly?: boolean;
  sortByTimeOnly?: boolean;
  timeWindowPreset?: AlarmTimeWindowPreset;
  timeWindowOptions?: readonly ToolbarTimeWindowOption[];
  timeWindowGroupLabel?: string;
  unreadOnlyLabel?: string;
  sortByPriorityLabel?: string;
  sortByTimeOnlyLabel?: string;
  sortOrderGroupLabel?: string;
  filterLabel?: string;
  savedQueriesLabel?: string;
  savedQueryCount?: number;
  resetQueryLabel?: string;
  hasActiveQuery?: boolean;
  selectAllFilteredLabel?: string;
  clearSelectionLabel?: string;
  bulkAdjudicateLabel?: string;
  acknowledgeSelectedLabel?: string;
  acknowledgeAllLabel?: string;
  onOpenFilters?: () => void;
  onOpenSavedQueries?: (anchor: HTMLElement) => void;
  onResetQuery?: () => void;
  onToggleUnreadOnly?: () => void;
  onSelectSortByPriority?: () => void;
  onToggleSortByTimeOnly?: () => void;
  onSelectTimeWindowPreset?: (preset: AlarmTimeWindowPreset) => void;
  onSelectAllFiltered?: () => void;
  onClearSelection?: () => void;
  onBulkAdjudicate?: () => void;
  onAcknowledgeSelected?: () => void;
  onAcknowledgeAll?: () => void;
}

declare module "@mui/x-data-grid" {
  interface ToolbarPropsOverrides extends CustomToolbarProps {}
}

const toolbarRootSx = {
  display: "flex",
  flexWrap: "wrap",
  rowGap: 0.5,
  columnGap: 1,
  justifyContent: "space-between",
  alignItems: "center",
  minHeight: "auto",
  py: 0.5,
  paddingInline: "1em",
  borderBottom: "none",
} as const;

const toolbarGroupSx = {
  flexWrap: "wrap",
  alignItems: "center",
} as const;

const timeWindowGroupSx = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  flexWrap: "wrap",
  minInlineSize: 0,
} as const;

const toggleButtonSx = {
  textTransform: "none",
  minInlineSize: "24px",
  minBlockSize: "24px",
  px: 1,
  py: 0.25,
  borderRadius: 1,
  border: "1px solid",
  borderColor: "divider",
  color: "text.primary",
  bgcolor: "transparent",
  "@media (pointer: coarse)": {
    minBlockSize: "44px",
    minInlineSize: "44px",
  },
  "&[aria-pressed='true']": {
    bgcolor: "primary.main",
    color: "primary.contrastText",
    borderColor: "primary.dark",
    boxShadow: "inset 0 0 0 1px currentColor",
    fontWeight: 700,
    "@media (hover: hover)": {
      "&:hover": {
        bgcolor: "primary.dark",
      },
    },
    "@media (forced-colors: active)": {
      bgcolor: "Highlight",
      color: "HighlightText",
      borderColor: "Highlight",
    },
  },
} as const;

const separatorSx = {
  alignSelf: "stretch",
  my: 0.5,
  mx: 0.25,
  borderInlineStart: "1px solid",
  borderColor: "divider",
} as const;

const densityCheckSlotSx = {
  minWidth: 28,
} as const;

interface ToolbarActionButtonProps extends Omit<ButtonProps, "size" | "type"> {
  "data-testid"?: string;
}

/**
 * Registers every custom toolbar action with MUI X v9's ToolbarContext roving
 * tabindex so keyboard operators navigate the entire toolbar with a single Tab
 * stop plus ArrowLeft/ArrowRight/Home/End (auto-mirrored in RTL).
 */
const ToolbarActionButton = React.forwardRef<HTMLButtonElement, ToolbarActionButtonProps>(
  function ToolbarActionButton(
    {
      children,
      color,
      startIcon,
      sx,
      onClick,
      disabled,
      id,
      "aria-label": ariaLabel,
      "aria-pressed": ariaPressed,
      "aria-haspopup": ariaHaspopup,
      "aria-expanded": ariaExpanded,
      "aria-controls": ariaControls,
      "data-testid": dataTestId,
      ...rest
    },
    ref,
  ) {
    return (
      <ToolbarButton
        ref={ref}
        disabled={disabled}
        onClick={onClick as GridSlotProps["baseIconButton"]["onClick"]}
        render={(tbProps) => {
          const { color: _tbColor, size: _tbSize, ...rovingProps } = tbProps;
          return (
            <Button
              {...rovingProps}
              {...rest}
              id={id}
              type="button"
              size="small"
              color={color}
              startIcon={startIcon}
              aria-label={ariaLabel}
              aria-pressed={ariaPressed}
              aria-haspopup={ariaHaspopup}
              aria-expanded={ariaExpanded}
              aria-controls={ariaControls}
              data-testid={dataTestId}
              sx={sx}
            >
              {children}
            </Button>
          );
        }}
      />
    );
  },
);

export default function CustomToolbar({
  activeFilterCount = 0,
  hideClientFilterButton = false,
  selectedCount = 0,
  rowCount = 0,
  allFilteredSelected = false,
  unreadOnly = false,
  sortByTimeOnly = false,
  timeWindowPreset,
  timeWindowOptions,
  timeWindowGroupLabel = "Alarm time window",
  unreadOnlyLabel = "Unread only",
  sortByPriorityLabel = "Priority",
  sortByTimeOnlyLabel = "Newest first",
  sortOrderGroupLabel = "Event sort order",
  filterLabel = "Filters",
  savedQueriesLabel = "Saved Queries",
  savedQueryCount = 0,
  resetQueryLabel = "Reset Query",
  hasActiveQuery = false,
  selectAllFilteredLabel = "Select all filtered",
  clearSelectionLabel = "Clear selection",
  bulkAdjudicateLabel = "Bulk adjudicate",
  acknowledgeSelectedLabel = "Acknowledge selected",
  acknowledgeAllLabel = "Acknowledge all",
  onOpenFilters,
  onOpenSavedQueries,
  onResetQuery,
  onToggleUnreadOnly,
  onSelectSortByPriority,
  onToggleSortByTimeOnly,
  onSelectTimeWindowPreset,
  onSelectAllFiltered,
  onClearSelection,
  onBulkAdjudicate,
  onAcknowledgeSelected,
  onAcknowledgeAll,
}: GridSlotProps["toolbar"]) {
  const apiRef = useGridApiContext();
  const density = useGridSelector(apiRef, gridDensitySelector);
  const [densityMenuOpen, setDensityMenuOpen] = useState(false);
  const densityButtonRef = useRef<HTMLButtonElement>(null);
  const densityButtonId = useId();
  const densityMenuId = useId();

  const columnsLabel = apiRef.current?.getLocaleText("toolbarColumns") || "Columns";
  const clientFilterLabel = apiRef.current?.getLocaleText("toolbarFilters") || "Filters";
  const rawFilterShow = apiRef.current?.getLocaleText("toolbarFiltersTooltipShow");
  const rawFilterHide = apiRef.current?.getLocaleText("toolbarFiltersTooltipHide");
  const filterTooltipShow = typeof rawFilterShow === "string" ? rawFilterShow : "Show filters";
  const filterTooltipHide = typeof rawFilterHide === "string" ? rawFilterHide : "Hide filters";
  const densityLabel = apiRef.current?.getLocaleText("toolbarDensity") || "Density";
  const densityOptions: ReadonlyArray<{ value: GridDensity; label: string }> = [
    {
      value: "compact",
      label: apiRef.current?.getLocaleText("toolbarDensityCompact") || "Compact",
    },
    {
      value: "standard",
      label: apiRef.current?.getLocaleText("toolbarDensityStandard") || "Standard",
    },
    {
      value: "comfortable",
      label: apiRef.current?.getLocaleText("toolbarDensityComfortable") || "Comfortable",
    },
  ];

  const DensityIcon =
    density === "compact"
      ? DensitySmallRoundedIcon
      : density === "comfortable"
        ? DensityLargeRoundedIcon
        : DensityMediumRoundedIcon;

  const handleSelectDensity = (nextDensity: GridDensity) => {
    apiRef.current?.setDensity(nextDensity);
    setDensityMenuOpen(false);
  };

  return (
    <Toolbar render={<ToolbarRoot sx={toolbarRootSx} />}>
      <Stack direction="row" spacing={0.5} sx={toolbarGroupSx}>
        <ColumnsPanelTrigger
          render={(triggerProps) => (
            <ToolbarButton
              {...(triggerProps as GridSlotProps["baseIconButton"])}
              render={(tbProps) => {
                const { color: _tbColor, size: _tbSize, ...buttonProps } = tbProps;
                return (
                  <Button
                    {...buttonProps}
                    type="button"
                    size="small"
                    startIcon={<ViewColumnOutlinedIcon fontSize="small" aria-hidden="true" />}
                  >
                    {columnsLabel}
                  </Button>
                );
              }}
            />
          )}
        />
        {onOpenFilters ? (
          <ToolbarActionButton
            startIcon={
              <Badge color="primary" badgeContent={activeFilterCount}>
                <FilterAltOutlinedIcon fontSize="small" aria-hidden="true" />
              </Badge>
            }
            onClick={onOpenFilters}
          >
            {filterLabel}
          </ToolbarActionButton>
        ) : !hideClientFilterButton ? (
          <FilterPanelTrigger
            render={(triggerProps, state) => (
              <ToolbarButton
                {...(triggerProps as GridSlotProps["baseIconButton"])}
                render={(tbProps) => {
                  const { color: _tbColor, size: _tbSize, ...buttonProps } = tbProps;
                  return (
                    <Button
                      {...buttonProps}
                      type="button"
                      size="small"
                      aria-label={state.open ? filterTooltipHide : filterTooltipShow}
                      startIcon={
                        <Badge color="primary" badgeContent={state.filterCount}>
                          <FilterListRoundedIcon fontSize="small" aria-hidden="true" />
                        </Badge>
                      }
                    >
                      {clientFilterLabel}
                    </Button>
                  );
                }}
              />
            )}
          />
        ) : null}
        {onOpenSavedQueries && (
          <ToolbarActionButton
            startIcon={
              <Badge color="primary" badgeContent={savedQueryCount}>
                <BookmarksOutlinedIcon fontSize="small" aria-hidden="true" />
              </Badge>
            }
            onClick={(event) => onOpenSavedQueries(event.currentTarget)}
            data-testid="saved-queries-btn"
          >
            {savedQueriesLabel}
          </ToolbarActionButton>
        )}
        {hasActiveQuery && onResetQuery && (
          <ToolbarActionButton
            startIcon={<RestartAltRoundedIcon fontSize="small" aria-hidden="true" />}
            onClick={onResetQuery}
            data-testid="reset-event-query-btn"
          >
            {resetQueryLabel}
          </ToolbarActionButton>
        )}
        <ToolbarActionButton
          ref={densityButtonRef}
          id={densityButtonId}
          aria-haspopup="menu"
          aria-expanded={densityMenuOpen ? "true" : undefined}
          aria-controls={densityMenuOpen ? densityMenuId : undefined}
          startIcon={<DensityIcon fontSize="small" aria-hidden="true" />}
          onClick={() => setDensityMenuOpen((open) => !open)}
          data-testid="toolbar-density-btn"
        >
          {densityLabel}
        </ToolbarActionButton>
        <Menu
          id={densityMenuId}
          anchorEl={densityButtonRef.current}
          open={densityMenuOpen}
          onClose={() => setDensityMenuOpen(false)}
          slotProps={{
            list: {
              "aria-labelledby": densityButtonId,
              dense: true,
            },
          }}
        >
          {densityOptions.map((option) => (
            <MenuItem
              key={option.value}
              selected={density === option.value}
              onClick={() => handleSelectDensity(option.value)}
              data-testid={`toolbar-density-${option.value}`}
            >
              <ListItemIcon sx={densityCheckSlotSx}>
                {density === option.value ? (
                  <CheckRoundedIcon fontSize="small" aria-hidden="true" />
                ) : null}
              </ListItemIcon>
              <ListItemText>{option.label}</ListItemText>
            </MenuItem>
          ))}
        </Menu>
        {(onToggleUnreadOnly || onToggleSortByTimeOnly) && (
          <>
            <Box component="span" role="separator" aria-orientation="vertical" sx={separatorSx} />
            {onToggleUnreadOnly && (
              <ToolbarActionButton
                aria-pressed={Boolean(unreadOnly)}
                startIcon={<MarkEmailUnreadOutlinedIcon fontSize="small" aria-hidden="true" />}
                onClick={onToggleUnreadOnly}
                data-testid="toolbar-unread-only"
                sx={toggleButtonSx}
              >
                {unreadOnlyLabel}
              </ToolbarActionButton>
            )}
            {onToggleSortByTimeOnly && (
              <Box
                role="group"
                aria-label={sortOrderGroupLabel}
                data-testid="toolbar-sort-mode-group"
                sx={timeWindowGroupSx}
              >
                <ToolbarActionButton
                  aria-pressed={!sortByTimeOnly}
                  startIcon={<PriorityHighRoundedIcon fontSize="small" aria-hidden="true" />}
                  onClick={() => {
                    if (onSelectSortByPriority) {
                      onSelectSortByPriority();
                    } else if (sortByTimeOnly) {
                      onToggleSortByTimeOnly();
                    }
                  }}
                  data-testid="toolbar-sort-priority"
                  sx={toggleButtonSx}
                >
                  {sortByPriorityLabel}
                </ToolbarActionButton>
                <ToolbarActionButton
                  aria-pressed={Boolean(sortByTimeOnly)}
                  startIcon={<ScheduleRoundedIcon fontSize="small" aria-hidden="true" />}
                  onClick={onToggleSortByTimeOnly}
                  data-testid="toolbar-sort-time-only"
                  sx={toggleButtonSx}
                >
                  {sortByTimeOnlyLabel}
                </ToolbarActionButton>
              </Box>
            )}
          </>
        )}
        {onSelectTimeWindowPreset && timeWindowOptions && timeWindowOptions.length > 0 && (
          <>
            <Box component="span" role="separator" aria-orientation="vertical" sx={separatorSx} />
            <Box
              role="group"
              aria-label={timeWindowGroupLabel}
              data-testid="toolbar-time-window-group"
              sx={timeWindowGroupSx}
            >
              {timeWindowOptions.map((option) => (
                <ToolbarActionButton
                  key={option.value}
                  aria-pressed={timeWindowPreset === option.value}
                  onClick={() => onSelectTimeWindowPreset(option.value)}
                  data-testid={`toolbar-time-window-${option.value}`}
                  sx={toggleButtonSx}
                >
                  {option.label}
                </ToolbarActionButton>
              ))}
            </Box>
          </>
        )}
      </Stack>
      <Stack direction="row" spacing={0.5} sx={toolbarGroupSx}>
        {selectedCount > 0 && (
          <ToolbarActionButton onClick={onClearSelection}>
            {clearSelectionLabel}
          </ToolbarActionButton>
        )}
        {rowCount > 0 && !allFilteredSelected && (
          <ToolbarActionButton
            startIcon={<DoneAllOutlinedIcon fontSize="small" aria-hidden="true" />}
            onClick={onSelectAllFiltered}
          >
            {selectAllFilteredLabel}
          </ToolbarActionButton>
        )}
        {onAcknowledgeSelected && selectedCount > 0 && (
          <ToolbarActionButton
            startIcon={<MarkEmailReadOutlinedIcon fontSize="small" aria-hidden="true" />}
            onClick={onAcknowledgeSelected}
            data-testid="toolbar-acknowledge-selected"
          >
            {acknowledgeSelectedLabel}
          </ToolbarActionButton>
        )}
        {onAcknowledgeAll && rowCount > 0 && (
          <ToolbarActionButton
            startIcon={<MarkEmailReadOutlinedIcon fontSize="small" aria-hidden="true" />}
            onClick={onAcknowledgeAll}
            data-testid="toolbar-acknowledge-all"
          >
            {acknowledgeAllLabel}
          </ToolbarActionButton>
        )}
        {selectedCount > 0 && (
          <ToolbarActionButton
            color="success"
            startIcon={<GavelOutlinedIcon fontSize="small" aria-hidden="true" />}
            onClick={onBulkAdjudicate}
          >
            {bulkAdjudicateLabel}
          </ToolbarActionButton>
        )}
      </Stack>
    </Toolbar>
  );
}
