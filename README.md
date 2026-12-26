# Kit Escudo Ciudadano

> **Aviso importante:** Proyecto independiente y de código abierto (**no gubernamental**). No pertenece a ningún organismo público ni sustituye a los canales oficiales de emergencia o denuncia.

---

## Para ciudadanos: qué es y cómo te protege

**Kit Escudo Ciudadano** es una caja de herramientas gratuita de autodefensa digital pensada para usarse en español, sin registro y con calma. Todo funciona dentro de tu propio navegador o en tu equipo: no hay cuentas, no hay servidores propios que recojan tus datos y no se instala nada oculto.

### Qué incluirá la versión V1

1. **Guía de DNS cifrado (en pocos toques):** instrucciones claras para activar filtros gratuitos que bloquean webs maliciosas conocidas en Android, iPhone/iPad y Windows (usando Cloudflare `1.1.1.2` / `1.0.0.2` / `security.cloudflare-dns.com`), con alternativa reversible documentada para volver al DNS automático cuando quieras.
2. **Protector local de DNI + registro cifrado de entregas:** convierte tu imagen a escala de grises, tapa los campos que no hacen falta según el trámite (Hotel, Alquiler, Paquetería o Personalizado) y añade una marca de agua diagonal con el destinatario y la fecha, sin subir nunca la foto a internet. Incluye un historial opcional cifrado en tu dispositivo con contraseña y exportación/importación de copia de seguridad.
3. **Verificador local de enlaces y códigos QR:** analiza enlaces sospechosos o códigos QR en el propio dispositivo buscando señales de engaño (direcciones IP directas, dominios engañosos, acortadores o subdominios trampa).
4. **Panel de avisos recientes de INCIBE:** muestra título, fecha y enlace literal oficial publicado por INCIBE Ciudadanía, actualizado automáticamente desde datos públicos sin rastreadores.
5. **Blindaje reversible para Windows (avanzado):** scripts de PowerShell auditables con verificación SHA-256 para reforzar Microsoft Defender sin descargas remotas ni ejecutables opacos, con copia previa y restauración completa.

### Cómo leer el semáforo de la aplicación

En esta herramienta evitamos tecnicismos alarmistas y nunca prometemos "Seguro garantizado":

- **Verde — Sin señales conocidas de peligro:** las comprobaciones locales no detectan indicios sospechosos conocidos, pero conviene mantener siempre la prudencia habitual.
- **Amarillo — Precaución o verificación pendiente:** por ejemplo, un enlace acortado o un dominio desconocido que no puede confirmarse sin servidor externo.
- **Rojo — Riesgo probable detectado:** coincidencia clara con patrones técnicos de suplantación o riesgo evidente.

### Garantías básicas

- **Sin cuentas ni registro.**
- **Sin servidor propio ni telemetría.**
- **Tu DNI no sale de tu dispositivo.**
- **Software libre (licencia GPL-3.0):** cualquiera puede revisar cómo funciona.

---

## Para técnicos: arquitectura, seguridad y desarrollo

### Arquitectura (~0 € en infraestructura)

- **Frontend estático (PWA):** Vite + TypeScript estricto + CSS minimalista, con cero dependencias de runtime. Diseñado para servirse desde GitHub Pages u otro alojamiento estático sin backend.
- **Datos públicos estáticos:** `public/data/es/` contiene listas locales y avisos públicos (`avisos.json`) actualizados mediante GitHub Actions programadas (solo datos, nunca código ejecutable).
- **Scripts de Windows:** PowerShell (`#Requires -Version 5.1`, `#Requires -RunAsAdministrator`) firmados mediante hash reproducible en `windows/SHA256SUMS.txt`, con respaldo JSON previo y script de rollback.

### Estructura del repositorio

```text
kit-escudo-ciudadano/
├── index.html                 # Entrada PWA con CSP estricta
├── package.json               # Scripts y devDependencies mínimas (vite, typescript)
├── tsconfig.json              # TypeScript en modo estricto
├── vite.config.ts             # Build estático (base: './')
├── public/
│   ├── manifest.webmanifest   # Metadatos PWA ("Kit Escudo Ciudadano" / "Kit Escudo")
│   ├── icons/icon.svg         # Icono local SVG
│   └── data/es/avisos.json    # Avisos públicos (actualización automatizada en Fase 3)
├── src/
│   ├── main.ts                # Punto de entrada (DOM seguro con textContent)
│   ├── styles/main.css        # Estilos móvil-first sin fuentes externas
│   ├── modules/               # Módulos funcionales (Fases 1 y 2)
│   └── ui/                    # Componentes de interfaz
├── scripts/                   # Automatización segura del feed de avisos (Fase 3)
├── windows/                   # Scripts auditables de Windows Defender (Fase 4)
└── .github/workflows/         # Despliegue en GitHub Pages y actualización de datos
```

### Requisitos y comandos

- Node.js 22+ (probado en Node 24) y npm.

```bash
npm ci
npm run dev      # Servidor de desarrollo local
npm run build    # Comprobación de tipos (tsc --noEmit) + empaquetado en dist/
npm run preview  # Vista previa local del build de producción
```

### Principios de seguridad aplicados

- **Política CSP estricta** en `index.html`: `default-src 'self'`, `connect-src 'self'`, sin `'unsafe-inline'` ni peticiones a servidores de terceros.
- **Cero `innerHTML` con datos externos o JSON:** renderizado exclusivo con APIs seguras del DOM (`textContent`, `createElement`).
- **Prohibida la ejecución remota de scripts:** nunca `iex (irm ...)` ni patrones de descarga y ejecución silenciosa.
- **Integridad y transparencia:** revisa [SECURITY.md](./SECURITY.md), [ROADMAP.md](./ROADMAP.md) y [LICENSE](./LICENSE).
