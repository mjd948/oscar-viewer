import { PaletteMode, Direction } from "@mui/material";
import { createTheme, responsiveFontSizes } from "@mui/material/styles";
import '@mui/material/Paper';

// When using TypeScript 4.x and above
import type {} from "@mui/x-data-grid/themeAugmentation";

declare module "@mui/material/styles" {
  interface Palette {
    errorHighlight: string;
    secondaryHighlight: string;
    infoHighlight: string;
    successHighlight: string;
  }
  interface PaletteOptions {
    errorHighlight: string;
    secondaryHighlight: string;
    infoHighlight: string;
    successHighlight: string;
  }
}
declare module "@mui/material/Paper" {
  interface PaperPropsVariantOverrides {
    dynamic: true;
  }
}

export const getTheme = (mode: PaletteMode, direction: Direction = "ltr") => {
  const isDark = mode === "dark";
  let theme = createTheme({
    direction,
    breakpoints: {
      values: {
        xs: 0, // Phones
        sm: 600,
        md: 900, // Tablets
        lg: 1200, // Small laptops
        xl: 1536,
      },
    },
    palette: {
      mode,
      errorHighlight: "#D32F2F4D",
      secondaryHighlight: "#9C27B04D",
      infoHighlight: "#2196F34D",
      successHighlight: isDark ? "#2E7D324D" : "#C1D8C2",
      DataGrid: {
        bg: isDark ? "#121212" : "#ffffff",
        headerBg: isDark ? "#1e1e1e" : "#f8fafc",
        pinnedBg: isDark ? "#121212" : "#ffffff",
      },
    },
    typography: {},
    components: {
      MuiStack: {
        defaultProps: {
          useFlexGap: true,
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: ({ theme }) => ({
            variants: [
              {
                props: { variant: "outlined" },
                style: {
                  borderRadius: "10px",
                  flexGrow: 1,
                  padding: theme.spacing(2),
                  overflow: "hidden",
                },
              },
              {
                props: { variant: "dynamic" },
                style: {
                  flexGrow: 1,
                  overflow: "hidden",
                },
              },
            ],
          }),
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: "10px",
          },
        },
      },
      MuiButtonBase: {
        styleOverrides: {
          root: {
            "&:focus-visible": {
              outline: isDark ? "2px solid #90caf9" : "2px solid #1565c0",
              outlineOffset: "2px",
            },
            "@media (forced-colors: active)": {
              "&:focus-visible": {
                outline: "2px solid Highlight",
                outlineOffset: "2px",
              },
            },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            "&:focus-visible": {
              outline: isDark ? "2px solid #90caf9" : "2px solid #1565c0",
              outlineOffset: "2px",
            },
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            "&:focus-visible": {
              outline: isDark ? "2px solid #90caf9" : "2px solid #1565c0",
              outlineOffset: "-2px",
            },
          },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            "& .MuiButtonBase-root:focus-visible, & .MuiIconButton-root:focus-visible, & .MuiButton-root:focus-visible, & a:focus-visible, & .MuiSelect-select:focus-visible, & [role='combobox']:focus-visible": {
              outline: isDark ? "2px solid #ffffff" : "2px solid #1565c0",
              outlineOffset: "2px",
              borderRadius: "4px",
              boxShadow: isDark
                ? "0 0 0 4px rgba(15, 23, 42, 0.55)"
                : "0 0 0 4px rgba(21, 101, 192, 0.22)",
            },
            "@media (forced-colors: active)": {
              "& .MuiButtonBase-root:focus-visible, & a:focus-visible, & .MuiSelect-select:focus-visible, & [role='combobox']:focus-visible": {
                outline: "2px solid Highlight",
                boxShadow: "none",
              },
            },
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: "10px",
            "&:focus-visible": {
              outline: isDark ? "2px solid #90caf9" : "2px solid #1565c0",
              outlineOffset: "2px",
            },
          },
        },
      },
      MuiDataGrid: {
        styleOverrides: {
          root: {},
        },
      },
      MuiTextField: {
        styleOverrides: {
          root: {
            "& .MuiInputBase-root": {
              borderRadius: "10px",
            },
          },
        },
      },
      MuiSelect: {
        styleOverrides: {
          select: {
            "&:focus-visible": {
              outline: isDark ? "2px solid #90caf9" : "2px solid #1565c0",
              outlineOffset: "2px",
              borderRadius: "4px",
            },
          },
          root: {
            variants: [
              {
                props: { variant: "outlined" },
                style: {
                  borderRadius: "10px",
                },
              },
            ],
          },
        },
      },
      MuiInputBase: {
        styleOverrides: {
          root: ({ ownerState }) => ({
            ...(ownerState.type === "file" && {
              color: "transparent",
              position: "absolute",
              "& ::file-selector-button": {
                display: "none",
              },
            }),
          }),
        },
      },
    },
  });

  theme = responsiveFontSizes(theme);
  return theme;
};
