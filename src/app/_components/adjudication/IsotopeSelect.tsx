"use client";

import {
    Checkbox,
    FormControl,
    InputLabel,
    ListItemText,
    ListSubheader,
    MenuItem,
    Select,
    SelectChangeEvent,
} from '@mui/material';
import {useId} from 'react';
import {useLanguage} from '@/app/contexts/LanguageContext';

export interface IsotopeGroupDefinition {
    id: "norm" | "medical" | "industrial" | "snm" | "other";
    labelKey: string;
    items: readonly string[];
}

export const isotopeGroups: readonly IsotopeGroupDefinition[] = [
    {
        id: "norm",
        labelKey: "isotopeGroupNorm",
        items: ["Potassium", "Radium", "Thorium"],
    },
    {
        id: "medical",
        labelKey: "isotopeGroupMedical",
        items: [
            "Technetium",
            "Iodine131",
            "Iodine123",
            "Fluorine",
            "Gallium",
            "Indium",
            "Palladium",
            "Xenon",
        ],
    },
    {
        id: "industrial",
        labelKey: "isotopeGroupIndustrial",
        items: [
            "Americium",
            "Barium",
            "Bismuth",
            "Californium",
            "Cesium134",
            "Cesium137",
            "Cobalt57",
            "Cobalt60",
            "Europium152",
            "Iridium",
            "Manganese",
            "Selenium",
            "Sodium",
            "Strontium",
        ],
    },
    {
        id: "snm",
        labelKey: "isotopeGroupSnm",
        items: [
            "Uranium235",
            "Uranium233",
            "Uranium238",
            "Plutonium",
            "Neptunium",
        ],
    },
    {
        id: "other",
        labelKey: "isotopeGroupOther",
        items: ["Unknown"],
    },
];

export const isotopeChoices: string[] = isotopeGroups.flatMap((group) => [...group.items]);

const VALID_ISOTOPE_SET = new Set<string>(isotopeChoices);

export default function IsotopeSelect(props: {
  onSelect: (value: string[]) => void, // Return selected value
  isotopeValue: string[]
}) {
  const {t} = useLanguage();
  const selectLabelId = useId();
  const selectInputId = useId();

  const handleChange = (event: SelectChangeEvent<string[]>) => {
      const {target: {value}} = event;
      const rawValues = typeof value === 'string' ? value.split(', ') : value;
      const cleaned = Array.from(
          new Set(
              (Array.isArray(rawValues) ? rawValues : []).filter(
                  (entry): entry is string => typeof entry === 'string' && VALID_ISOTOPE_SET.has(entry),
              ),
          ),
      );

      // Keep "Unknown" mutually exclusive with named isotopes in both directions:
      // selecting "Unknown" clears named isotopes, and selecting a named isotope
      // while "Unknown" was previously active replaces "Unknown".
      const hadUnknown = props.isotopeValue.includes('Unknown');
      const hasUnknown = cleaned.includes('Unknown');
      if (hasUnknown && cleaned.length > 1) {
          if (hadUnknown) {
              props.onSelect(cleaned.filter((entry) => entry !== 'Unknown'));
          } else {
              props.onSelect(['Unknown']);
          }
          return;
      }

      if (hasUnknown) {
          props.onSelect(['Unknown']);
      } else {
          props.onSelect(cleaned);
      }
  };

  return (
      <FormControl size="small" fullWidth>
        <InputLabel id={selectLabelId}>{t('isotope')}</InputLabel>
        <Select<string[]>
            labelId={selectLabelId}
            label={t('isotope')}
            variant="outlined"
            id={selectInputId}
            data-testid="adjudication-isotope-select"
            multiple
            value={props.isotopeValue}
            onChange={handleChange}
            renderValue={(selected) => selected.map((item) => t(`isotope.${item}`)).join(', ')}
            MenuProps={{
              slotProps: {
                list: {
                  style: {
                    maxHeight: 340
                  }
                }
              }
            }}
            autoWidth
            style={{ minWidth: "8em" }}
            sx={{
              color: "text.primary",
              "& .MuiOutlinedInput-notchedOutline": {
                borderColor: "inherit",
              },
              "&.MuiOutlinedInput-notchedOutline": { border: 1 },
              "&.MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline":
                  {
                    border: 2,
                    borderRadius: "10px"
                  },
              "&.MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline":
                  {
                    border: 2,
                  },
            }}
        >
            {isotopeGroups.flatMap((group) => [
                <ListSubheader
                    key={`group-${group.id}`}
                    data-testid={`isotope-group-${group.id}`}
                    onClick={(event) => event.stopPropagation()}
                    sx={{
                        fontWeight: 700,
                        fontSize: "0.75rem",
                        letterSpacing: "0.04em",
                        textTransform: "uppercase",
                        lineHeight: "30px",
                        bgcolor: "background.paper",
                        color: "text.secondary",
                        borderBottom: "1px solid",
                        borderColor: "divider",
                    }}
                >
                    {t(group.labelKey)}
                </ListSubheader>,
                ...group.items.map((item) => (
                    <MenuItem key={item} value={item} data-testid={`isotope-option-${item}`}>
                        <Checkbox checked={props.isotopeValue.includes(item)} size="small" />
                        <ListItemText primary={t(`isotope.${item}`)}/>
                    </MenuItem>
                )),
            ])}
        </Select>
      </FormControl>
  );
}
