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
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: "10px",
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
