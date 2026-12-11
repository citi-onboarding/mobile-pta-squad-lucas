import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

import { colors } from "@/styles/tokens";

// The web page's document, rendered once at build time (web only). It names
// the language, so that screen readers read the app in Portuguese, gives the
// tab its title and paints the page navy, the sign-in's colour, so no white
// page shows behind the scene before the app draws.
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        <title>DistriLux</title>
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `html,body{background-color:${colors.navy.deep}}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
