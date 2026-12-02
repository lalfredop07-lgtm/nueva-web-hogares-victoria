import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Ruta explícita al archivo de configuración de next-intl.
// (Evita el error «Couldn't find next-intl config file» de la versión anterior.)
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Redirecciones de las URL de la web anterior (WordPress/IONOS) para conservar
 * enlaces externos y códigos QR impresos. Son TEMPORALES (307) hasta validar
 * la nueva web en producción; después pueden pasar a `permanent: true`.
 * Ver docs/DESPLIEGUE-VERCEL.md.
 */
const legacyWordPress: [string, string][] = [
  ["/quienes-somos", "/es/quienes-somos"],
  ["/que-hacemos", "/es/nuestra-labor"],
  ["/donde-estamos", "/es/contacto"],
  ["/colabora-con-nosotros", "/es/colabora"],
  ["/transparencia", "/es/impacto"],
  ["/noticias", "/es/historias"],
  ["/contacto", "/es/contacto"],
  ["/formulario", "/es/voluntariado"],
];

/** Slugs de la primera versión en Vercel (hogares-victoria-espana-silk). */
const legacyFirstBuild: [string, string][] = [
  ["/es/necesito-ayuda", "/es/ayuda"],
  ["/es/impacto-y-transparencia", "/es/impacto"],
  ["/es/colabora-y-dona", "/es/colabora"],
  ["/es/politica-de-privacidad", "/es/privacidad"],
  ["/es/politica-de-cookies", "/es/cookies"],
  ["/en/i-need-help", "/en/get-help"],
  ["/en/what-we-do", "/en/our-work"],
  ["/en/impact-and-transparency", "/en/impact"],
  ["/en/privacy-policy", "/en/privacy"],
  ["/en/cookie-policy", "/en/cookies"],
];

/** Memorias PDF con la ruta del WordPress anterior → copia local en /documentos. */
const legacyDocuments: [string, string][] = [
  ["/wp-content/uploads/go-x/u/2dcb082c-c8c8-4720-bfe0-341689588982/memoria-ACTIVIDADES-2025.pdf", "/documentos/memoria-actividades-2025.pdf"],
  ["/wp-content/uploads/go-x/u/d1090e2b-3248-4fab-80d6-ca443bc2d442/memoria-economica-2025.pdf", "/documentos/memoria-economica-2025.pdf"],
  ["/wp-content/uploads/go-x/u/94348588-e413-40b4-9770-e89c00faf7e6/Memoria-de-Actividades-Asociacion-Hogares-Victoria-2024_1.pdf", "/documentos/memoria-actividades-2024.pdf"],
  ["/wp-content/uploads/go-x/u/3e0f1fa2-7ca9-44a4-9433-7d84f1be8b8c/Memoria-Economica-Asociacion-Hogares-Victoria-2024_1.pdf", "/documentos/memoria-economica-2024.pdf"],
];

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [60, 75, 85],
    deviceSizes: [390, 640, 828, 1080, 1280, 1600, 1920, 2400],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async redirects() {
    const toRule = ([source, destination]: [string, string]) => [
      { source, destination, permanent: false },
      { source: `${source}/`, destination, permanent: false },
    ];
    return [
      ...legacyWordPress.flatMap(toRule),
      ...legacyFirstBuild.flatMap(toRule),
      ...legacyDocuments.map(([source, destination]) => ({ source, destination, permanent: true })),
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/documentos/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, must-revalidate" }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
