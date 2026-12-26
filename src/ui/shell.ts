import { renderAvisosSection } from '../modules/avisos/view.ts';
import { renderDniProtectorSection } from '../modules/dni-protector/view.ts';
import { renderDnsGuideSection } from '../modules/dns-guide/view.ts';
import { renderLinkCheckerSection } from '../modules/link-checker/view.ts';

type TabId = 'dns' | 'dni' | 'enlaces' | 'avisos';

interface TabDefinition {
  id: TabId;
  label: string;
}

const TABS: TabDefinition[] = [
  { id: 'dns', label: 'DNS cifrado' },
  { id: 'dni', label: 'Protector DNI' },
  { id: 'enlaces', label: 'Enlaces y QR' },
  { id: 'avisos', label: 'Avisos INCIBE' },
];

export function mountAppShell(root: HTMLElement): void {
  root.textContent = '';

  const nav = document.createElement('nav');
  nav.className = 'tab-nav';
  nav.setAttribute('aria-label', 'Herramientas de autodefensa');

  const panelHost = document.createElement('div');
  panelHost.className = 'tab-panel-host';

  const dnsView = renderDnsGuideSection();
  const dniView = renderDniProtectorSection();
  const linkController = renderLinkCheckerSection();
  const avisosView = renderAvisosSection();

  const panels: Record<TabId, HTMLElement> = {
    dns: dnsView,
    dni: dniView,
    enlaces: linkController.element,
    avisos: avisosView,
  };

  const tabButtons = new Map<TabId, HTMLButtonElement>();

  function activateTab(tabId: TabId): void {
    if (tabId !== 'enlaces') {
      linkController.stopCamera();
    }

    for (const [id, btn] of tabButtons.entries()) {
      const active = id === tabId;
      btn.className = active ? 'tab-btn is-active' : 'tab-btn';
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }

    panelHost.textContent = '';
    panelHost.append(panels[tabId]);
  }

  for (const tab of TABS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab-btn';
    btn.textContent = tab.label;
    btn.setAttribute('role', 'tab');
    btn.addEventListener('click', () => activateTab(tab.id));
    tabButtons.set(tab.id, btn);
    nav.append(btn);
  }

  nav.setAttribute('role', 'tablist');
  root.append(nav, panelHost);
  activateTab('dns');
}
