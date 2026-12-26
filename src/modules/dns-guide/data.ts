export type DevicePlatform = 'android' | 'ios' | 'windows';

export interface DnsProviderInfo {
  id: string;
  label: string;
  summary: string;
  hostnameDot: string;
  ipv4Primary: string;
  ipv4Secondary: string;
  ipv6Primary: string;
  ipv6Secondary: string;
  dohUrl: string;
  privacyNote: string;
}

export interface PlatformDnsGuide {
  platform: DevicePlatform;
  title: string;
  activateSteps: string[];
  revertSteps: string[];
  extraTip: string;
}

export const PRIMARY_DNS_PROVIDER: DnsProviderInfo = {
  id: 'cloudflare-malware',
  label: 'Recomendado: Cloudflare con bloqueo de malware (1.1.1.2)',
  summary:
    'Filtra dominios conocidos de phishing y malware sin bloquear contenido general ni requerir cuenta.',
  hostnameDot: 'security.cloudflare-dns.com',
  ipv4Primary: '1.1.1.2',
  ipv4Secondary: '1.0.0.2',
  ipv6Primary: '2606:4700:4700::1112',
  ipv6Secondary: '2606:4700:4700::1002',
  dohUrl: 'https://security.cloudflare-dns.com/dns-query',
  privacyNote:
    'Cloudflare indica que no vende datos personales ni usa estos registros para perfilado publicitario.',
};

export const ALTERNATIVE_DNS_PROVIDER: DnsProviderInfo = {
  id: 'quad9',
  label: 'Alternativa reversible: Quad9 (9.9.9.9)',
  summary:
    'Fundación sin ánimo de lucro con sede en Suiza orientada a bloquear dominios maliciosos conocidos.',
  hostnameDot: 'dns.quad9.net',
  ipv4Primary: '9.9.9.9',
  ipv4Secondary: '149.112.112.112',
  ipv6Primary: '2620:fe::fe',
  ipv6Secondary: '2620:fe::9',
  dohUrl: 'https://dns.quad9.net/dns-query',
  privacyNote: 'No registra direcciones IP del usuario en sus servidores.',
};

export const PLATFORM_DNS_GUIDES: Record<DevicePlatform, PlatformDnsGuide> = {
  android: {
    platform: 'android',
    title: 'Android (9 o superior)',
    activateSteps: [
      'Abre Ajustes del teléfono y entra en «Redes e Internet» (o «Conexiones»).',
      'Toca en «DNS privado» (a veces dentro de «Más ajustes de conexión»).',
      'Selecciona «Nombre de host del proveedor de DNS privado».',
      'Escribe exactamente: security.cloudflare-dns.com (o dns.quad9.net si prefieres la alternativa).',
      'Pulsa «Guardar». En unos segundos todas tus apps y el navegador usarán DNS cifrado.',
    ],
    revertSteps: [
      'Vuelve a Ajustes > Redes e Internet > DNS privado.',
      'Elige «Automático» (o «Desactivado» si usas una red corporativa/hotel que lo bloquee).',
      'Pulsa «Guardar».',
    ],
    extraTip:
      'Si el Wi-Fi de un hotel, tren o aeropuerto no carga la pantalla de inicio de sesión, cambia temporalmente a «Automático» hasta validar el portal cautivo.',
  },
  ios: {
    platform: 'ios',
    title: 'iPhone y iPad (iOS / iPadOS)',
    activateSteps: [
      'Abre Ajustes y entra en «Wi-Fi».',
      'Pulsa el icono de información (i) junto a tu red Wi-Fi actual.',
      'Desplázate hasta «Configurar DNS» y selecciona «Manual».',
      'Elimina los servidores anteriores si quieres y añade: 1.1.1.2 y 1.0.0.2 (o 9.9.9.9 para Quad9).',
      'Pulsa «Guardar» arriba a la derecha.',
    ],
    revertSteps: [
      'Abre Ajustes > Wi-Fi > icono (i) de la red.',
      'Entra en «Configurar DNS» y selecciona «Automático».',
      'Pulsa «Guardar».',
    ],
    extraTip:
      'En iOS el ajuste manual por Wi-Fi aplica por cada red y usa DNS estándar hacia esa IP. Para DNS cifrado (DoH/DoT) en datos móviles también, revisa los perfiles DNS firmados de confianza.',
  },
  windows: {
    platform: 'windows',
    title: 'Windows 11 / Windows 10',
    activateSteps: [
      'Abre Configuración > «Red e Internet» > entra en tu conexión activa («Wi-Fi» o «Ethernet»).',
      'En «Asignación de servidor DNS», pulsa «Editar» y elige «Manual».',
      'Activa IPv4: DNS preferido 1.1.1.2 y alternativo 1.0.0.2.',
      'En Windows 11, en «Cifrado DNS» selecciona «Solo cifrado (DNS sobre HTTPS)» con plantilla https://security.cloudflare-dns.com/dns-query.',
      'Opcionalmente activa IPv6 con 2606:4700:4700::1112 y la misma plantilla cifrada, y pulsa «Guardar».',
    ],
    revertSteps: [
      'Abre Configuración > Red e Internet > tu conexión Wi-Fi o Ethernet.',
      'En «Asignación de servidor DNS», pulsa «Editar».',
      'Cambia de «Manual» a «Automático (DHCP)» y pulsa «Guardar».',
    ],
    extraTip:
      'Puedes probar primero en la red de casa. Si usas VPN de trabajo, respeta el DNS automático cuando estés conectado a ella.',
  },
};
